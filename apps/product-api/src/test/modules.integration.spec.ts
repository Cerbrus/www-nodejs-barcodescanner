import 'reflect-metadata';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it, mock } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

import {
    BadGatewayException,
    BadRequestException,
    ConflictException,
    INestApplicationContext,
    Module,
    NotFoundException,
    UnprocessableEntityException
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import sharp from 'sharp';
import { Repository } from 'typeorm';

import { ProductSuggestion } from '@barcodescanner/shared';

import { AppConfig } from '../config/app.config';
import { AppConfigModule } from '../config/config.module';
import { ProductConnector } from '../core/connectors/connector.model';
import { CoreModule } from '../core/core.module';
import { NAMING_SCHEMA } from '../core/rules/naming-ai';
import { DEBOUNCE_MILLISECONDS } from '../core/rules/scan-rules';
import { BarcodeNamingService } from '../core/services/barcode-naming.service';
import { BarcodeService } from '../core/services/barcode.service';
import { CatalogService } from '../core/services/catalog.service';
import { ConnectorService } from '../core/services/connector.service';
import { EventsService } from '../core/services/events.service';
import { FeedbackService } from '../core/services/feedback.service';
import { Answer, GeminiService, Question } from '../core/services/gemini.service';
import { ListService } from '../core/services/list.service';
import { NamingService } from '../core/services/naming.service';
import { PushService } from '../core/services/push.service';
import { RecipeAdditionService } from '../core/services/recipe-addition.service';
import { RecipeImportService } from '../core/services/recipe-import.service';
import { RecipePageService } from '../core/services/recipe-page.service';
import { RecipePictureService } from '../core/services/recipe-picture.service';
import { RecipeService } from '../core/services/recipe.service';
import { ScanService } from '../core/services/scan.service';
import { FeedbackSettingEntity, SoundEntity } from '../data/entities';
import { testFolder } from './test-env';

const folder = testFolder;
const CODE = '8710400335481';
const UNTIL_MILLISECONDS = 5000;

let scanClockOffset = 0;
const scanClock = (): Date => new Date(Date.now() + scanClockOffset);
const later = (milliseconds: number): void => {
    scanClockOffset += milliseconds;
};
const laterThanDebounce = (): void => later(DEBOUNCE_MILLISECONDS + 1);

async function until(done: () => boolean | Promise<boolean>, what: string): Promise<void> {
    const deadline = Date.now() + UNTIL_MILLISECONDS;
    while (!(await done())) {
        if (Date.now() > deadline) {
            throw new Error(`Gave up waiting until ${what}`);
        }
        await wait(10);
    }
}

@Module({ imports: [AppConfigModule, CoreModule] })
class TestModule {}

async function checkFeedbackSettings(feedback: FeedbackService): Promise<void> {
    const before = await feedback.getSettings();
    assert.equal(before.events.find((row) => row.event === 'added')?.soundId, 'chirp');
    assert.equal(before.events.find((row) => row.event === 'ignored')?.soundId, 'none');

    await feedback.setSound('added', 'trill8');
    await feedback.setSound('error', 'none');
    const after = await feedback.getSettings();
    assert.equal(after.events.find((row) => row.event === 'added')?.soundId, 'trill8');
    assert.equal(after.events.find((row) => row.event === 'added')?.steps[0].kind, 'gate');
    assert.deepEqual(after.events.find((row) => row.event === 'error')?.steps, []);
    assert.equal(after.events.find((row) => row.event === 'needs_name')?.soundId, 'question');

    await assert.rejects(feedback.setSound('added', 'does-not-exist'));
}

async function checkRandomTunes(feedback: FeedbackService): Promise<void> {
    const started = (await feedback.getSettings()).events.find(({ event }) => event === 'started');
    const tuneCount = (await feedback.getSettings()).sounds.filter(({ tune }) => tune).length;
    assert.equal(started?.soundId, 'random');
    assert.deepEqual(started?.steps, []);
    assert.equal(started?.tunes?.length, tuneCount);
    assert.equal(tuneCount, 29);

    await feedback.setSound('added', 'random');
    const added = (await feedback.getSettings()).events.find(({ event }) => event === 'added');
    assert.equal(added?.soundId, 'random');
    assert.equal(added?.tunes?.length, 29);
    assert.equal((await feedback.getSettings()).events.find(({ event }) => event === 'needs_name')?.tunes, undefined);

    const made = (await feedback.createSound('Eigen deuntje', [{ kind: 'beep', ms: 100, hz: 2093 }], true)).sounds.at(
        -1
    );
    assert.equal(made?.tune, true);
    assert.equal((await feedback.getSettings()).events.find(({ event }) => event === 'started')?.tunes?.length, 30);
    await feedback.deleteSound(made?.id as string);
    await feedback.setSound('added', 'chirp');
}

async function checkSoundPresets(feedback: FeedbackService, events: EventsService): Promise<void> {
    const starters = (await feedback.getSettings()).sounds;
    assert.deepEqual(
        starters.map((sound) => sound.id),
        [
            'tick',
            'blip',
            'beep',
            'long',
            'double',
            'triple',
            'longShort',
            'shortShortLong',
            'shortTrill',
            'trill8',
            'rough500',
            'chirp',
            'chirpTwice',
            'question',
            'tune',
            'tuneDown',
            'fall',
            'siren',
            'fanfare',
            'shaveAndAHaircut',
            'charge',
            'westminster',
            'sadTrombone',
            'morseSos',
            'morseR',
            'furElise',
            'odeToJoy',
            'happyBirthday',
            'granVals',
            'imperialMarch',
            'beethovenFive',
            'funeralMarch',
            'mountainKing',
            'korobeiniki',
            'williamTell',
            'nachtmusik',
            'entertainer',
            'turkishMarch',
            'jingleBells',
            'reveille',
            'taps',
            'jaws',
            'missionImpossible',
            'pinkPanther',
            'indianaJones',
            'wilhelmus',
            'langZalZeLeven',
            'canCan'
        ]
    );
    assert.deepEqual(starters.find((sound) => sound.id === 'double')?.steps, [
        { kind: 'on', seconds: 0.06, tone: 2093 },
        { kind: 'off', seconds: 0.07 },
        { kind: 'on', seconds: 0.06, tone: 2093 }
    ]);
    assert.deepEqual(starters.find((sound) => sound.id === 'question')?.steps, [
        { kind: 'on', seconds: 0.15, tone: 2093 },
        { kind: 'off', seconds: 0.05 },
        { kind: 'slide', seconds: 0.25, tone: 2093, toTone: 3136 }
    ]);

    const blocks = [
        { kind: 'beep' as const, ms: 40, rate: 9, hz: 1760, toHz: 2093 },
        { kind: 'pause' as const, ms: 50 },
        { kind: 'buzz' as const, ms: 200, rate: 300, hz: 1568 }
    ];
    const created = (await feedback.createSound(' Fanfare ', blocks)).sounds.at(-1);
    assert.equal(created?.name, 'Fanfare');
    assert.equal(created?.tune, false);
    assert.deepEqual(created?.blocks[0], { kind: 'beep', ms: 40, hz: 1760 });
    assert.deepEqual(created?.blocks.at(-1), { kind: 'buzz', ms: 200, hz: 1568 });
    assert.deepEqual(created?.steps.at(-1), { kind: 'gate', hz: 60, duty: 50, seconds: 0.2, tone: 1568 });

    const emitted: Array<string> = [];
    const watch = events.stream().subscribe((event) => emitted.push(String(event.type)));
    await feedback.setSound('needs_name', created?.id as string);
    await feedback.changeSound(created?.id as string, undefined, [{ kind: 'trill', ms: 500, rate: 12, hz: 2637 }]);
    feedback.testBlocks([{ kind: 'beep', ms: 100, hz: 2093 }]);
    watch.unsubscribe();
    const changed = await feedback.getSettings();
    assert.equal(changed.sounds.at(-1)?.name, 'Fanfare');
    assert.deepEqual(changed.events.find((row) => row.event === 'needs_name')?.steps[0], {
        kind: 'gate',
        hz: 12,
        duty: 50,
        seconds: 0.5,
        tone: 2637
    });
    assert.deepEqual(emitted, ['feedback_settings', 'feedback_settings', 'feedback']);

    await assert.rejects(feedback.deleteSound(created?.id as string), /used for needs_name/);
    await feedback.changeSound(created?.id as string, undefined, [{ kind: 'beep', ms: 100, hz: 2093 }], true);
    await feedback.changeSound(created?.id as string, 'Fanfare', [{ kind: 'beep', ms: 100, hz: 2093 }]);
    assert.equal((await feedback.getSettings()).sounds.at(-1)?.tune, true);
    await assert.rejects(feedback.deleteSound('chirpTwice'), /used for incremented/);
    await assert.rejects(feedback.createSound('Te lang', [{ kind: 'beep', ms: 10010, hz: 2093 }]), /at most 10000 ms/);
    const long = (await feedback.createSound('Lang', [{ kind: 'beep', ms: 10000, hz: 2093 }])).sounds.at(-1);
    assert.equal(long?.steps[0].seconds, 10);
    await feedback.deleteSound(long?.id as string);
    const many = Array.from({ length: 50 }, (_, index) => ({
        kind: index % 2 ? ('pause' as const) : ('beep' as const),
        ms: 20,
        hz: 2093
    }));
    const manyMade = (await feedback.createSound('Mitrailleur', many)).sounds.at(-1);
    assert.equal(manyMade?.blocks.length, 50);
    await feedback.deleteSound(manyMade?.id as string);
    await assert.rejects(feedback.createSound('Stil', [{ kind: 'pause', ms: 100 }]), /makes sound/);
    await assert.rejects(feedback.createSound('Te snel', [{ kind: 'trill', ms: 100, rate: 41 }]), /rate from 4 to 40/);
    await assert.rejects(feedback.createSound('Krom', [{ kind: 'beep', ms: 15, hz: 2093 }]), /10 ms steps/);
    await assert.rejects(feedback.createSound('  ', [{ kind: 'beep', ms: 10, hz: 2093 }]), /name/);
    await assert.rejects(feedback.createSound('Toonloos', [{ kind: 'beep', ms: 100 }]), /needs a note from C6 to B7/);
    await assert.rejects(
        feedback.createSound('Brom', [{ kind: 'buzz', ms: 100, rate: 400 }]),
        /needs a note from C6 to B7/
    );
    await assert.rejects(
        feedback.createSound('Vals', [{ kind: 'trill', ms: 100, rate: 8, hz: 2000 }]),
        /needs a note from C6 to B7/
    );
    await assert.rejects(
        feedback.createSound('Vlak', [{ kind: 'slide', ms: 100, hz: 2093, toHz: 2093 }]),
        /another note to slide to/
    );

    await feedback.setSound('needs_name', 'long');
    assert.equal((await feedback.deleteSound(created?.id as string)).sounds.length, starters.length);
}

async function entryIdOf(list: ListService, catalogItemId: number, note = ''): Promise<string> {
    const entry = (await list.getEntries()).find((row) => row.catalogItemId === catalogItemId && row.note === note);
    assert.ok(entry);

    return entry.id;
}

async function checkRemoveFromList(list: ListService, catalogItemId: number): Promise<void> {
    const id = randomUUID();
    await list.change(id, { catalogItemId, note: 'om te wissen', state: 'to_buy', quantity: 2 });
    assert.equal((await list.getSnapshot(catalogItemId, 'om te wissen'))?.quantity, 2);

    await list.remove(id);
    assert.equal(await list.getSnapshot(catalogItemId, 'om te wissen'), undefined);
    assert.equal(
        (await list.getEntries()).some((entry) => entry.id === id),
        false
    );

    await list.remove(id);
}

describe('seeding an empty database', () => {
    const fresh = mkdtempSync(join(tmpdir(), 'barcodescanner-seed-'));
    let app: INestApplicationContext;

    before(async () => {
        const shared = process.env['DATABASE_PATH'];
        process.env['DATABASE_PATH'] = join(fresh, 'seed.db');
        try {
            app = await NestFactory.createApplicationContext(TestModule, { logger: false });
            await app.init();
        } finally {
            process.env['DATABASE_PATH'] = shared;
        }
    });

    after(async () => {
        await app.close();
        rmSync(fresh, { recursive: true, force: true });
    });

    it('fills the sections, the products and the current list from the seed file', async () => {
        const catalog = app.get(CatalogService);
        const list = app.get(ListService);
        const items = await catalog.getItems();
        const milk = items.find((item) => item.name === 'Melk');
        assert.equal((await catalog.getSections()).length, 13);
        assert.equal(items.length, 358);
        assert.equal(items.find((item) => item.name === 'Wattenstaafjes')?.emoji, '🦴');
        assert.equal((await list.getEntries()).length, 16);
        assert.ok(milk);
        assert.deepEqual(await list.getSnapshot(milk.id, ''), { state: 'to_buy', quantity: 1 });
    });
});

describe('scan flow against a real database', () => {
    let app: INestApplicationContext;
    let scans: ScanService;
    let barcodeNaming: BarcodeNamingService;
    let additions: RecipeAdditionService;
    let catalog: CatalogService;
    let barcodes: BarcodeService;
    let list: ListService;
    let recipes: RecipeService;
    let milkId: number;

    const otherProducts = async (): Promise<Array<number>> => {
        const items = await catalog.getItems();

        return ['Boter', 'Eieren'].map((name) => items.find((item) => item.name === name)?.id as number);
    };

    before(async () => {
        app = await NestFactory.createApplicationContext(TestModule, { logger: false });
        await app.init();
        recipes = app.get(RecipeService);
        scans = app.get(ScanService);
        barcodeNaming = app.get(BarcodeNamingService);
        additions = app.get(RecipeAdditionService);
        catalog = app.get(CatalogService);
        barcodes = app.get(BarcodeService);
        list = app.get(ListService);
        milkId = (await catalog.getItems()).find((item) => item.name === 'Melk')?.id as number;
        mock.method(scans, 'now', scanClock);
    });

    after(async () => {
        mock.restoreAll();
        await app.close();
        rmSync(folder, { recursive: true, force: true });
    });

    it('puts an unknown barcode in the inbox and ignores a double read', async () => {
        assert.equal((await barcodeNaming.scan(CODE, 'handheld')).result, 'needs_name');
        assert.equal((await barcodeNaming.scan(CODE, 'handheld')).result, 'ignored');
        assert.deepEqual(
            (await barcodes.getAll(true)).map((barcode) => barcode.code),
            [CODE]
        );
        assert.equal((await barcodes.get(CODE)).scanCount, 1);
    });

    it('applies the waiting scan when the barcode gets its item', async () => {
        await barcodeNaming.nameBarcode(CODE, milkId);
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 2 });
        assert.equal((await barcodes.getAll(true)).length, 0);
        assert.equal((await catalog.getItem(milkId)).barcodes?.length, 1);
    });

    it('undoes the latest scan', async () => {
        const undone = await scans.undo();
        assert.equal(undone?.code, CODE);
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 1 });
    });

    it('re-adds a checked-off item on the next scan and counts up after that', async () => {
        await list.change(await entryIdOf(list, milkId), { state: 'recent' });
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'recent', quantity: 0 });

        laterThanDebounce();
        const added = await barcodeNaming.scan(CODE, 'phone');
        assert.deepEqual([added.result, added.quantity, added.itemName], ['added', 1, 'Melk']);

        laterThanDebounce();
        const incremented = await barcodeNaming.scan(CODE, 'phone');
        assert.deepEqual([incremented.result, incremented.quantity], ['incremented', 2]);
    });

    it('returns a detached barcode to the inbox', async () => {
        await barcodes.unlink(CODE);
        assert.deepEqual(
            (await barcodes.getAll(true)).map((barcode) => barcode.code),
            [CODE]
        );
        assert.deepEqual(
            (await scans.history(10)).map((scan) => scan.result),
            ['incremented', 'added', 'ignored', 'incremented']
        );
    });

    it('moves a product scanned as collected from the list to recent, and adds nothing', async () => {
        const code = '8712345678920';
        const nextScan = async (collecting: boolean): Promise<string> => {
            laterThanDebounce();
            return (await barcodeNaming.scan(code, 'phone', { collecting })).result;
        };

        assert.equal((await barcodeNaming.scan(code, 'phone', { collecting: true })).result, 'needs_name');
        await barcodeNaming.nameBarcode(code, milkId);
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'recent', quantity: 0 });
        assert.equal((await scans.history(1))[0].result, 'collected');

        assert.equal(await nextScan(true), 'not_on_list');
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'recent', quantity: 0 });
        await scans.undo();
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'recent', quantity: 0 });
        await scans.undo();
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 2 });

        assert.equal(await nextScan(true), 'collected');
        await scans.undo();
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 2 });

        assert.equal(await nextScan(false), 'incremented');
        await scans.undo();
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 2 });
        await barcodes.unlink(code);
        await barcodeNaming.discardBarcode(code);
    });

    it('keeps a chosen sound per event and falls back to the default', () =>
        checkFeedbackSettings(app.get(FeedbackService)));

    it('keeps sounds as presets made of blocks, within limits, and keeps one in use', () =>
        checkSoundPresets(app.get(FeedbackService), app.get(EventsService)));

    it('plays a random tune when the scanner starts, and offers random for any event, among the sounds marked as tune', () =>
        checkRandomTunes(app.get(FeedbackService)));

    it('announces a newer version once at the scanner, with the chosen sound, not after a restart, a rollback or a first install', async () => {
        const path = join(folder, 'announced-version');
        const feedback = app.get(FeedbackService);
        const service = (version: string): FeedbackService => {
            const started = new FeedbackService(
                app.get(getRepositoryToken(FeedbackSettingEntity)),
                app.get(getRepositoryToken(SoundEntity)),
                app.get(EventsService),
                { version, announcedVersionPath: path } as AppConfig
            );
            started.onApplicationBootstrap();

            return started;
        };

        await feedback.setSound('updated', 'trill8');
        assert.equal(await service('1.2.2').takeUpdateAnnouncement(), undefined);
        assert.equal(readFileSync(path, 'utf8'), '1.2.2');

        const first = service('1.2.3');
        const announcement = await first.takeUpdateAnnouncement();
        assert.equal(announcement?.type, 'feedback');
        assert.equal((announcement?.data as { name: string }).name, 'updated');
        assert.equal((announcement?.data as { steps: Array<{ kind: string }> }).steps[0].kind, 'gate');
        assert.equal(readFileSync(path, 'utf8'), '1.2.3');
        assert.equal(await first.takeUpdateAnnouncement(), undefined);

        assert.equal(await service('1.2.3').takeUpdateAnnouncement(), undefined);
        assert.equal(await service('dev').takeUpdateAnnouncement(), undefined);
        assert.equal(await service('1.2.2').takeUpdateAnnouncement(), undefined);
        assert.equal(await service('1.1.99').takeUpdateAnnouncement(), undefined);
        assert.equal(readFileSync(path, 'utf8'), '1.2.3');
        assert.notEqual(await service('1.2.10').takeUpdateAnnouncement(), undefined);
        assert.notEqual(await service('1.10.0').takeUpdateAnnouncement(), undefined);

        await feedback.setSound('updated', 'none');
        assert.equal(await service('1.10.1').takeUpdateAnnouncement(), undefined);
        assert.equal(readFileSync(path, 'utf8'), '1.10.1');
    });

    it('plays the sound of an added product for a recipe whose own default sound is gone, until one is chosen', async () => {
        const feedback = app.get(FeedbackService);
        const soundOf = async (name: string): Promise<string | undefined> =>
            (await feedback.getSettings()).events.find(({ event }) => event === name)?.soundId;
        assert.equal(await soundOf('recipe'), 'tune');

        await feedback.setSound('added', 'beep');
        await app.get<Repository<SoundEntity>>(getRepositoryToken(SoundEntity)).delete('tune');
        assert.equal(await soundOf('recipe'), 'beep');

        await feedback.setSound('recipe', 'none');
        assert.equal(await soundOf('recipe'), 'none');
    });

    it('removes an entry from the list altogether', () => checkRemoveFromList(list, milkId));

    it('remembers which lookup source gave no answer, and fills it in on a repeat', async (t) => {
        const connectors = app.get(ConnectorService) as unknown as { connectors: Array<ProductConnector> };
        let supermarketDown = true;
        const askSupermarket = (): Promise<ProductSuggestion> =>
            supermarketDown
                ? Promise.reject(new Error('timeout'))
                : Promise.resolve({ connectorId: 'ah', title: 'AH Pindakaas', category: 'Ontbijtgranen, beleg' });
        const askOpenData = (): Promise<ProductSuggestion> =>
            Promise.resolve({ connectorId: 'off', title: 'Peanut butter' });
        t.mock.property(connectors, 'connectors', [
            { id: 'ah', lookup: askSupermarket },
            { id: 'off', lookup: askOpenData }
        ]);

        await barcodeNaming.scan('8712345678906', 'handheld');
        await until(async () => (await barcodes.get('8712345678906')).lookupFailed !== undefined, 'the lookup is kept');
        const first = await barcodes.get('8712345678906');
        assert.deepEqual(first.lookupFailed, ['ah']);
        assert.deepEqual(
            first.suggestions?.map((suggestion) => suggestion.connectorId),
            ['off']
        );
        const naming = app.get(NamingService);
        assert.deepEqual((await naming.getWithProposal('8712345678906')).proposal, { name: 'Peanut butter', note: '' });

        supermarketDown = false;
        const second = await barcodeNaming.repeatLookup('8712345678906');
        assert.deepEqual(second.lookupFailed, []);
        assert.deepEqual(second.suggestions?.map((suggestion) => suggestion.connectorId).sort(), ['ah', 'off']);
        assert.equal(
            second.suggestions?.find((suggestion) => suggestion.connectorId === 'ah')?.sectionId,
            'graanproducten'
        );
        const proposal = (await naming.getWithProposal('8712345678906')).proposal;
        assert.deepEqual([proposal?.name, proposal?.note, typeof proposal?.catalogItemId], ['Pindakaas', '', 'number']);

        await barcodeNaming.discardBarcode('8712345678906');
    });

    it('names an unknown barcode as the AI service proposes, keeps that with the barcode, and falls back to the rules', async (t) => {
        const code = '8712345678951';
        const connectors = app.get(ConnectorService) as unknown as { connectors: Array<ProductConnector> };
        const shop = { connectorId: 'ah', title: 'AH Halfvolle melk 1,5 L', brand: 'AH', category: 'Zuivel, eieren' };
        t.mock.property(connectors, 'connectors', [
            { id: 'ah', lookup: (): Promise<ProductSuggestion> => Promise.resolve(shop) }
        ]);
        const gemini = app.get(GeminiService);
        const push = app.get(PushService);
        const naming = app.get(NamingService);
        const asked: Array<Question> = [];
        const pushed: Array<[string, string | undefined]> = [];
        let answer: unknown = { productId: milkId, newName: '', note: 'Halfvol', sectionId: '', icon: '' };
        const enabled = t.mock.getter(gemini, 'enabled', () => true);
        t.mock.method(gemini, 'ask', (question: Question): Promise<Answer> => {
            asked.push(question);

            return answer instanceof Error
                ? Promise.reject(answer)
                : Promise.resolve({ value: answer, linkRead: false });
        });
        t.mock.method(push, 'notifyUnknownBarcode', (scanned: string, title?: string): Promise<void> => {
            pushed.push([scanned, title]);

            return Promise.resolve();
        });
        const draft = await catalog.createItem({ name: 'Conceptmelk', sectionId: 'zuivel', draft: true });

        await barcodeNaming.scan(code, 'handheld');
        await until(() => pushed.length > 0, 'the unknown barcode is pushed');
        assert.deepEqual([asked.length, asked[0].schema, asked[0].readLinks], [1, NAMING_SCHEMA, false]);
        assert.match(asked[0].input, /<shops>\nAH Halfvolle melk 1,5 L\tAH\tZuivel, eieren\n<\/shops>/);
        assert.ok(asked[0].input.includes(`\n${milkId}\tMelk\tzuivel\n`));
        assert.ok(!asked[0].input.includes('Conceptmelk'));
        const proposed = { catalogItemId: milkId, name: 'Melk', note: 'Halfvol' };
        assert.deepEqual((await barcodes.get(code)).proposal, proposed);
        assert.deepEqual((await naming.getWithProposal(code)).proposal, proposed);
        assert.deepEqual(pushed, [[code, 'Melk, Halfvol']]);

        const askedAt = Reflect.get(naming, 'askedAt') as Map<string, number>;
        answer = { productId: 0, newName: 'karnemelkdrank', note: '', sectionId: 'zuivel', icon: 'milk' };
        assert.deepEqual((await barcodeNaming.repeatLookup(code)).proposal, proposed);
        assert.equal(asked.length, 1);
        askedAt.clear();
        assert.deepEqual((await barcodeNaming.repeatLookup(code)).proposal, {
            name: 'Karnemelkdrank',
            note: '',
            sectionId: 'zuivel',
            icon: 'milk'
        });

        const byRules = { catalogItemId: milkId, name: 'Melk', note: 'Halfvolle' };
        answer = { productId: draft.id, newName: '', note: 'Halfvol', sectionId: '', icon: '' };
        askedAt.clear();
        assert.deepEqual((await barcodeNaming.repeatLookup(code)).proposal, byRules);
        assert.equal((await barcodes.get(code)).proposal, null);

        answer = new Error('timeout');
        askedAt.clear();
        assert.deepEqual((await barcodeNaming.repeatLookup(code)).proposal, byRules);

        enabled.mock.mockImplementation(() => false);
        askedAt.clear();
        await barcodeNaming.repeatLookup(code);
        assert.equal(asked.length, 4);

        await barcodeNaming.discardBarcode(code);
        await catalog.deleteItem(draft.id);
    });

    it('says the AI service is still being asked about a barcode until its answer is kept', async (t) => {
        const code = '8712345678968';
        const connectors = app.get(ConnectorService) as unknown as { connectors: Array<ProductConnector> };
        const shop = { connectorId: 'ah', title: 'AH Karnemelk', brand: 'AH', category: 'Zuivel, eieren' };
        t.mock.property(connectors, 'connectors', [
            { id: 'ah', lookup: (): Promise<ProductSuggestion> => Promise.resolve(shop) }
        ]);
        const gemini = app.get(GeminiService);
        const naming = app.get(NamingService);
        let answer: (value: Answer) => void = () => undefined;
        let questions = 0;
        t.mock.getter(gemini, 'enabled', () => true);
        t.mock.method(gemini, 'ask', (): Promise<Answer> => {
            questions++;

            return new Promise((resolve) => (answer = resolve));
        });

        await barcodeNaming.scan(code, 'phone');
        await until(() => questions > 0, 'the AI service is asked');
        const asking = await naming.getWithProposal(code);
        assert.deepEqual([asking.proposing, asking.proposal?.name], [true, 'Karnemelk']);
        await barcodeNaming.repeatLookup(code);
        assert.equal((await naming.getWithProposal(code)).proposing, true);
        assert.equal(questions, 1);

        answer({ value: { productId: milkId, newName: '', note: 'Karne', sectionId: '', icon: '' }, linkRead: false });
        await until(async () => !(await naming.getWithProposal(code)).proposing, 'the answer is kept');
        const answered = await naming.getWithProposal(code);
        assert.deepEqual([answered.proposing, answered.proposal?.name], [false, 'Melk']);

        await barcodeNaming.discardBarcode(code);
    });

    it('scans a barcode that carries a variant onto the entry with that note, and undoes it there', async () => {
        const code = '8712345678913';
        assert.equal((await barcodeNaming.scan(code, 'phone')).result, 'needs_name');
        await barcodeNaming.nameBarcode(code, milkId, ' Volkoren ');
        assert.equal((await barcodes.get(code)).note, 'Volkoren');
        assert.deepEqual(await list.getSnapshot(milkId, 'Volkoren'), { state: 'to_buy', quantity: 1 });

        laterThanDebounce();
        const again = await barcodeNaming.scan(code, 'phone');
        assert.deepEqual([again.result, again.note, again.quantity], ['incremented', 'Volkoren', 2]);

        await scans.undo();
        assert.deepEqual(await list.getSnapshot(milkId, 'Volkoren'), { state: 'to_buy', quantity: 1 });
        await scans.undo();
        assert.equal(await list.getSnapshot(milkId, 'Volkoren'), undefined);
        assert.equal((await list.getSnapshot(milkId, ''))?.state, 'to_buy');
    });

    it('links a barcode without adding its waiting scans to the list', async () => {
        const code = '8712345678920';
        const before = await list.getSnapshot(milkId, 'Lactosevrij');
        assert.equal((await barcodeNaming.scan(code, 'phone')).result, 'needs_name');

        await barcodeNaming.nameBarcode(code, milkId, 'Lactosevrij', false);
        assert.deepEqual(await list.getSnapshot(milkId, 'Lactosevrij'), before);
        assert.equal((await barcodes.get(code)).catalogItemId, milkId);
        assert.ok(!(await barcodes.getAll(true)).some((barcode) => barcode.code === code));
        const [latest] = await scans.history(1);
        assert.deepEqual([latest.code, latest.result], [code, 'needs_name']);
        assert.ok(latest.undoneAt);

        await barcodes.unlink(code);
    });

    it('writes nothing when a scan fails halfway', async (t) => {
        const before = {
            scans: (await scans.history(100)).length,
            entry: await list.getSnapshot(milkId, ''),
            count: (await barcodes.get(CODE)).scanCount
        };
        await barcodeNaming.nameBarcode(CODE, milkId);
        const mapped = { entry: await list.getSnapshot(milkId, ''), count: (await barcodes.get(CODE)).scanCount };
        const failing = t.mock.method(list, 'writeSnapshot', (): Promise<void> =>
            Promise.reject(new Error('disk full'))
        );

        laterThanDebounce();
        await assert.rejects(barcodeNaming.scan(CODE, 'phone'), /disk full/);
        failing.mock.restore();

        assert.equal((await scans.history(100)).length, before.scans);
        assert.deepEqual(await list.getSnapshot(milkId, ''), mapped.entry);
        assert.equal((await barcodes.get(CODE)).scanCount, mapped.count);
    });

    it('writes nothing of a failing scan when a list change comes in while it runs', async (t) => {
        const [butterId] = await otherProducts();
        const before = {
            scans: (await scans.history(100)).length,
            entry: await list.getSnapshot(milkId, ''),
            count: (await barcodes.get(CODE)).scanCount
        };
        const slowFailing = t.mock.method(list, 'writeSnapshot', async (): Promise<void> => {
            await wait(100);
            throw new Error('disk full');
        });

        laterThanDebounce();
        const failing = barcodeNaming.scan(CODE, 'phone');
        const changed = list.change(randomUUID(), { catalogItemId: butterId, note: 'tussendoor', state: 'to_buy' });
        await assert.rejects(failing, /disk full/);
        slowFailing.mock.restore();
        await changed;

        assert.equal((await scans.history(100)).length, before.scans);
        assert.deepEqual(await list.getSnapshot(milkId, ''), before.entry);
        assert.equal((await barcodes.get(CODE)).scanCount, before.count);
        assert.deepEqual(await list.getSnapshot(butterId, 'tussendoor'), { state: 'to_buy', quantity: 1 });
        await list.remove(await entryIdOf(list, butterId, 'tussendoor'));
    });

    it('keeps a recipe with its ingredients in order, and refuses a second of that name or an unknown product', async () => {
        const [butterId, eggsId] = await otherProducts();
        const made = await recipes.create({
            name: ' Pannenkoeken ',
            description: ' **Beslag** een uur laten rusten ',
            ingredients: [
                { catalogItemId: eggsId, quantity: 2, note: ' scharrel ' },
                { catalogItemId: milkId, quantity: 1, note: '' },
                { catalogItemId: eggsId, quantity: 1, note: 'scharrel' }
            ]
        });

        assert.deepEqual(
            [made.name, made.description, made.category],
            ['Pannenkoeken', '**Beslag** een uur laten rusten', 'other']
        );
        assert.deepEqual(
            made.ingredients?.map(({ catalogItemId, quantity, note }) => [catalogItemId, quantity, note]),
            [
                [eggsId, 3, 'scharrel'],
                [milkId, 1, '']
            ]
        );
        await assert.rejects(recipes.create({ name: 'Pannenkoeken', ingredients: [] }), /already exists/);
        await assert.rejects(
            recipes.create({ name: 'Lucht', ingredients: [{ catalogItemId: 999999, quantity: 1, note: '' }] }),
            /999999 does not exist/
        );

        const changed = await recipes.update(made.id, {
            name: 'Pannenkoeken',
            ingredients: [
                { catalogItemId: butterId, quantity: 1, note: '' },
                { catalogItemId: milkId, quantity: 2, note: '' }
            ]
        });
        assert.deepEqual(
            changed.ingredients?.map(({ catalogItemId, quantity }) => [catalogItemId, quantity]),
            [
                [butterId, 1],
                [milkId, 2]
            ]
        );
        assert.equal(changed.description, '');
        assert.equal(changed.category, 'other');

        const filed = await recipes.update(made.id, { name: 'Pannenkoeken', category: 'dinner', ingredients: [] });
        assert.equal(filed.category, 'dinner');
        assert.equal((await recipes.update(made.id, { name: 'Pannenkoeken', ingredients: [] })).category, 'dinner');
        await recipes.update(made.id, {
            name: 'Pannenkoeken',
            ingredients: [{ catalogItemId: milkId, quantity: 2, note: '' }]
        });
        assert.equal((await recipes.getAll()).length, 1);
        assert.equal(await recipes.countUsing(milkId), 1);
    });

    it('puts a recipe on the list as one scan and takes it back in one undo', async () => {
        const [butterId] = await otherProducts();
        await list.writeSnapshot(butterId, '', undefined);
        await list.writeSnapshot(milkId, '', { state: 'to_buy', quantity: 1 });

        const outcome = await additions.addChosen({
            name: 'Pannenkoeken',
            ingredients: [
                { catalogItemId: butterId, quantity: 1, note: '' },
                { catalogItemId: milkId, quantity: 2, note: '' }
            ]
        });
        assert.deepEqual(
            [outcome.result, outcome.title, outcome.added, outcome.unknown, outcome.code],
            ['recipe', 'Pannenkoeken', 2, [], `R1;Pannenkoeken;${butterId};${milkId}*2`]
        );
        assert.deepEqual(await list.getSnapshot(butterId, ''), { state: 'to_buy', quantity: 1 });
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 3 });

        const [latest] = await scans.history(1);
        assert.deepEqual([latest.source, latest.title, latest.changes?.length], ['app', 'Pannenkoeken', 2]);

        await list.writeSnapshot(milkId, '', { state: 'to_buy', quantity: 4 });
        const undone = await scans.undo();
        assert.equal(undone?.id, outcome.scanId);
        assert.equal(await list.getSnapshot(butterId, ''), undefined);
        assert.deepEqual(await list.getSnapshot(milkId, ''), { state: 'to_buy', quantity: 2 });
        await list.writeSnapshot(milkId, '', { state: 'to_buy', quantity: 1 });
    });

    it('adds a recipe that is sent again only once: a held handheld scan, or an addition sent hours later', async (t) => {
        const [butterId] = await otherProducts();
        const butter = async (): Promise<number | undefined> => (await list.getSnapshot(butterId, ''))?.quantity;
        const code = `R1;Dubbel;${butterId}*2`;
        await list.writeSnapshot(butterId, '', undefined);

        const scannedAt = new Date(scanClock().getTime() - 3000);
        const first = await additions.scanRecipe(code, 'handheld');
        const resent = await additions.scanRecipe(code, 'handheld', scannedAt);
        const resentAgain = await additions.scanRecipe(code, 'handheld', scannedAt);
        assert.deepEqual([resent.scanId, resentAgain.scanId], [first.scanId, first.scanId]);
        assert.equal(await butter(), 2);

        later(5);
        const held = scanClock();
        const heldFirst = await additions.scanRecipe(code, 'handheld', held);
        assert.notEqual(heldFirst.scanId, first.scanId);
        assert.equal((await additions.scanRecipe(code, 'handheld', held)).scanId, heldFirst.scanId);
        assert.equal(await butter(), 4);

        const addedAt = new Date(scanClock().getTime() - 2 * 60 * 60 * 1000);
        const chosen = { name: 'Dubbel', ingredients: [{ catalogItemId: butterId, quantity: 2, note: '' }], addedAt };
        const late = await additions.addChosen(chosen);
        assert.equal((await additions.addChosen(chosen)).scanId, late.scanId);
        assert.equal(await butter(), 6);

        const failingOffer = t.mock.method(recipes, 'offerIfUnknown', (): Promise<boolean> =>
            Promise.reject(new Error('disk full'))
        );
        assert.equal((await additions.scanRecipe(code, 'handheld')).result, 'recipe');
        failingOffer.mock.restore();
        assert.equal(await butter(), 8);

        for (let undo = 0; undo < 4; undo++) {
            await scans.undo();
        }
        assert.equal(await butter(), undefined);
        for (const { id } of await recipes.getOffers()) {
            await recipes.dropOffer(id);
        }
    });

    it('adds a recipe once when it is sent again while the first delivery is still being written', async () => {
        const [butterId] = await otherProducts();
        const butter = async (): Promise<number | undefined> => (await list.getSnapshot(butterId, ''))?.quantity;
        const code = `R1;Gelijk;${butterId}*2`;
        await list.writeSnapshot(butterId, '', undefined);

        later(5);
        const scannedAt = scanClock();
        const [first, resent] = await Promise.all([
            additions.scanRecipe(code, 'handheld', scannedAt),
            additions.scanRecipe(code, 'handheld', scannedAt)
        ]);
        assert.equal(resent.scanId, first.scanId);
        assert.equal(await butter(), 2);

        later(5);
        const addedAt = new Date(scanClock().getTime() - 2 * 60 * 60 * 1000);
        const chosen = {
            name: 'Gelijk',
            ingredients: [{ catalogItemId: butterId, quantity: 2, note: '' }],
            code,
            addedAt
        };
        const [chosenFirst, chosenAgain] = await Promise.all([
            additions.addChosen(chosen),
            additions.addChosen(chosen)
        ]);
        assert.equal(chosenAgain.scanId, chosenFirst.scanId);
        assert.equal(await butter(), 4);

        await scans.undo();
        await scans.undo();
        assert.equal(await butter(), undefined);
        for (const { id } of await recipes.getOffers()) {
            await recipes.dropOffer(id);
        }
    });

    it('adds what it knows of a recipe that holds an unknown product', async () => {
        const [butterId] = await otherProducts();
        const outcome = await additions.addChosen({
            name: 'Half',
            ingredients: [
                { catalogItemId: 999999, quantity: 1, note: 'weg' },
                { catalogItemId: butterId, quantity: 2, note: 'roomboter' }
            ]
        });

        assert.deepEqual([outcome.result, outcome.added, outcome.unknown], ['recipe_partial', 1, [999999]]);
        assert.deepEqual(await list.getSnapshot(butterId, 'roomboter'), { state: 'to_buy', quantity: 2 });
        await scans.undo();
        assert.equal(await list.getSnapshot(butterId, 'roomboter'), undefined);
    });

    it('saves a product name without stray spaces and refuses one that differs only in case, spaces or accents', async () => {
        const made = await catalog.createItem({ name: '  Crème   brûlée ', sectionId: 'zuivel' });
        assert.equal(made.name, 'Crème brûlée');

        for (const name of ['creme brulee', 'CRÈME BRÛLÉE', ' Crème brûlée']) {
            await assert.rejects(catalog.createItem({ name, sectionId: 'zuivel' }), ConflictException);
        }
        await assert.rejects(catalog.updateItem(milkId, { name: 'crème  Brûlée' }), ConflictException);
        await assert.rejects(catalog.createItem({ name: '   ', sectionId: 'zuivel' }), BadRequestException);

        assert.equal((await catalog.updateItem(made.id, { name: 'crème brûlée ' })).name, 'crème brûlée');
        await catalog.deleteItem(made.id);
    });

    it('refuses to delete a product that a recipe uses, and deletes it once it is taken out', async () => {
        const made = await catalog.createItem({ name: 'Vanillestokje', sectionId: 'zuivel' });
        const [recipe] = await recipes.getAll();
        await recipes.update(recipe.id, {
            name: recipe.name,
            ingredients: [
                { catalogItemId: made.id, quantity: 1, note: '' },
                { catalogItemId: milkId, quantity: 1, note: '' }
            ]
        });
        assert.equal(await recipes.countUsing(made.id), 1);

        await assert.rejects(catalog.deleteItem(made.id), ConflictException);
        assert.equal((await recipes.get(recipe.id)).ingredients?.length, 2);

        await recipes.update(recipe.id, {
            name: recipe.name,
            ingredients: [{ catalogItemId: milkId, quantity: 1, note: '' }]
        });
        await catalog.deleteItem(made.id);
        await assert.rejects(catalog.getItem(made.id), NotFoundException);
    });

    it('keeps a draft product off the list and away from barcodes, and leaves it out of a recipe on the list', async () => {
        const code = '8712345678944';
        const draft = await catalog.createItem({ name: 'Zalmflakes', sectionId: 'zuivel', draft: true });
        const [recipe] = await recipes.getAll();
        await recipes.update(recipe.id, {
            name: recipe.name,
            ingredients: [
                { catalogItemId: draft.id, quantity: 1, note: '150g' },
                { catalogItemId: milkId, quantity: 1, note: 'recept' }
            ]
        });

        await assert.rejects(list.change(randomUUID(), { catalogItemId: draft.id }), NotFoundException);
        assert.equal((await barcodeNaming.scan(code, 'phone')).result, 'needs_name');
        await assert.rejects(barcodeNaming.nameBarcode(code, draft.id), ConflictException);
        await barcodeNaming.discardBarcode(code);

        const { ingredients = [] } = await recipes.get(recipe.id);
        const outcome = await additions.addChosen({ name: recipe.name, ingredients });
        assert.deepEqual([outcome.result, outcome.added, outcome.unknown], ['recipe_partial', 1, [draft.id]]);
        assert.equal(await list.getSnapshot(draft.id, '150g'), undefined);
        await scans.undo();
        assert.equal(await list.getSnapshot(milkId, 'recept'), undefined);
    });

    it('replaces a draft by another product in every recipe, quantities added, and confirms another draft', async () => {
        const draft = (await catalog.getItems('Zalmflakes'))[0];
        const [recipe] = await recipes.getAll();
        await recipes.update(recipe.id, {
            name: recipe.name,
            ingredients: [
                { catalogItemId: draft.id, quantity: 2, note: 'recept' },
                { catalogItemId: milkId, quantity: 1, note: 'recept' },
                { catalogItemId: draft.id, quantity: 1, note: '150g' }
            ]
        });
        await assert.rejects(recipes.replaceDraft(milkId, draft.id), ConflictException);

        await recipes.replaceDraft(draft.id, milkId);
        assert.deepEqual(
            (await recipes.get(recipe.id)).ingredients?.map(({ catalogItemId, quantity, note }) => [
                catalogItemId,
                quantity,
                note
            ]),
            [
                [milkId, 3, 'recept'],
                [milkId, 1, '150g']
            ]
        );
        await assert.rejects(catalog.getItem(draft.id), NotFoundException);

        const other = await catalog.createItem({ name: 'Veldsla', sectionId: 'zuivel', draft: true });
        assert.equal((await catalog.confirmDraft(other.id)).draft, false);
        await list.change(randomUUID(), { catalogItemId: other.id });
        assert.equal((await list.getSnapshot(other.id, ''))?.state, 'to_buy');
        await catalog.deleteItem(other.id);
        await recipes.delete(recipe.id);
        assert.equal((await recipes.getAll()).length, 0);
    });

    it('undoes the scans of a product that was deleted since, and leaves the list alone', async () => {
        const code = '8712345678937';
        const made = await catalog.createItem({ name: 'Kaneelstokje', sectionId: 'zuivel' });
        assert.equal((await barcodeNaming.scan(code, 'phone')).result, 'needs_name');
        await barcodeNaming.nameBarcode(code, made.id, '');
        laterThanDebounce();
        assert.equal((await barcodeNaming.scan(code, 'phone')).result, 'incremented');
        await catalog.deleteItem(made.id);

        assert.equal((await scans.undo())?.code, code);
        assert.equal((await scans.undo())?.code, code);
        assert.equal(await list.getSnapshot(made.id, ''), undefined);
        await barcodeNaming.discardBarcode(code);
    });

    it('imports a recipe from what the AI service answers, with a draft for a product the app has not', async (t) => {
        const imports = app.get(RecipeImportService);
        t.mock.method(app.get(RecipePageService), 'read', (): Promise<undefined> => Promise.resolve(undefined));
        const asked: Array<Question> = [];
        const blank = {
            line: '',
            productId: 0,
            newName: '',
            sectionId: '',
            icon: '',
            emoji: '',
            quantity: 1,
            note: ''
        };
        let answer: object = {
            found: true,
            name: 'Zalmwraps',
            description: '1. Rol op.',
            category: 'lunch',
            ingredients: [
                { ...blank, line: '500 ml melk', productId: milkId, newName: 'Melk', note: '500ml' },
                {
                    ...blank,
                    newName: 'zalmflakes',
                    sectionId: 'vlees-vis',
                    icon: 'bestaat-niet',
                    emoji: '🐟',
                    note: '150g'
                },
                { ...blank, line: '2 zalmflakes', productId: milkId, newName: 'Zalmflakes', quantity: 2 },
                { ...blank, productId: 999999 }
            ]
        };
        let linkRead = true;
        let page: object = { found: true, recipe: 'Zalmwraps\n500 ml melk\nzalmflakes' };
        t.mock.method(app.get(GeminiService), 'ask', (question: Question): Promise<Answer> => {
            asked.push(question);

            return Promise.resolve({ value: question.readLinks ? page : answer, linkRead });
        });

        const recipe = await imports.import('https://example.com/recept/zalmwraps');
        const [draft] = await catalog.getItems('Zalmflakes');
        assert.deepEqual(
            asked.map(({ readLinks }) => readLinks),
            [true, false]
        );
        assert.match(asked[0].input, /example\.com\/recept\/zalmwraps/);
        assert.match(asked[1].input, /<recipe>\nZalmwraps\n500 ml melk\nzalmflakes\n<\/recipe>/);
        assert.ok(asked[1].input.includes(`${milkId}\tMelk`));
        assert.deepEqual(
            [draft.draft, draft.sectionId, draft.icon ?? undefined, draft.emoji],
            [true, 'vlees-vis', undefined, '🐟']
        );
        assert.deepEqual(
            recipe.ingredients?.map(({ catalogItemId, quantity, note }) => [catalogItemId, quantity, note]),
            [
                [milkId, 1, '500ml'],
                [draft.id, 1, '150g'],
                [draft.id, 2, '']
            ]
        );
        assert.deepEqual(
            recipe.ingredients?.map(({ text }) => text),
            ['500 ml melk', '', '2 zalmflakes']
        );

        assert.deepEqual(
            [recipe.description, recipe.sourceUrl],
            ['1. Rol op.', 'https://example.com/recept/zalmwraps']
        );
        assert.equal(recipe.category, 'lunch');

        const again = await imports.import('Zalmwraps: 500 ml melk, zalmflakes');
        assert.deepEqual([again.description, again.sourceUrl], ['1. Rol op.', '']);
        assert.equal(asked[2].readLinks, false);
        assert.equal(again.name, 'Zalmwraps (2)');
        assert.equal((await catalog.getItems('Zalmflakes')).length, 1);

        linkRead = false;
        await assert.rejects(imports.import('https://example.com/recept/verzonnen'), UnprocessableEntityException);
        assert.equal(asked.length, 5);
        assert.equal((await recipes.getAll()).length, 2);

        linkRead = true;
        page = { found: false, recipe: '' };
        await assert.rejects(imports.import('https://example.com/geen-recept'), UnprocessableEntityException);
        assert.equal(asked.length, 6);

        answer = { found: false, name: '', description: '', ingredients: [] };
        await assert.rejects(imports.import('geen recept'), UnprocessableEntityException);

        await recipes.delete(recipe.id);
        await recipes.delete(again.id);
        await catalog.deleteItem(draft.id);
    });

    it('leaves no draft product behind when an import fails halfway', async (t) => {
        const imports = app.get(RecipeImportService);
        const blank = { line: '', productId: 0, sectionId: 'vlees-vis', icon: '', emoji: '', quantity: 1, note: '' };
        t.mock.method(app.get(GeminiService), 'ask', (): Promise<Answer> =>
            Promise.resolve({
                value: {
                    found: true,
                    name: 'Halve soep',
                    description: '',
                    category: 'soup',
                    ingredients: [
                        { ...blank, newName: 'Kladvis' },
                        { ...blank, newName: 'Kladkreeft' }
                    ]
                },
                linkRead: true
            })
        );
        const emitted: Array<string> = [];
        const watch = app
            .get(EventsService)
            .stream()
            .subscribe((event) => emitted.push(String(event.type)));
        t.mock.method(recipes, 'createIn', (): Promise<number> => Promise.reject(new Error('disk full')));

        await assert.rejects(imports.import('Halve soep: kladvis, kladkreeft'), /disk full/);
        watch.unsubscribe();

        assert.deepEqual(await catalog.getItems('Klad'), []);
        assert.equal(
            (await recipes.getAll()).some(({ name }) => name === 'Halve soep'),
            false
        );
        assert.deepEqual(emitted, []);
    });

    it('keeps the picture of an imported page in two sizes, and keeps the recipe when the picture fails', async (t) => {
        const imports = app.get(RecipeImportService);
        t.mock.method(app.get(RecipePageService), 'read', (): Promise<undefined> => Promise.resolve(undefined));
        const pictures = app.get(RecipePictureService);
        const address = 'https://static.example.com/soep.jpg';
        const blank = { productId: 0, newName: '', sectionId: '', icon: '', emoji: '', quantity: 1, note: '' };
        const fetched: Array<string> = [];
        let picture = address;
        let photo: Buffer | undefined = await sharp({
            create: { width: 2400, height: 1200, channels: 3, background: '#cc6633' }
        })
            .png()
            .toBuffer();
        t.mock.method(app.get(GeminiService), 'ask', (question: Question): Promise<Answer> =>
            Promise.resolve({
                value: question.readLinks
                    ? { found: true, recipe: 'Soep\n1 l melk', picture }
                    : {
                          found: true,
                          name: 'Soep',
                          description: '1. Roer.',
                          category: 'soup',
                          ingredients: [{ ...blank, line: '1 l melk', productId: milkId, newName: 'Melk' }]
                      },
                linkRead: true
            })
        );
        t.mock.method(pictures, 'download', (source: string): Promise<Buffer> => {
            fetched.push(source);

            return photo ? Promise.resolve(photo) : Promise.reject(new Error('answered 404'));
        });

        const soup = await imports.import('https://example.com/recept/soep');
        assert.deepEqual(fetched, [address]);
        assert.match(soup.picture, /^[0-9a-f]{12}$/);
        assert.equal(soup.pictureSource, address);
        const sizes = await Promise.all(
            (['large', 'small'] as const).map(async (size) => {
                const { format, width, height } = await sharp(await recipes.getPicture(soup.id, size)).metadata();

                return [format, width, height];
            })
        );
        assert.deepEqual(sizes, [
            ['jpeg', 1600, 800],
            ['jpeg', 600, 450]
        ]);

        await recipes.removePicture(soup.id);
        assert.deepEqual([(await recipes.get(soup.id)).picture, (await recipes.get(soup.id)).pictureSource], ['', '']);
        await assert.rejects(recipes.getPicture(soup.id, 'small'), NotFoundException);
        await recipes.setPicture(soup.id, photo as Buffer);
        await recipes.delete(soup.id);
        assert.equal(await pictures.read(soup.id, 'large'), undefined);
        assert.equal(await pictures.read(soup.id, 'small'), undefined);

        photo = undefined;
        const failed = await imports.import('https://example.com/recept/soep');
        assert.deepEqual([failed.name, failed.picture, failed.pictureSource], ['Soep', '', '']);
        await recipes.delete(failed.id);

        photo = Buffer.from('<html>geen plaatje</html>');
        const unreadable = await imports.import('https://example.com/recept/soep');
        assert.equal(unreadable.picture, '');
        await recipes.delete(unreadable.id);

        picture = 'http://static.example.com/soep.jpg';
        const refused = await imports.import('https://example.com/recept/soep');
        assert.equal(refused.picture, '');
        assert.equal(fetched.length, 3);
        await recipes.delete(refused.id);
    });

    it('reads a recipe page itself when the site allows it, and leaves a refused or empty page to the AI service', async (t) => {
        const imports = app.get(RecipeImportService);
        const pictures = app.get(RecipePictureService);
        const pages = new RecipePageService(pictures);
        t.mock.method(app.get(RecipePageService), 'read', (link: string): ReturnType<RecipePageService['read']> =>
            pages.read(link)
        );
        const asked: Array<Question> = [];
        const fetched: Array<[string, string | undefined]> = [];
        const blank = { productId: 0, newName: '', sectionId: '', icon: '', emoji: '', quantity: 1, note: '' };
        const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#cc6633' } })
            .jpeg()
            .toBuffer();
        const recipeData = JSON.stringify({
            '@type': 'Recipe',
            name: 'Pap',
            recipeYield: '2 personen',
            image: 'https://static.example.com/pap.jpg',
            recipeIngredient: ['1 l melk'],
            recipeInstructions: [{ '@type': 'HowToStep', text: 'Kook de melk.' }]
        });
        let html: string | undefined = `<html><script type="application/ld+json">${recipeData}</script></html>`;
        t.mock.method(pictures, 'download', (source: string, accept?: string): Promise<Buffer> => {
            fetched.push([source, accept]);
            if (accept?.startsWith('text/html')) {
                return html === undefined
                    ? Promise.reject(new Error('answered 403'))
                    : Promise.resolve(Buffer.from(html));
            }

            return Promise.resolve(photo);
        });
        t.mock.method(app.get(GeminiService), 'ask', (question: Question): Promise<Answer> => {
            asked.push(question);

            return Promise.resolve({
                value: question.readLinks
                    ? { found: true, recipe: 'Pap\n1 l melk', picture: '' }
                    : {
                          found: true,
                          name: 'Pap',
                          description: '1. Kook.',
                          category: 'breakfast',
                          ingredients: [{ ...blank, line: '1 l melk', productId: milkId, newName: 'Melk' }]
                      },
                linkRead: true
            });
        });

        const own = await imports.import('https://example.com/recept/pap');
        assert.deepEqual(
            asked.map(({ readLinks }) => readLinks),
            [false]
        );
        assert.match(asked[0].input, /<recipe>\nPap\n2 personen\n1 l melk\nKook de melk\.\n<\/recipe>/);
        assert.deepEqual(
            fetched.map(([source]) => source),
            ['https://example.com/recept/pap', 'https://static.example.com/pap.jpg']
        );
        assert.equal(own.pictureSource, 'https://static.example.com/pap.jpg');
        await recipes.delete(own.id);

        html = undefined;
        asked.length = 0;
        const refused = await imports.import('https://example.com/recept/pap');
        assert.deepEqual(
            asked.map(({ readLinks }) => readLinks),
            [true, false]
        );
        assert.equal(refused.picture, '');
        await recipes.delete(refused.id);

        html = '<html><meta property="og:image" content="https://static.example.com/voorbeeld.jpg"><p>Pap</p></html>';
        asked.length = 0;
        const preview = await imports.import('https://example.com/recept/pap');
        assert.deepEqual(
            asked.map(({ readLinks }) => readLinks),
            [true, false]
        );
        assert.equal(preview.pictureSource, 'https://static.example.com/voorbeeld.jpg');
        await recipes.delete(preview.id);
    });

    it('hands back a fetched picture as a JPEG of at most 1600 wide, and says which way it failed', async (t) => {
        const pictures = new RecipePictureService(app.get(AppConfig));
        let photo: Buffer | undefined = await sharp({
            create: { width: 2400, height: 1200, channels: 4, background: '#33669980' }
        })
            .png()
            .toBuffer();
        t.mock.method(pictures, 'download', (): Promise<Buffer> =>
            photo ? Promise.resolve(photo) : Promise.reject(new Error('404'))
        );

        const { format, width, height } = await sharp(await pictures.fetch('https://example.com/a.png')).metadata();
        assert.deepEqual([format, width, height], ['jpeg', 1600, 800]);

        await assert.rejects(pictures.fetch('http://example.com/a.png'), BadRequestException);
        photo = Buffer.from('<html></html>');
        await assert.rejects(pictures.fetch('https://example.com/a.png'), BadRequestException);
        photo = undefined;
        await assert.rejects(pictures.fetch('https://example.com/a.png'), BadGatewayException);
    });

    it('refuses to fetch a picture from inside the home network', async () => {
        const pictures = new RecipePictureService(app.get(AppConfig));

        await assert.rejects(pictures.download('https://127.0.0.1/a.jpg'), /may be fetched/);
        await assert.rejects(pictures.download('https://192.168.0.10:3020/a.jpg'), /may be fetched/);
        await assert.rejects(pictures.download('https://[::1]/a.jpg'), /may be fetched/);
        await assert.rejects(pictures.download('https://localhost/a.jpg'), /may be fetched/);
        await assert.rejects(pictures.download('http://example.com/a.jpg'), /may be fetched/);
    });

    it('handles scans that arrive at the same moment one after the other', async () => {
        laterThanDebounce();
        const start = (await list.getSnapshot(milkId, ''))?.quantity ?? 0;
        const results = await Promise.all([barcodeNaming.scan(CODE, 'phone'), barcodeNaming.scan(CODE, 'handheld')]);

        assert.equal(results.filter((outcome) => outcome.result === 'ignored').length, 1);
        assert.equal(results.filter((outcome) => outcome.result !== 'ignored').length, 1);
        assert.equal((await list.getSnapshot(milkId, ''))?.quantity, start + 1);
    });
});
