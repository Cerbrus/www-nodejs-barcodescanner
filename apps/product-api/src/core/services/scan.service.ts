import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, FindOptionsWhere, In, IsNull, Not, Repository } from 'typeorm';

import { ScanOutcome, ScanResult, ScanSource, cleanNote } from '@barcodescanner/shared';

import { ScanChangeEntity, ScanEntity } from '../../data/entities';
import { TransactionRunner } from '../../data/transaction.runner';
import {
    EntrySnapshot,
    MAX_HELD_MILLISECONDS,
    acceptedTime,
    addOneToEntry,
    collectEntry,
    decideScan,
    takeBack
} from '../rules/scan-rules';
import { BarcodeService } from './barcode.service';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';
import { ListService } from './list.service';

const RECIPE_RESULTS: Array<ScanResult> = ['recipe', 'recipe_partial'];

export interface ScanOptions {
    scannedAt?: Date;
    collecting?: boolean;
}

export interface RecipeScan {
    code: string;
    source: ScanSource;
    result: 'recipe' | 'recipe_partial';
    createdAt: Date;
    sentAt: Date | null;
    title: string;
}

export interface ScanChange {
    catalogItemId: number;
    note: string;
    quantity: number;
    previous?: EntrySnapshot;
}

interface NewScan {
    code: string;
    source: ScanSource;
    now: Date;
    collecting: boolean;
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
        private readonly events: EventsService
    ) {}

    public async register(
        code: string,
        source: ScanSource,
        { scannedAt, collecting = false }: ScanOptions = {}
    ): Promise<ScanOutcome> {
        const now = acceptedTime(this.now(), scannedAt);
        const outcome = await this.transactions.run((manager) =>
            this.write({ code, source, now, collecting }, manager)
        );

        const name = outcome.note ? `${outcome.itemName}, ${outcome.note}` : outcome.itemName;
        this.logger.log(`scan ${code} from ${source}: ${outcome.result}${name ? ` (${name})` : ''}`);
        if (outcome.result !== 'ignored') {
            this.events.emit('scan', { ...outcome, source });
        }

        return outcome;
    }

    public now(): Date {
        return new Date();
    }

    public async writeRecipeScan(
        scan: RecipeScan,
        changes: Array<ScanChange>,
        manager: EntityManager
    ): Promise<ScanEntity> {
        const saved = await manager.getRepository(ScanEntity).save(scan);
        if (changes.length) {
            await manager.getRepository(ScanChangeEntity).insert(
                changes.map(({ catalogItemId, note, quantity, previous }) => ({
                    scanId: saved.id,
                    catalogItemId,
                    note,
                    quantity,
                    previousState: previous?.state ?? null,
                    previousQuantity: previous?.quantity ?? null
                }))
            );
        }

        return saved;
    }

    public async recipeSentBefore(
        code: string,
        source: ScanSource,
        sentAt: Date,
        manager: EntityManager
    ): Promise<ScanOutcome | undefined> {
        const same: FindOptionsWhere<ScanEntity> = { code, source, result: In(RECIPE_RESULTS) };
        const firstTry: Array<FindOptionsWhere<ScanEntity>> =
            source === 'handheld'
                ? [{ ...same, createdAt: Between(sentAt, new Date(sentAt.getTime() + MAX_HELD_MILLISECONDS)) }]
                : [];
        const scan = await manager.getRepository(ScanEntity).findOne({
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

    public async applyPending(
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

    public async dropPending(code: string, manager: EntityManager): Promise<number> {
        const dropped = await manager
            .getRepository(ScanEntity)
            .update({ code, result: 'needs_name', undoneAt: IsNull() }, { undoneAt: new Date() });

        return dropped.affected ?? 0;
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

    public async lastScanAt(source: ScanSource): Promise<Date | undefined> {
        const scan = await this.scans.findOne({ where: { source }, order: { createdAt: 'DESC', id: 'DESC' } });

        return scan?.createdAt;
    }

    public history(limit: number): Promise<Array<ScanEntity>> {
        return this.scans.find({ relations: { changes: true }, order: { createdAt: 'DESC', id: 'DESC' }, take: limit });
    }

    private async write({ code, source, now, collecting }: NewScan, manager: EntityManager): Promise<ScanOutcome> {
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
            scanId: scan.id,
            code,
            result: decision.result,
            catalogItemId,
            itemName: barcode.catalogItem?.name,
            note: note || undefined,
            quantity: decision.entry?.quantity
        };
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

    private async undoListChange(scan: ScanEntity, manager: EntityManager): Promise<void> {
        const catalogItemId = scan.catalogItemId as number;
        const note = scan.note ?? '';
        if ((await this.catalog.missingIds([catalogItemId], { listable: false }, manager)).length) {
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
}
