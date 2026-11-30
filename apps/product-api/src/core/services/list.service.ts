import { randomUUID } from 'crypto';

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';

import { ListEntryChange, cleanNote } from '@barcodescanner/shared';

import { ListEntryEntity } from '../../data/entities';
import { repositoryFor } from '../../data/repository-for';
import { TransactionRunner } from '../../data/transaction.runner';
import { EntrySnapshot } from '../rules/scan-rules';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';

export interface OfflineChange extends ListEntryChange {
    id?: string;
    changedAt: Date;
}

export interface SnapshotChange {
    catalogItemId: number;
    note: string;
    snapshot: EntrySnapshot;
}

export interface OfflineResult {
    applied: number;
    skipped: Array<string>;
}

export const variantKey = (catalogItemId: number, note: string): string => `${catalogItemId}
${cleanNote(note)}`;

@Injectable()
export class ListService {
    constructor(
        @InjectRepository(ListEntryEntity) private readonly entries: Repository<ListEntryEntity>,
        private readonly transactions: TransactionRunner,
        private readonly catalog: CatalogService,
        private readonly events: EventsService
    ) {}

    public getEntries(): Promise<Array<ListEntryEntity>> {
        return this.entries.find({
            relations: { catalogItem: { section: true } },
            order: { updatedAt: 'DESC' }
        });
    }

    public async getSnapshot(
        catalogItemId: number,
        note: string,
        manager?: EntityManager
    ): Promise<EntrySnapshot | undefined> {
        const entry = await repositoryFor(this.entries, manager).findOneBy({ catalogItemId, note: cleanNote(note) });
        return entry ? { state: entry.state, quantity: entry.quantity } : undefined;
    }

    public async getSnapshots(
        variants: Array<{ catalogItemId: number; note: string }>,
        manager?: EntityManager
    ): Promise<Map<string, EntrySnapshot>> {
        const ids = [...new Set(variants.map(({ catalogItemId }) => catalogItemId))];
        const entries = ids.length ? await repositoryFor(this.entries, manager).findBy({ catalogItemId: In(ids) }) : [];

        return new Map(
            entries.map(({ catalogItemId, note, state, quantity }) => [
                variantKey(catalogItemId, note),
                { state, quantity }
            ])
        );
    }

    public async writeSnapshot(
        catalogItemId: number,
        note: string,
        snapshot: EntrySnapshot | undefined,
        manager?: EntityManager
    ): Promise<void> {
        const entries = repositoryFor(this.entries, manager);
        const variant = { catalogItemId, note: cleanNote(note) };
        const current = await entries.findOneBy(variant);

        if (!snapshot) {
            await entries.delete(variant);
        } else if (current) {
            await entries.update(current.id, { ...snapshot, updatedAt: new Date() });
        } else {
            await entries.insert({ id: randomUUID(), ...variant, ...snapshot, updatedAt: new Date() });
        }
    }

    public async writeSnapshots(changes: Array<SnapshotChange>, manager: EntityManager): Promise<void> {
        if (!changes.length) {
            return;
        }
        const entries = manager.getRepository(ListEntryEntity);
        const ids = [...new Set(changes.map(({ catalogItemId }) => catalogItemId))];
        const current = new Map(
            (await entries.findBy({ catalogItemId: In(ids) })).map((entry) => [
                variantKey(entry.catalogItemId, entry.note),
                entry
            ])
        );
        const updatedAt = new Date();
        const added: Array<ListEntryEntity> = [];
        for (const { catalogItemId, note, snapshot } of changes) {
            const entry = current.get(variantKey(catalogItemId, note));
            if (entry) {
                await entries.update(entry.id, { ...snapshot, updatedAt });
            } else {
                added.push({ id: randomUUID(), catalogItemId, note: cleanNote(note), ...snapshot, updatedAt });
            }
        }
        if (added.length) {
            await entries.insert(added);
        }
    }

    public async remove(id: string): Promise<void> {
        await this.entries.delete({ id });
        this.events.emit('list', { entryId: id });
    }

    public async applyOffline(changes: Array<OfflineChange>): Promise<OfflineResult> {
        const { applied, skipped, lastId } = await this.transactions.run(async (manager) => {
            const entries = manager.getRepository(ListEntryEntity);
            const skipped = new Set<string>();
            const lastServerChange = new Map<string, number>();
            let applied = 0;
            let lastId: string | undefined;

            for (const { id, changedAt, ...change } of changes) {
                const current = id
                    ? await entries.findOneBy({ id })
                    : await entries.findOneBy({ catalogItemId: change.catalogItemId, note: cleanNote(change.note) });
                const entryId = id ?? current?.id ?? randomUUID();
                if (!lastServerChange.has(entryId)) {
                    lastServerChange.set(entryId, current?.updatedAt.getTime() ?? 0);
                }
                const changedOnServerSince = (lastServerChange.get(entryId) ?? 0) > changedAt.getTime();
                const catalogItemId = current?.catalogItemId ?? change.catalogItemId;
                if (changedOnServerSince || !catalogItemId || !(await this.listable(catalogItemId, manager))) {
                    skipped.add(entryId);
                    continue;
                }

                lastId = await this.changeIn(manager, entryId, { ...change, catalogItemId });
                applied++;
            }

            return { applied, skipped: [...skipped], lastId };
        });
        if (lastId) {
            this.events.emit('list', { entryId: lastId });
        }

        return { applied, skipped };
    }

    public async change(id: string, change: ListEntryChange): Promise<ListEntryEntity> {
        const savedId = await this.transactions.run((manager) => this.changeIn(manager, id, change));
        this.events.emit('list', { entryId: savedId });

        return this.entries.findOneOrFail({ where: { id: savedId }, relations: { catalogItem: { section: true } } });
    }

    private async changeIn(manager: EntityManager, id: string, change: ListEntryChange): Promise<string> {
        const entries = manager.getRepository(ListEntryEntity);
        const current = await entries.findOneBy({ id });
        const catalogItemId = current?.catalogItemId ?? change.catalogItemId;
        if (!catalogItemId || !(await this.listable(catalogItemId, manager))) {
            throw new NotFoundException(`List entry ${id} does not exist`);
        }

        const note = change.note === undefined ? (current?.note ?? '') : cleanNote(change.note);
        const variant = await entries.findOneBy({ catalogItemId, note });
        const target = variant && variant.id !== id ? variant : current;
        const state = change.state ?? current?.state ?? variant?.state ?? 'to_buy';
        const quantity = state === 'recent' ? 0 : Math.max(1, change.quantity ?? (current ?? variant)?.quantity ?? 1);

        if (current && variant && variant.id !== id) {
            await entries.delete({ id });
            const merged = state === 'to_buy' && variant.state === 'to_buy' ? variant.quantity + quantity : quantity;
            await entries.update(variant.id, {
                state: state === 'to_buy' ? 'to_buy' : variant.state,
                quantity: state === 'to_buy' ? merged : variant.quantity,
                updatedAt: new Date()
            });

            return variant.id;
        }

        const entryId = target?.id ?? id;
        await entries.save({ id: entryId, catalogItemId, note, state, quantity, updatedAt: new Date() });

        return entryId;
    }

    private async listable(catalogItemId: number, manager: EntityManager): Promise<boolean> {
        return !(await this.catalog.missingIds([catalogItemId], { listable: true }, manager)).length;
    }
}
