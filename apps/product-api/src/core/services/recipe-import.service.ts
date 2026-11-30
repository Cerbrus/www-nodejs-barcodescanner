import { Injectable, Logger, UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { RecipeIngredient, productNameKey } from '@barcodescanner/shared';

import { RecipeEntity } from '../../data/entities';
import { TransactionRunner } from '../../data/transaction.runner';
import {
    IMPORT_SCHEMA,
    NewProduct,
    PAGE_SCHEMA,
    freeName,
    holdsLink,
    importPrompt,
    linkIn,
    pagePrompt,
    readImport,
    readPage,
    readPagePicture,
    sourceToRead
} from '../rules/recipe-import';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';
import { GeminiService } from './gemini.service';
import { RecipePageService } from './recipe-page.service';
import { RecipePictureService } from './recipe-picture.service';
import { RecipeService } from './recipe.service';

const LINK_ATTEMPTS = 2;

@Injectable()
export class RecipeImportService {
    private readonly logger = new Logger(RecipeImportService.name);

    constructor(
        private readonly gemini: GeminiService,
        private readonly catalog: CatalogService,
        private readonly recipes: RecipeService,
        private readonly pictures: RecipePictureService,
        private readonly pages: RecipePageService,
        private readonly transactions: TransactionRunner,
        private readonly events: EventsService
    ) {}

    public get available(): boolean {
        return this.gemini.enabled;
    }

    public async import(source: string): Promise<RecipeEntity> {
        const choices = {
            products: (await this.catalog.getItems()).map(({ id, name }) => ({ id, name })),
            sections: (await this.catalog.getSections()).map(({ id, name }) => ({ id, name })),
            icons: await this.catalog.getIconNames()
        };
        const page = holdsLink(source) ? await this.pageOf(source) : { text: source, picture: '' };
        const text = page?.text;
        const answer = text
            ? await this.gemini.ask({ input: importPrompt(text, choices), schema: IMPORT_SCHEMA, readLinks: false })
            : undefined;
        const read = readImport(answer?.value, choices);
        if (!read) {
            throw new UnprocessableEntityException('No recipe could be read from this');
        }

        const takenNames = (await this.recipes.getAll()).map(({ name }) => name);
        const { recipeId, drafts } = await this.transactions.run(async (manager) => {
            const made = new Map<string, number>();
            const ingredients: Array<RecipeIngredient> = [];
            for (const { catalogItemId, product, quantity, note, text } of read.rows) {
                ingredients.push({
                    catalogItemId: catalogItemId ?? (await this.draftOf(product, made, manager)),
                    quantity,
                    note,
                    text
                });
            }
            const id = await this.recipes.createIn(
                {
                    name: freeName(read.name, takenNames),
                    description: read.description,
                    sourceUrl: linkIn(source),
                    category: read.category,
                    ingredients
                },
                manager
            );

            return { recipeId: id, drafts: [...made.values()] };
        });
        for (const catalogItemId of drafts) {
            this.events.emit('catalog', { catalogItemId });
        }
        const recipe = await this.recipes.announce(recipeId);
        this.logger.log(`recipe "${recipe.name}" imported, ${drafts.length} draft product(s) made`);

        return page?.picture ? this.withPicture(recipe, page.picture) : recipe;
    }

    private async withPicture(recipe: RecipeEntity, address: string): Promise<RecipeEntity> {
        try {
            return await this.recipes.setPicture(recipe.id, await this.pictures.download(address), address);
        } catch (error) {
            this.logger.warn(`recipe "${recipe.name}" is kept without its picture: ${error}`);

            return recipe;
        }
    }

    private async pageOf(source: string): Promise<{ text?: string; picture: string } | undefined> {
        const own = await this.pages.read(linkIn(source));
        if (own?.text) {
            return own;
        }

        for (let attempt = 0; attempt < LINK_ATTEMPTS; attempt++) {
            const { value, linkRead } = await this.gemini.ask({
                input: pagePrompt(sourceToRead(source)),
                schema: PAGE_SCHEMA,
                readLinks: true
            });
            if (linkRead) {
                return { text: readPage(value), picture: readPagePicture(value) || (own?.picture ?? '') };
            }
            this.logger.warn('the answer was made without reading the link');
        }

        return undefined;
    }

    private async draftOf(
        product: NewProduct | undefined,
        made: Map<string, number>,
        manager: EntityManager
    ): Promise<number> {
        const { name, sectionId, icon, emoji } = product as NewProduct;
        const key = productNameKey(name);
        const known = made.get(key);
        if (known) {
            return known;
        }

        const draft = await this.catalog.insertItem(
            { name, sectionId, icon: this.catalog.defaultIcon(name) ?? icon, emoji, draft: true },
            manager
        );
        made.set(key, draft.id);

        return draft.id;
    }
}
