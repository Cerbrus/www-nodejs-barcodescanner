import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, FindOptionsWhere, In, IsNull, Not, Repository } from 'typeorm';

import {
    ProductSuggestion,
    RecipeContent,
    ScanResult,
    ScanSource,
    cleanIngredients,
    readRecipeCode,
    writeRecipeCode
} from '@barcodescanner/shared';

import { BarcodeEntity, ScanChangeEntity, ScanEntity } from '../../data/entities';
import { TransactionRunner } from '../../data/transaction.runner';
import { EntrySnapshot, addOneToEntry, addToEntry, collectEntry, decideScan, takeBack } from '../rules/scan-rules';
import { BarcodeService } from './barcode.service';
import { CatalogService } from './catalog.service';
import { ConnectorService } from './connector.service';
import { EventsService } from './events.service';
import { ListService, cleanNote } from './list.service';
import { NamingService } from './naming.service';
import { PushService } from './push.service';
import { RecipeService } from './recipe.service';

export interface ScanOutcome {
    scanId: number;
    code: string;
    result: ScanResult;
    catalogItemId?: number;
    itemName?: string;
    note?: string;
    quantity?: number;
    title?: string;
    added?: number;
    unknown?: Array<number>;
}

export interface ChosenRecipe extends RecipeContent {
    code?: string;
    save?: boolean;
    addedAt?: Date;
}

const MAX_HELD_MILLISECONDS = 60 * 60 * 1000;
const RECIPE_RESULTS: Array<ScanResult> = ['recipe', 'recipe_partial'];

export interface ScanOptions {
    scannedAt?: Date;
    collecting?: boolean;
}

interface NewScan {
    code: string;
    source: ScanSource;
    now: Date;
    collecting: boolean;
}

interface RegisteredScan {
    outcome: ScanOutcome;
    suggestions?: Array<ProductSuggestion>;
}

@Injectable()
export class ScanService {
    private readonly logger = new Logger(ScanService.name);

    constructor(
        @InjectRepository(ScanEntity) private readonly scans: Repository<ScanEntity>,
        private readonly transactions: TransactionRunner,
        private readonly barcodes: BarcodeService,
        private readonly catalog: CatalogService,
        private readonly list: ListService,
        private readonly connectors: ConnectorService,
        private readonly events: EventsService,
        private readonly push: PushService,
        private readonly recipes: RecipeService,
        private readonly naming: NamingService
    ) {}

    public async register(
        code: string,
        source: ScanSource,
        { scannedAt, collecting = false }: ScanOptions = {}
    ): Promise<ScanOutcome> {
        const at = this.acceptedTime(scannedAt);
        const { outcome, suggestions } = await this.transactions.run((manager) =>
            this.write({ code, source, now: at, collecting }, manager)
        );

        const name = outcome.note ? `${outcome.itemName}, ${outcome.note}` : outcome.itemName;
        this.logger.log(`scan ${code} from ${source}: ${outcome.result}${name ? ` (${name})` : ''}`);
        if (outcome.result === 'ignored') {
            return outcome;
        }

        if (outcome.result === 'needs_name') {
            void this.followUpUnknown(code, source, suggestions);
        }
        this.events.emit('scan', { ...outcome, source });

        return outcome;
    }

    public async scanRecipe(code: string, source: ScanSource, scannedAt?: Date): Promise<ScanOutcome> {
        const recipe = readRecipeCode(code);
        if (!recipe?.name.trim()) {
            throw new BadRequestException('This is not a recipe code the app can read');
        }

        const sentBefore = scannedAt && (await this.recipeSentBefore(recipe, source, scannedAt));
        if (sentBefore) {
            return sentBefore;
        }

        const outcome = await this.addRecipe(recipe, source, scannedAt);
        await this.afterCommit(this.recipes.offerIfUnknown(recipe), `offering recipe "${recipe.name.trim()}"`);
        if (source === 'handheld' && outcome.unknown?.length) {
            void this.push.notifyRecipePartial(recipe.name.trim(), outcome.unknown.length);
        }

        return outcome;
    }

