import { readFileSync } from 'fs';
import { readdir } from 'fs/promises';

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsWhere, In, Like, QueryFailedError, Repository } from 'typeorm';

import { CatalogItemInput, cleanProductName, productNameKey } from '@barcodescanner/shared';

import { AppConfig } from '../../config/app.config';
import { CatalogItemEntity, SectionEntity } from '../../data/entities';
import { repositoryFor } from '../../data/repository-for';
import { EventsService } from './events.service';

export type NewCatalogItem = Required<Pick<CatalogItemInput, 'name' | 'sectionId'>> &
    CatalogItemInput & { draft?: boolean; custom?: boolean };

export interface NewSection {
    id: string;
    name: string;
    sortOrder: number;
    emoji?: string;
}

const usedElsewhere = (error: unknown): boolean =>
    error instanceof QueryFailedError &&
    ['SQLITE_CONSTRAINT_FOREIGNKEY', 'SQLITE_CONSTRAINT_TRIGGER'].includes(
        (error.driverError as { code?: string }).code ?? ''
    );

@Injectable()
export class CatalogService {
    private seedIcons?: Map<string, string>;

    constructor(
        @InjectRepository(SectionEntity) private readonly sections: Repository<SectionEntity>,
        @InjectRepository(CatalogItemEntity) private readonly items: Repository<CatalogItemEntity>,
        private readonly events: EventsService,
        private readonly config: AppConfig
    ) {}

    public getSections(): Promise<Array<SectionEntity>> {
        return this.sections.find({ order: { sortOrder: 'ASC' } });
    }

    public getItems(search?: string): Promise<Array<CatalogItemEntity>> {
        return this.items.find({
            where: search ? { name: Like(`%${search}%`) } : {},
            order: { name: 'ASC' }
        });
    }

    public async getItem(id: number): Promise<CatalogItemEntity> {
        const item = await this.items.findOne({ where: { id }, relations: { section: true, barcodes: true } });
        if (!item) {
            throw new NotFoundException(`Catalog item ${id} does not exist`);
        }

        return item;
    }

    public async missingIds(
        ids: Array<number>,
        { listable }: { listable: boolean },
        manager?: EntityManager
    ): Promise<Array<number>> {
        const where: FindOptionsWhere<CatalogItemEntity> = listable ? { id: In(ids), draft: false } : { id: In(ids) };
        const found = await repositoryFor(this.items, manager).find({ where, select: { id: true } });
        const present = new Set(found.map(({ id }) => id));

        return [...new Set(ids)].filter((id) => !present.has(id));
    }

    public hasSections(): Promise<boolean> {
        return this.sections.exists();
    }

    public async insertSections(sections: Array<NewSection>, manager: EntityManager): Promise<void> {
        await manager.getRepository(SectionEntity).insert(sections);
    }

    public async createItem(input: NewCatalogItem): Promise<CatalogItemEntity> {
        const item = await this.insertItem(input, this.items.manager);
        this.events.emit('catalog', { catalogItemId: item.id });

        return item;
    }

    public async insertItem(input: NewCatalogItem, manager: EntityManager): Promise<CatalogItemEntity> {
        await this.checkSection(input.sectionId, manager);
        const name = await this.freeName(input.name, manager);
        const { sectionId, icon, emoji, stocked, draft, custom = true } = input;

        return manager.getRepository(CatalogItemEntity).save({
            name,
            nameKey: productNameKey(name),
            sectionId,
            icon,
            emoji,
            stocked,
            draft,
            custom
        });
    }

    public async updateItem(id: number, input: CatalogItemInput): Promise<CatalogItemEntity> {
        await this.getItem(id);
        await this.checkSection(input.sectionId, this.items.manager);
        const name = input.name === undefined ? undefined : await this.freeName(input.name, this.items.manager, id);
        const { sectionId, icon, emoji, stocked } = input;
        await this.items.update(id, { name, nameKey: name && productNameKey(name), sectionId, icon, emoji, stocked });
        this.events.emit('catalog', { catalogItemId: id });

        return this.getItem(id);
    }

    public async confirmDraft(id: number): Promise<CatalogItemEntity> {
        await this.getItem(id);
        await this.items.update(id, { draft: false });
        this.events.emit('catalog', { catalogItemId: id });

        return this.getItem(id);
    }

    public async deleteItem(id: number): Promise<void> {
        await this.getItem(id);
        try {
            await this.items.delete(id);
        } catch (error) {
            if (usedElsewhere(error)) {
                throw new ConflictException(`Catalog item ${id} is used by a recipe`);
            }
            throw error;
        }
        this.events.emit('catalog', { catalogItemId: id, deleted: true });
    }

    public async removeReplaced(id: number, manager: EntityManager): Promise<void> {
        await manager.getRepository(CatalogItemEntity).delete(id);
    }

    public async getIconNames(): Promise<Array<string>> {
        try {
            const files = await readdir(this.config.iconsPath);
            return files
                .filter((file) => file.endsWith('.png'))
                .map((file) => file.slice(0, -'.png'.length))
                .sort();
        } catch {
            return [];
        }
    }

    public defaultIcon(name: string): string | undefined {
        this.seedIcons ??= this.readSeedIcons();
        return this.seedIcons.get(productNameKey(name));
    }

    private readSeedIcons(): Map<string, string> {
        try {
            const seed = JSON.parse(readFileSync(this.config.seedPath, 'utf-8')) as {
                items: Array<{ name: string; icon?: string }>;
            };
            return new Map(
                seed.items.flatMap(({ name, icon }) => (icon ? [[productNameKey(name), icon] as const] : []))
            );
        } catch {
            return new Map();
        }
    }

    private async checkSection(sectionId: string | undefined, manager: EntityManager): Promise<void> {
        if (sectionId && !(await manager.getRepository(SectionEntity).existsBy({ id: sectionId }))) {
            throw new NotFoundException(`Section ${sectionId} does not exist`);
        }
    }

    private async freeName(typed: string, manager: EntityManager, ownId?: number): Promise<string> {
        const name = cleanProductName(typed);
        if (!name) {
            throw new BadRequestException('A catalog item needs a name');
        }
        const sameName = await manager.getRepository(CatalogItemEntity).findOneBy({ nameKey: productNameKey(name) });
        if (sameName && sameName.id !== ownId) {
            throw new ConflictException(`A catalog item named "${sameName.name}" already exists`);
        }

        return name;
    }
}
