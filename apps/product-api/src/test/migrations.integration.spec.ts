import 'reflect-metadata';

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import { DataSource, DataSourceOptions } from 'typeorm';

import { databaseOptions } from '../data/database';
import { MissingEmojis1763300000000 } from '../data/migrations/1763300000000-missing-emojis';
import { ListVariants1763400000000 } from '../data/migrations/1763400000000-list-variants';
import { SoundPresets1763500000000 } from '../data/migrations/1763500000000-sound-presets';
import { Recipes1763600000000 } from '../data/migrations/1763600000000-recipes';
import { CollectingScans1763700000000 } from '../data/migrations/1763700000000-collecting-scans';
import { RecipeOffers1763800000000 } from '../data/migrations/1763800000000-recipe-offers';
import { DraftProducts1763900000000 } from '../data/migrations/1763900000000-draft-products';
import { IngredientText1764000000000 } from '../data/migrations/1764000000000-ingredient-text';
import { RecipeCategory1764100000000 } from '../data/migrations/1764100000000-recipe-category';
import { RecipeSourceUrl1764200000000 } from '../data/migrations/1764200000000-recipe-source-url';
import { RecipePicture1764300000000 } from '../data/migrations/1764300000000-recipe-picture';
import { StockedProducts1764400000000 } from '../data/migrations/1764400000000-stocked-products';
import { SoundPitch1764500000000 } from '../data/migrations/1764500000000-sound-pitch';
import { BuzzPitch1764600000000 } from '../data/migrations/1764600000000-buzz-pitch';
import { ShaveAndAHaircut1764700000000 } from '../data/migrations/1764700000000-shave-and-a-haircut';
import { Tunes1764800000000 } from '../data/migrations/1764800000000-tunes';
import { ShaveHigher1764900000000 } from '../data/migrations/1764900000000-shave-higher';
import { TurkishMarch1765000000000 } from '../data/migrations/1765000000000-turkish-march';
import { TuneReview1765100000000 } from '../data/migrations/1765100000000-tune-review';
import { BarcodeProposal1765200000000 } from '../data/migrations/1765200000000-barcode-proposal';
import { ScanSentAt1765340000000 } from '../data/migrations/1765340000000-scan-sent-at';
import { RemarkReceivedAt1765350000000 } from '../data/migrations/1765350000000-remark-received-at';
import { ProductNameKey1765360000000 } from '../data/migrations/1765360000000-product-name-key';

const folder = mkdtempSync(join(tmpdir(), 'barcodescanner-migrations-'));