    public async addChosen({ code, save, addedAt, ...chosen }: ChosenRecipe): Promise<ScanOutcome> {
        const scanned = code ? readRecipeCode(code) : undefined;
        if (code && !scanned?.name.trim()) {
            throw new BadRequestException('This is not a recipe code the app can read');
        }

        const source = scanned ? 'phone' : 'app';
        const sentBefore = addedAt && (await this.recipeSentBefore(chosen, source, addedAt));
        if (sentBefore) {
            return sentBefore;
        }

        const outcome = await this.addRecipe(chosen, source, addedAt);
        if (scanned) {
            await this.afterCommit(
                save ? this.recipes.keepIfUnknown(scanned) : this.recipes.offerIfUnknown(scanned),
                `keeping recipe "${scanned.name.trim()}"`
            );
        }

        return outcome;
    }

    public async addRecipe(recipe: RecipeContent, source: ScanSource, scannedAt?: Date): Promise<ScanOutcome> {
        const sent = { at: this.acceptedTime(scannedAt), sentAt: scannedAt ?? null };
        const outcome = await this.transactions.run((manager) => this.writeRecipe(recipe, source, sent, manager));

        this.logger.log(
            `recipe "${outcome.title}" from ${source}: ${outcome.added} added${outcome.unknown?.length ? `, unknown product ${outcome.unknown.join(', ')}` : ''}`
        );
        this.events.emit('scan', { ...outcome, source });

        return outcome;
    }

    public async nameBarcode(code: string, catalogItemId: number, note = '', addToList = true): Promise<BarcodeEntity> {
        if ((await this.catalog.getItem(catalogItemId)).draft) {
            throw new ConflictException(`Catalog item ${catalogItemId} is a draft and cannot get a barcode`);
        }
        const variant = cleanNote(note);
        const applied = await this.transactions.run(async (manager) => {
            await this.barcodes.link(code, catalogItemId, variant, manager);

            return addToList
                ? this.applyPending(code, catalogItemId, variant, manager)
                : this.dropPending(code, manager);
        });

        this.logger.log(
            `barcode ${code} linked to item ${catalogItemId}, ${applied} waiting scan(s) ${addToList ? 'applied' : 'dropped'}`
        );
        this.events.emit('barcode', { code, catalogItemId });

        const barcode = await this.barcodes.get(code);
        if (barcode.suggestions || barcode.lookupFailed) {
            return barcode;
        }
        await this.fetchSuggestions(code);

        return this.barcodes.get(code);
    }

    public async discardBarcode(code: string): Promise<void> {
        const barcode = await this.barcodes.get(code);
        await this.transactions.run(async (manager) => {
            await this.dropPending(code, manager);
            if (!barcode.catalogItemId) {
                await this.barcodes.remove(code, manager);
            }
        });

        this.logger.log(`scan ${code}: waiting scans discarded`);
        this.events.emit('barcode', { code, discarded: true });
    }

    public async undo(): Promise<ScanEntity | undefined> {
        const undone = await this.transactions.run(async (manager) => {
            const scans = manager.getRepository(ScanEntity);
            const scan = await scans.findOne({
                where: { undoneAt: IsNull(), result: Not('ignored') },
                order: { createdAt: 'DESC', id: 'DESC' }
            });
            if (!scan) {
                return undefined;
            }

            if (RECIPE_RESULTS.includes(scan.result)) {
                await this.undoRecipe(scan.id, manager);
            } else {
                if (scan.catalogItemId && scan.result !== 'needs_name' && scan.result !== 'not_on_list') {
                    await this.undoListChange(scan, manager);
                }
                await this.barcodes.uncountScan(scan.code, manager);
            }
            scan.undoneAt = new Date();

            return scans.save(scan);
        });

        if (undone) {
            this.events.emit('scan', {
                scanId: undone.id,
                code: undone.code,
                result: undone.result,
                title: undone.title ?? undefined,
                undone: true
            });
        }

        return undone;
    }

    public async repeatLookup(code: string): Promise<BarcodeEntity> {
        const barcode = await this.barcodes.get(code);
        const suggestions = await this.fetchSuggestions(code, barcode.suggestions);
        if (!barcode.catalogItemId) {
            await this.naming.askModel(code, suggestions ?? []);
        }

        return this.naming.getWithProposal(code);
    }

    public async lastScanAt(source: ScanSource): Promise<Date | undefined> {
        const scan = await this.scans.findOne({ where: { source }, order: { createdAt: 'DESC', id: 'DESC' } });

        return scan?.createdAt;
    }

    public history(limit: number): Promise<Array<ScanEntity>> {
        return this.scans.find({ relations: { changes: true }, order: { createdAt: 'DESC', id: 'DESC' }, take: limit });
    }

