import { existsSync, readFileSync } from 'fs';

import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';

import { ListState } from '@barcodescanner/shared';

import { AppConfig } from '../../config/app.config';
import { TransactionRunner } from '../../data/transaction.runner';
import { CatalogService } from './catalog.service';
import { ListService } from './list.service';

interface SeedFile {
    sections: Array<{ id: string; name: string; order: number; emoji?: string }>;
    items: Array<{
        name: string;
        sectionId: string;
        icon: string | null;
        custom: boolean;
        emoji?: string;
        stocked?: boolean;
    }>;
    list: Array<{ name: string; state: ListState; note: string }>;
}

@Injectable()
export class SeedService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SeedService.name);

    constructor(
        private readonly catalog: CatalogService,
        private readonly list: ListService,
        private readonly transactions: TransactionRunner,
        private readonly config: AppConfig
    ) {}

    public async onApplicationBootstrap(): Promise<void> {
        if (await this.catalog.hasSections()) {
            return;
        }
        if (!existsSync(this.config.seedPath)) {
            this.logger.warn(`No seed file at ${this.config.seedPath}; the catalog starts empty`);
            return;
        }

        const seed = JSON.parse(readFileSync(this.config.seedPath, 'utf-8')) as SeedFile;
        await this.transactions.run(async (manager) => {
            await this.catalog.insertSections(
                seed.sections.map(({ id, name, order, emoji }) => ({ id, name, sortOrder: order, emoji })),
                manager
            );
            const idByName = new Map<string, number>();
            for (const { icon, ...item } of seed.items) {
                const saved = await this.catalog.insertItem({ ...item, icon: icon ?? undefined }, manager);
                idByName.set(item.name, saved.id);
            }
            await this.list.writeSnapshots(
                seed.list.flatMap(({ name, state, note }) => {
                    const catalogItemId = idByName.get(name);

                    return catalogItemId
                        ? [{ catalogItemId, note, snapshot: { state, quantity: state === 'to_buy' ? 1 : 0 } }]
                        : [];
                }),
                manager
            );
        });
        this.logger.log(
            `Seeded ${seed.sections.length} sections, ${seed.items.length} items, ${seed.list.length} list entries`
        );
    }
}