describe('migrations', () => {
    let database: DataSource;

    const emojiOf = async (name: string): Promise<string | null> =>
        (
            (await database.query('SELECT "emoji" FROM "catalog_item" WHERE "name" = ?', [name])) as Array<{
                emoji: string | null;
            }>
        )[0].emoji;

    before(async () => {
        database = new DataSource(databaseOptions(join(folder, 'migrations.db')) as DataSourceOptions);
        await database.initialize();
        await database.runMigrations();
        await database.query(
            `INSERT INTO "section" ("id", "name", "sort_order") VALUES ('huishouden', 'Huishouden', 1)`
        );
        await database.query(
            `INSERT INTO "catalog_item" ("name", "name_key", "section_id", "emoji") VALUES ('Tofu', 'tofu', 'huishouden', NULL), ('Kaneel', 'kaneel', 'huishouden', '🍂'), ('Condooms', 'condooms', 'huishouden', '')`
        );
    });

    after(async () => {
        await database.destroy();
        rmSync(folder, { recursive: true, force: true });
    });

    it('gives the products without an emoji the approved one and keeps a chosen emoji', async () => {
        const runner = database.createQueryRunner();
        await new MissingEmojis1763300000000().up(runner);
        await runner.release();

        assert.equal(await emojiOf('Tofu'), '🧈');
        assert.equal(await emojiOf('Condooms'), '🎈');
        assert.equal(await emojiOf('Kaneel'), '🍂');
    });

    it('takes only its own emojis back', async () => {
        const runner = database.createQueryRunner();
        await new MissingEmojis1763300000000().down(runner);
        await runner.release();

        assert.equal(await emojiOf('Tofu'), null);
        assert.equal(await emojiOf('Kaneel'), '🍂');
    });

    it('gives every list entry its own id and trims its note, and goes back to one entry per product', async () => {
        const runner = database.createQueryRunner();
        await new ListVariants1763400000000().down(runner);
        await database.query(
            `INSERT INTO "list_entry" ("catalog_item_id", "state", "quantity", "note", "updated_at")
            SELECT "id", 'to_buy', 2, ' extra ', '2026-11-15 12:00:00' FROM "catalog_item" WHERE "name" = 'Tofu'`
        );
        await new ListVariants1763400000000().up(runner);

        const [entry] = (await database.query('SELECT "id", "note", "quantity" FROM "list_entry"')) as Array<{
            id: string;
            note: string;
            quantity: number;
        }>;
        assert.match(entry.id, /^[0-9a-f]{32}$/);
        assert.deepEqual([entry.note, entry.quantity], ['extra', 2]);
        await database.query(
            `INSERT INTO "list_entry" ("id", "catalog_item_id", "state", "quantity", "note", "updated_at")
            SELECT 'second', "catalog_item_id", 'recent', 0, 'ander', '2026-11-15 13:00:00' FROM "list_entry"`
        );
        await assert.rejects(
            database.query(
                `INSERT INTO "list_entry" ("id", "catalog_item_id", "state", "quantity", "note", "updated_at")
                SELECT 'third', "catalog_item_id", 'recent', 0, 'ander', '2026-11-15 13:00:00' FROM "list_entry" LIMIT 1`
            )
        );
        assert.deepEqual(await database.query('SELECT "note" FROM "barcode"'), []);

        await new ListVariants1763400000000().down(runner);
        assert.deepEqual(await database.query('SELECT "note", "quantity" FROM "list_entry"'), [
            { note: 'extra', quantity: 2 }
        ]);
        await new ListVariants1763400000000().up(runner);
        await runner.release();
    });

    it('fills the starting sounds and drops settings that point to a sound that is gone', async () => {
        const runner = database.createQueryRunner();
        await new SoundPresets1763500000000().down(runner);
        await database.query(
            `INSERT INTO "feedback_setting" ("event", "sound_id") VALUES ('added', 'soft5'), ('error', 'trill8'), ('ignored', 'none')`
        );
        await new SoundPresets1763500000000().up(runner);
        await runner.release();

        const sounds = (await database.query('SELECT "id", "blocks" FROM "sound" ORDER BY "created_at"')) as Array<{
            id: string;
            blocks: string;
        }>;
        assert.equal(sounds.length, 11);
        assert.deepEqual(JSON.parse(sounds.find((sound) => sound.id === 'trill8')?.blocks ?? '[]'), [
            { kind: 'trill', ms: 900, rate: 8 }
        ]);
        assert.deepEqual(await database.query('SELECT "event", "sound_id" FROM "feedback_setting" ORDER BY "event"'), [
            { event: 'error', sound_id: 'trill8' },
            { event: 'ignored', sound_id: 'none' }
        ]);
    });

    it('gives every beep and trill a note and adds the sounds with pitch, and takes both away again', async () => {
        const blocksOf = async (id: string): Promise<unknown> =>
            JSON.parse(
                (
                    (await database.query('SELECT "blocks" FROM "sound" WHERE "id" = ?', [id])) as Array<{
                        blocks: string;
                    }>
                )[0]?.blocks ?? 'null'
            );
        const runner = database.createQueryRunner();
        await new SoundPitch1764500000000().up(runner);
        await database.query(`INSERT INTO "feedback_setting" ("event", "sound_id") VALUES ('added', 'chirp')`);

        assert.deepEqual(await blocksOf('trill8'), [{ kind: 'trill', ms: 900, rate: 8, hz: 2093 }]);
        assert.deepEqual(await blocksOf('rough500'), [{ kind: 'buzz', ms: 600, rate: 500 }]);
        assert.deepEqual(await blocksOf('chirp'), [{ kind: 'slide', ms: 90, hz: 1568, toHz: 2093 }]);
        assert.equal(((await database.query('SELECT "id" FROM "sound"')) as Array<unknown>).length, 19);

        await new SoundPitch1764500000000().down(runner);

        assert.deepEqual(await blocksOf('trill8'), [{ kind: 'trill', ms: 900, rate: 8 }]);
        assert.equal(await blocksOf('chirp'), null);
        assert.deepEqual(await database.query(`SELECT "event" FROM "feedback_setting" WHERE "sound_id" = 'chirp'`), []);

        await new SoundPitch1764500000000().up(runner);
        await runner.release();

        assert.deepEqual(await blocksOf('double'), [
            { kind: 'beep', ms: 60, hz: 2093 },
            { kind: 'pause', ms: 70 },
            { kind: 'beep', ms: 60, hz: 2093 }
        ]);
    });

    it('gives every buzz a note in place of its rate, and takes the note away again', async () => {
        const buzz = async (): Promise<unknown> =>
            JSON.parse(
                (
                    (await database.query(`SELECT "blocks" FROM "sound" WHERE "id" = 'rough500'`)) as Array<{
                        blocks: string;
                    }>
                )[0].blocks
            );
        const runner = database.createQueryRunner();
        await new BuzzPitch1764600000000().up(runner);

        assert.deepEqual(await buzz(), [{ kind: 'buzz', ms: 600, hz: 2093 }]);

        await new BuzzPitch1764600000000().down(runner);

        assert.deepEqual(await buzz(), [{ kind: 'buzz', ms: 600, rate: 500 }]);

        await new BuzzPitch1764600000000().up(runner);
        await runner.release();

        assert.deepEqual(await buzz(), [{ kind: 'buzz', ms: 600, hz: 2093 }]);
    });

    it('adds shave and a haircut, seven beats at 150 a minute, and takes it away with the events that chose it', async () => {
        const blocksOf = async (): Promise<Array<{ kind: string; ms: number; hz?: number }> | undefined> => {
            const rows = (await database.query(
                `SELECT "blocks" FROM "sound" WHERE "id" = 'shaveAndAHaircut'`
            )) as Array<{
                blocks: string;
            }>;

            return rows[0] ? JSON.parse(rows[0].blocks) : undefined;
        };
        const runner = database.createQueryRunner();
        await new ShaveAndAHaircut1764700000000().up(runner);

        const blocks = (await blocksOf()) ?? [];
        assert.equal(
            blocks.reduce((total, block) => total + block.ms, 0),
            7 * 400
        );
        assert.deepEqual(
            blocks.filter((block) => block.kind === 'beep').map((block) => block.hz),
            [2093, 1568, 1568, 1760, 1568, 1976, 2093]
        );

        await database.query(
            `INSERT INTO "feedback_setting" ("event", "sound_id") VALUES ('updated', 'shaveAndAHaircut')`
        );
        await new ShaveAndAHaircut1764700000000().down(runner);

        assert.equal(await blocksOf(), undefined);
        assert.deepEqual(await database.query(`SELECT "event" FROM "feedback_setting" WHERE "event" = 'updated'`), []);

        await new ShaveAndAHaircut1764700000000().up(runner);
        await runner.release();
    });

    it('adds the tunes, marks them and shave and a haircut as tune, and takes them and the mark away again', async () => {
        const tunes = async (): Promise<Array<string>> =>
            (
                (await database.query(`SELECT "id" FROM "sound" WHERE "tune" = 1 ORDER BY "created_at"`)) as Array<{
                    id: string;
                }>
            ).map(({ id }) => id);
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("sound")')) as Array<{ name: string }>).map(({ name }) => name);
        const runner = database.createQueryRunner();
        await new Tunes1764800000000().up(runner);

        assert.deepEqual(await tunes(), [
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
            'closeEncounters',
            'jaws',
            'missionImpossible',
            'pinkPanther',
            'indianaJones',
            'wilhelmus',
            'langZalZeLeven',
            'canCan'
        ]);

        await database.query(
            `INSERT INTO "feedback_setting" ("event", "sound_id") VALUES ('started', 'random'), ('added', 'charge')`
        );
        await new Tunes1764800000000().down(runner);

        assert.ok(!(await columns()).includes('tune'));
        assert.deepEqual(await database.query(`SELECT "id" FROM "sound" WHERE "id" = 'charge'`), []);
        assert.deepEqual(
            await database.query(`SELECT "event" FROM "feedback_setting" WHERE "event" IN ('started', 'added')`),
            []
        );

        await new Tunes1764800000000().up(runner);
        await runner.release();

        assert.equal((await tunes()).length, 30);
    });

    it('gives the turkish march its whole first section of eight bars, unless the owner changed it, and takes it back', async () => {
        const length = async (): Promise<number> =>
            (
                JSON.parse(
                    (
                        (await database.query(`SELECT "blocks" FROM "sound" WHERE "id" = 'turkishMarch'`)) as Array<{
                            blocks: string;
                        }>
                    )[0].blocks
                ) as Array<{ ms: number }>
            ).reduce((total, block) => total + block.ms, 0);
        const runner = database.createQueryRunner();
        await new TurkishMarch1765000000000().up(runner);
        assert.equal(await length(), 8960);

        await new TurkishMarch1765000000000().down(runner);
        assert.equal(await length(), 4480);

        await new TurkishMarch1765000000000().up(runner);
        assert.equal(await length(), 8960);

        await database.query(
            `UPDATE "sound" SET "blocks" = '[{"kind":"beep","ms":100,"hz":2093}]' WHERE "id" = 'turkishMarch'`
        );
        await new TurkishMarch1765000000000().down(runner);
        assert.equal(await length(), 100);
        await runner.release();
    });

    it('rewrites the reviewed tunes unless the owner changed them, drops close encounters, and takes both back', async () => {
        const length = async (id: string): Promise<number | undefined> => {
            const rows = (await database.query(`SELECT "blocks" FROM "sound" WHERE "id" = ?`, [id])) as Array<{
                blocks: string;
            }>;

            return rows.length
                ? (JSON.parse(rows[0].blocks) as Array<{ ms: number }>).reduce((total, block) => total + block.ms, 0)
                : undefined;
        };
        const runner = database.createQueryRunner();
        await database.query(
            `INSERT INTO "feedback_setting" ("event", "sound_id") VALUES ('updated', 'closeEncounters')`
        );
        await database.query(
            `UPDATE "sound" SET "blocks" = '[{"kind":"beep","ms":100,"hz":2093}]' WHERE "id" = 'pinkPanther'`
        );
        await new TuneReview1765100000000().up(runner);

        assert.equal(await length('taps'), 9500);
        assert.equal(await length('reveille'), 8320);
        assert.equal(await length('pinkPanther'), 100);
        assert.equal(await length('closeEncounters'), undefined);
        assert.deepEqual(await database.query(`SELECT "event" FROM "feedback_setting" WHERE "event" = 'updated'`), []);

        await new TuneReview1765100000000().down(runner);
        assert.equal(await length('taps'), 3520);
        assert.equal(await length('closeEncounters'), 2380);

        await new TuneReview1765100000000().up(runner);
        await runner.release();
        assert.equal(await length('closeEncounters'), undefined);
    });

    it('moves shave and a haircut up to E, unless the owner changed it, and back to C', async () => {
        const notes = async (): Promise<Array<number>> =>
            (
                JSON.parse(
                    (
                        (await database.query(
                            `SELECT "blocks" FROM "sound" WHERE "id" = 'shaveAndAHaircut'`
                        )) as Array<{ blocks: string }>
                    )[0].blocks
                ) as Array<{ kind: string; hz?: number }>
            )
                .filter(({ kind }) => kind === 'beep')
                .map(({ hz }) => hz as number);
        const runner = database.createQueryRunner();
        await new ShaveHigher1764900000000().down(runner);
        assert.deepEqual(await notes(), [2093, 1568, 1568, 1760, 1568, 1976, 2093]);

        await new ShaveHigher1764900000000().up(runner);
        assert.deepEqual(await notes(), [2637, 1976, 1976, 2217, 1976, 2489, 2637]);

        await database.query(
            `UPDATE "sound" SET "blocks" = '[{"kind":"beep","ms":100,"hz":2093}]' WHERE "id" = 'shaveAndAHaircut'`
        );
        await new ShaveHigher1764900000000().down(runner);
        await new ShaveHigher1764900000000().up(runner);
        await runner.release();
        assert.deepEqual(await notes(), [2093]);
    });

    it('adds the draft mark of a product and keeps a product that a recipe uses, and takes both away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("catalog_item")')) as Array<{ name: string }>).map(
                ({ name }) => name
            );
        const useVanilla = async (): Promise<void> => {
            await database.query(
                `INSERT INTO "catalog_item" ("name", "name_key", "section_id") VALUES ('Vanille', 'vanille', 'huishouden')`
            );
            await database.query(
                `INSERT INTO "recipe" ("name", "created_at", "updated_at") VALUES ('Taart', '2026-11-27 12:00:00', '2026-11-27 12:00:00')`
            );
            await database.query(
                `INSERT INTO "recipe_ingredient" ("recipe_id", "catalog_item_id", "position")
                SELECT "recipe"."id", "catalog_item"."id", 0 FROM "recipe", "catalog_item"
                WHERE "recipe"."name" = 'Taart' AND "catalog_item"."name" = 'Vanille'`
            );
        };
        const deleteVanilla = `DELETE FROM "catalog_item" WHERE "name" = 'Vanille'`;
        const ingredients = (): Promise<Array<{ id: number }>> =>
            database.query('SELECT "id" FROM "recipe_ingredient"');

        const ingredientColumns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("recipe_ingredient")')) as Array<{ name: string }>).map(
                ({ name }) => name
            );

        await useVanilla();
        const runner = database.createQueryRunner();
        await new IngredientText1764000000000().down(runner);
        assert.ok(!(await ingredientColumns()).includes('text'));
        await new DraftProducts1763900000000().down(runner);
        assert.ok(!(await columns()).includes('draft'));
        assert.equal((await ingredients()).length, 1);
        await new DraftProducts1763900000000().up(runner);
        await new IngredientText1764000000000().up(runner);
        await runner.release();

        assert.ok((await ingredientColumns()).includes('text'));
        assert.deepEqual(await database.query('SELECT "text" FROM "recipe_ingredient"'), [{ text: '' }]);

        assert.ok((await columns()).includes('draft'));
        assert.equal((await ingredients()).length, 1);
        await assert.rejects(database.query(deleteVanilla));
        await database.query(`DELETE FROM "recipe" WHERE "name" = 'Taart'`);
        assert.deepEqual(await ingredients(), []);
        await database.query(deleteVanilla);
    });

    it('files every recipe under other and gives it an empty source link, and takes both columns away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("recipe")')) as Array<{ name: string }>).map(({ name }) => name);
        const soup = '1. Roer.\n\n[example.com](https://example.com/soep)';
        const runner = database.createQueryRunner();
        await new RecipeSourceUrl1764200000000().down(runner);
        await new RecipeCategory1764100000000().down(runner);

        assert.ok(!(await columns()).some((name) => name === 'category' || name === 'source_url'));

        await database.query(
            'INSERT INTO "recipe" ("name", "description", "created_at", "updated_at") VALUES (?, ?, ?, ?)',
            ['Soep', soup, '2026-11-27 20:00:00', '2026-11-27 20:00:00']
        );
        await new RecipeCategory1764100000000().up(runner);
        await new RecipeSourceUrl1764200000000().up(runner);
        await runner.release();

        assert.deepEqual(await database.query('SELECT "description", "category", "source_url" FROM "recipe"'), [
            { description: soup, category: 'other', source_url: '' }
        ]);
        await database.query('DELETE FROM "recipe"');
    });

    it('marks no product as always in the house, and takes the column away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("catalog_item")')) as Array<{ name: string }>).map(
                ({ name }) => name
            );
        const runner = database.createQueryRunner();
        await new StockedProducts1764400000000().down(runner);

        assert.ok(!(await columns()).includes('stocked'));

        await new StockedProducts1764400000000().up(runner);
        await runner.release();

        assert.deepEqual(await database.query('SELECT DISTINCT "stocked" FROM "catalog_item"'), [{ stocked: 0 }]);
    });

    it('keeps no proposal with a barcode, and takes the column away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("barcode")')) as Array<{ name: string }>).map(({ name }) => name);
        await database.query(`INSERT INTO "barcode" ("code", "scan_count") VALUES ('8712345678906', 1)`);
        const runner = database.createQueryRunner();
        await new BarcodeProposal1765200000000().down(runner);

        assert.ok(!(await columns()).includes('proposal'));

        await new BarcodeProposal1765200000000().up(runner);
        await runner.release();

        assert.deepEqual(await database.query('SELECT "code", "proposal" FROM "barcode"'), [
            { code: '8712345678906', proposal: null }
        ]);
        await database.query('DELETE FROM "barcode"');
    });

    it('takes the time a recipe scan was sent from the time it was saved, and takes the column away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("scan")')) as Array<{ name: string }>).map(({ name }) => name);
        const runner = database.createQueryRunner();
        await new ScanSentAt1765340000000().down(runner);
        assert.ok(!(await columns()).includes('sent_at'));

        await database.query(
            `INSERT INTO "scan" ("code", "source", "result", "created_at") VALUES ('R1;Thee', 'app', 'recipe', '2026-11-29 08:00:00'), ('11223344', 'phone', 'added', '2026-11-29 08:01:00')`
        );
        await new ScanSentAt1765340000000().up(runner);
        await runner.release();

        assert.deepEqual(
            await database.query(
                `SELECT "code", "sent_at" FROM "scan" WHERE "code" IN ('R1;Thee', '11223344') ORDER BY "code"`
            ),
            [
                { code: '11223344', sent_at: null },
                { code: 'R1;Thee', sent_at: '2026-11-29 08:00:00' }
            ]
        );
        await database.query(`DELETE FROM "scan" WHERE "code" IN ('R1;Thee', '11223344')`);
    });

    it('takes the time a remark came in from the time it was written, and takes the column away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("remark")')) as Array<{ name: string }>).map(({ name }) => name);
        const runner = database.createQueryRunner();
        await new RemarkReceivedAt1765350000000().down(runner);
        assert.ok(!(await columns()).includes('received_at'));

        await database.query(
            `INSERT INTO "remark" ("kind", "text", "account", "created_at") VALUES ('note', 'oud', 'me@example.com', '2026-11-20 09:00:00')`
        );
        await new RemarkReceivedAt1765350000000().up(runner);
        await runner.release();

        assert.deepEqual(await database.query('SELECT "received_at" FROM "remark"'), [
            { received_at: '2026-11-20 09:00:00' }
        ]);
        await database.query('DELETE FROM "remark"');
    });

    it('gives every recipe an empty picture and picture source, and takes both columns away again', async () => {
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("recipe")')) as Array<{ name: string }>).map(({ name }) => name);
        const runner = database.createQueryRunner();
        await new RecipePicture1764300000000().down(runner);

        assert.ok(!(await columns()).some((name) => name === 'picture' || name === 'picture_source'));

        await database.query('INSERT INTO "recipe" ("name", "created_at", "updated_at") VALUES (?, ?, ?)', [
            'Soep',
            '2026-11-28 00:00:00',
            '2026-11-28 00:00:00'
        ]);
        await new RecipePicture1764300000000().up(runner);
        await runner.release();

        assert.deepEqual(await database.query('SELECT "picture", "picture_source" FROM "recipe"'), [
            { picture: '', picture_source: '' }
        ]);
        await database.query('DELETE FROM "recipe"');
    });

    it('adds the table of offered recipes, with a code only once, and takes it away again', async () => {
        const offer = `INSERT INTO "recipe_offer" ("code", "name", "created_at") VALUES ('R1;Soep;7', 'Soep', '2026-11-23 16:00:00')`;
        const runner = database.createQueryRunner();
        await new RecipeOffers1763800000000().down(runner);
        await assert.rejects(database.query(offer));
        await new RecipeOffers1763800000000().up(runner);
        await runner.release();

        await database.query(offer);
        await assert.rejects(database.query(offer));
        assert.deepEqual(await database.query('SELECT "name" FROM "recipe_offer"'), [{ name: 'Soep' }]);
    });

    it('adds the recipe tables and the title of a scan, and takes them away again', async () => {
        const tables = (): Promise<Array<{ name: string }>> =>
            database.query(
                `SELECT "name" FROM "sqlite_master" WHERE "type" = 'table' AND "name" IN ('recipe', 'recipe_ingredient', 'scan_change') ORDER BY "name"`
            );
        const insertRecipe = `INSERT INTO "recipe" ("name", "created_at", "updated_at") VALUES ('Soep', '2026-11-23 12:00:00', '2026-11-23 12:00:00')`;
        const runner = database.createQueryRunner();
        await new Recipes1763600000000().down(runner);
        assert.deepEqual(await tables(), []);
        await new Recipes1763600000000().up(runner);
        await runner.release();
        assert.deepEqual(await tables(), [{ name: 'recipe' }, { name: 'recipe_ingredient' }, { name: 'scan_change' }]);

        await database.query(insertRecipe);
        await assert.rejects(database.query(insertRecipe));
        await database.query(
            `INSERT INTO "recipe_ingredient" ("recipe_id", "catalog_item_id", "position")
            SELECT "recipe"."id", "catalog_item"."id", 0 FROM "recipe", "catalog_item" WHERE "catalog_item"."name" = 'Kaneel'`
        );
        assert.deepEqual(await database.query('SELECT "quantity", "note" FROM "recipe_ingredient"'), [
            { quantity: 1, note: '' }
        ]);
        await database.query(`DELETE FROM "catalog_item" WHERE "name" = 'Kaneel'`);
        assert.deepEqual(await database.query('SELECT "id" FROM "recipe_ingredient"'), []);
        await database.query(
            `INSERT INTO "scan" ("code", "source", "result", "created_at", "title") VALUES ('R1;Soep', 'app', 'recipe', '2026-11-23 12:00:00', 'Soep')`
        );
        assert.deepEqual(await database.query('SELECT "title" FROM "scan"'), [{ title: 'Soep' }]);
    });

    it('adds the collecting mark of a scan, and takes it away again', async () => {
        const runner = database.createQueryRunner();
        await new CollectingScans1763700000000().down(runner);
        const columns = async (): Promise<Array<string>> =>
            ((await database.query('PRAGMA table_info("scan")')) as Array<{ name: string }>).map(({ name }) => name);
        assert.ok(!(await columns()).includes('collecting'));
        await new CollectingScans1763700000000().up(runner);
        await runner.release();

        assert.ok((await columns()).includes('collecting'));
        await database.query(
            `INSERT INTO "scan" ("code", "source", "result", "created_at") VALUES ('87654321', 'phone', 'added', '2026-11-23 12:00:00')`
        );
        assert.deepEqual(await database.query(`SELECT "collecting" FROM "scan" WHERE "code" = '87654321'`), [
            { collecting: 0 }
        ]);
    });

    it('gives every product the key of its name and refuses a second product with the same key', async () => {
        const runner = database.createQueryRunner();
        await new ProductNameKey1765360000000().down(runner);
        await database.query(
            `INSERT INTO "catalog_item" ("name", "section_id") VALUES (' Crème  fraîche ', 'huishouden')`
        );
        await new ProductNameKey1765360000000().up(runner);
        await runner.release();

        assert.deepEqual(
            await database.query(`SELECT "name_key" FROM "catalog_item" WHERE "name" = ' Crème  fraîche '`),
            [{ name_key: 'creme fraiche' }]
        );
        await assert.rejects(
            database.query(
                `INSERT INTO "catalog_item" ("name", "name_key", "section_id") VALUES ('Creme fraiche', 'creme fraiche', 'huishouden')`
            )
        );
    });
});

describe('the migrated schema', () => {
    const fresh = mkdtempSync(join(tmpdir(), 'barcodescanner-schema-'));
    let database: DataSource;

    before(async () => {
        database = new DataSource(databaseOptions(join(fresh, 'schema.db')) as DataSourceOptions);
        await database.initialize();
        await database.runMigrations();
    });

    after(async () => {
        await database.destroy();
        rmSync(fresh, { recursive: true, force: true });
    });

    it('is what the entities describe, so a change to an entity without a migration fails here', async () => {
        const { upQueries } = await database.driver.createSchemaBuilder().log();

        assert.deepEqual(
            upQueries.map(({ query }) => query),
            []
        );
    });
});