    private async writeRecipe(
        recipe: RecipeContent,
        source: ScanSource,
        { at, sentAt }: { at: Date; sentAt: Date | null },
        manager: EntityManager
    ): Promise<ScanOutcome> {
        const ingredients = cleanIngredients(recipe.ingredients);
        const unknown = await this.catalog.notForList(
            ingredients.map(({ catalogItemId }) => catalogItemId),
            manager
        );
        const known = ingredients.filter(({ catalogItemId }) => !unknown.includes(catalogItemId));
        const title = recipe.name.trim();
        const scan = await manager.getRepository(ScanEntity).save({
            code: writeRecipeCode({ name: title, ingredients }),
            source,
            result: unknown.length ? ('recipe_partial' as const) : ('recipe' as const),
            createdAt: at,
            sentAt,
            title
        });

        for (const { catalogItemId, quantity, note } of known) {
            const previous = await this.list.getSnapshot(catalogItemId, note, manager);
            await this.list.writeSnapshot(catalogItemId, note, addToEntry(previous, quantity), manager);
            await manager.getRepository(ScanChangeEntity).insert({
                scanId: scan.id,
                catalogItemId,
                note,
                quantity,
                previousState: previous?.state ?? null,
                previousQuantity: previous?.quantity ?? null
            });
        }

        return { scanId: scan.id, code: scan.code, result: scan.result, title, added: known.length, unknown };
    }

    private async undoRecipe(scanId: number, manager: EntityManager): Promise<void> {
        const changes = await manager.getRepository(ScanChangeEntity).find({ where: { scanId }, order: { id: 'ASC' } });

        for (const { catalogItemId, note, quantity, previousState, previousQuantity } of changes) {
            const previous: EntrySnapshot | undefined = previousState
                ? { state: previousState, quantity: previousQuantity ?? 0 }
                : undefined;
            const current = await this.list.getSnapshot(catalogItemId, note, manager);
            if (current) {
                await this.list.writeSnapshot(catalogItemId, note, takeBack({ quantity, previous }, current), manager);
            }
        }
    }

    private async write({ code, source, now, collecting }: NewScan, manager: EntityManager): Promise<RegisteredScan> {
        const scans = manager.getRepository(ScanEntity);
        const previous = await scans.findOne({
            where: { code, result: Not('ignored') },
            order: { createdAt: 'DESC', id: 'DESC' }
        });
        const barcode = await this.barcodes.findOrCreate(code, manager);
        const catalogItemId = barcode.catalogItemId ?? undefined;
        const note = catalogItemId ? cleanNote(barcode.note) : '';
        const entry = catalogItemId ? await this.list.getSnapshot(catalogItemId, note, manager) : undefined;
        const decision = decideScan({
            now,
            previousScanOfCodeAt: previous?.createdAt,
            catalogItemId,
            entry,
            collecting
        });

        const scan = await scans.save({
            code,
            source,
            result: decision.result,
            createdAt: now,
            collecting,
            catalogItemId: catalogItemId ?? null,
            note: catalogItemId ? note : null,
            previousState: entry?.state ?? null,
            previousQuantity: entry?.quantity ?? null
        });
        if (decision.result !== 'ignored') {
            await this.barcodes.countScan(barcode, now, manager);
            if (catalogItemId && decision.entry) {
                await this.list.writeSnapshot(catalogItemId, note, decision.entry, manager);
            }
        }

        return {
            outcome: {
                scanId: scan.id,
                code,
                result: decision.result,
                catalogItemId,
                itemName: barcode.catalogItem?.name,
                note: note || undefined,
                quantity: decision.entry?.quantity
            },
            suggestions: barcode.suggestions
        };
    }

    private async recipeSentBefore(
        recipe: RecipeContent,
        source: ScanSource,
        sentAt: Date
    ): Promise<ScanOutcome | undefined> {
        const code = writeRecipeCode({ name: recipe.name.trim(), ingredients: cleanIngredients(recipe.ingredients) });
        const same: FindOptionsWhere<ScanEntity> = { code, source, result: In(RECIPE_RESULTS) };
        const firstTry: Array<FindOptionsWhere<ScanEntity>> =
            source === 'handheld'
                ? [{ ...same, createdAt: Between(sentAt, new Date(sentAt.getTime() + MAX_HELD_MILLISECONDS)) }]
                : [];
        const scan = await this.scans.findOne({
            where: [{ ...same, sentAt }, ...firstTry],
            order: { createdAt: 'ASC', id: 'ASC' },
            relations: { changes: true }
        });

        return (
            scan && {
                scanId: scan.id,
                code,
                result: scan.result,
                title: scan.title ?? undefined,
                added: scan.changes?.length ?? 0,
                unknown: []
            }
        );
    }

    private async afterCommit(work: Promise<unknown>, what: string): Promise<void> {
        try {
            await work;
        } catch (error) {
            this.logger.warn(`${what} failed after the scan was saved: ${error}`);
        }
    }

    private acceptedTime(scannedAt?: Date): Date {
        const now = new Date();
        const age = scannedAt ? now.getTime() - scannedAt.getTime() : 0;

        return scannedAt && age >= 0 && age <= MAX_HELD_MILLISECONDS ? scannedAt : now;
    }

    private async applyPending(
        code: string,
        catalogItemId: number,
        note: string,
        manager: EntityManager
    ): Promise<number> {
        const scans = manager.getRepository(ScanEntity);
        const pending = await scans.find({
            where: { code, result: 'needs_name', undoneAt: IsNull() },
            order: { createdAt: 'ASC', id: 'ASC' }
        });

        for (const scan of pending) {
            const snapshot = await this.list.getSnapshot(catalogItemId, note, manager);
            const { result, entry } = scan.collecting ? collectEntry(snapshot) : addOneToEntry(snapshot);
            await scans.update(scan.id, {
                result,
                catalogItemId,
                note,
                previousState: snapshot?.state ?? null,
                previousQuantity: snapshot?.quantity ?? null
            });
            if (entry) {
                await this.list.writeSnapshot(catalogItemId, note, entry, manager);
            }
        }

        return pending.length;
    }

    private async dropPending(code: string, manager: EntityManager): Promise<number> {
        const dropped = await manager
            .getRepository(ScanEntity)
            .update({ code, result: 'needs_name', undoneAt: IsNull() }, { undoneAt: new Date() });

        return dropped.affected ?? 0;
    }

    private async undoListChange(scan: ScanEntity, manager: EntityManager): Promise<void> {
        const catalogItemId = scan.catalogItemId as number;
        const note = scan.note ?? '';
        if ((await this.catalog.unknownIds([catalogItemId], manager)).length) {
            return;
        }
        const current = await this.list.getSnapshot(catalogItemId, note, manager);

        if (scan.result === 'incremented' && current?.state === 'to_buy' && current.quantity > 1) {
            const lessOne = { state: 'to_buy' as const, quantity: current.quantity - 1 };
            await this.list.writeSnapshot(catalogItemId, note, lessOne, manager);
            return;
        }

        const previous = scan.previousState
            ? { state: scan.previousState, quantity: scan.previousQuantity ?? 0 }
            : undefined;
        await this.list.writeSnapshot(catalogItemId, note, previous, manager);
    }

    private async followUpUnknown(code: string, source: ScanSource, known?: Array<ProductSuggestion>): Promise<void> {
        const suggestions = known ?? (await this.fetchSuggestions(code));
        if (!known) {
            await this.naming.askModel(code, suggestions ?? []);
        }
        if (source === 'handheld') {
            await this.push.notifyUnknownBarcode(code, (await this.proposedName(code)) ?? suggestions?.[0]?.title);
        }
    }

    private async proposedName(code: string): Promise<string | undefined> {
        try {
            const { proposal } = await this.naming.getWithProposal(code);

            return proposal && (proposal.note ? `${proposal.name}, ${proposal.note}` : proposal.name);
        } catch (error) {
            this.logger.warn(`Proposing a name for ${code} failed: ${error}`);

            return undefined;
        }
    }

    private async fetchSuggestions(
        code: string,
        keep: Array<ProductSuggestion> = []
    ): Promise<Array<ProductSuggestion> | undefined> {
        try {
            const { suggestions, failed } = await this.connectors.lookupAll(code);
            const kept = keep.filter((known) => failed.includes(known.connectorId));
            const all = [...kept, ...suggestions];
            const found = suggestions.map((s) => `${s.connectorId} "${s.title}"`).join(', ') || 'no result';
            this.logger.log(`lookup ${code}: ${found}${failed.length ? `; no answer from ${failed.join(', ')}` : ''}`);
            await this.barcodes.storeLookup(code, all, failed);

            return all;
        } catch (error) {
            this.logger.warn(`Storing suggestions for ${code} failed: ${error}`);

            return undefined;
        }
    }
}
