import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { RecipeContent, ScanOutcome, ScanSource, cleanIngredients, readRecipeCode } from '@barcodescanner/shared';

import { TransactionRunner } from '../../data/transaction.runner';
import { recipeCode } from '../rules/recipe-codes';
import { acceptedTime, addToEntry } from '../rules/scan-rules';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';
import { ListService, variantKey } from './list.service';
import { PushService } from './push.service';
import { RecipeService } from './recipe.service';
import { ScanService } from './scan.service';

export interface ChosenRecipe extends RecipeContent {
    code?: string;
    save?: boolean;
    addedAt?: Date;
}

interface Sent {
    at: Date;
    sentAt: Date | null;
}

interface Addition {
    outcome: ScanOutcome;
    repeated?: boolean;
}

@Injectable()
export class RecipeAdditionService {
    private readonly logger = new Logger(RecipeAdditionService.name);

    constructor(
        private readonly transactions: TransactionRunner,
        private readonly scans: ScanService,
        private readonly catalog: CatalogService,
        private readonly list: ListService,
        private readonly recipes: RecipeService,
        private readonly push: PushService,
        private readonly events: EventsService
    ) {}

    public async scanRecipe(code: string, source: ScanSource, scannedAt?: Date): Promise<ScanOutcome> {
        const recipe = readRecipeCode(code);
        if (!recipe?.name.trim()) {
            throw new BadRequestException('This is not a recipe code the app can read');
        }

        const { outcome, repeated } = await this.addRecipe(recipe, source, scannedAt);
        if (repeated) {
            return outcome;
        }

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
        const { outcome, repeated } = await this.addRecipe(chosen, source, addedAt);
        if (scanned && !repeated) {
            await this.afterCommit(
                save ? this.recipes.keepIfUnknown(scanned) : this.recipes.offerIfUnknown(scanned),
                `keeping recipe "${scanned.name.trim()}"`
            );
        }

        return outcome;
    }

    private async addRecipe(recipe: RecipeContent, source: ScanSource, scannedAt?: Date): Promise<Addition> {
        const sent = { at: acceptedTime(this.scans.now(), scannedAt), sentAt: scannedAt ?? null };
        const addition = await this.transactions.run(async (manager): Promise<Addition> => {
            const earlier =
                scannedAt && (await this.scans.recipeSentBefore(recipeCode(recipe), source, scannedAt, manager));

            return earlier
                ? { outcome: earlier, repeated: true }
                : { outcome: await this.writeRecipe(recipe, source, sent, manager) };
        });
        if (addition.repeated) {
            return addition;
        }

        const { outcome } = addition;
        this.logger.log(
            `recipe "${outcome.title}" from ${source}: ${outcome.added} added${outcome.unknown?.length ? `, unknown product ${outcome.unknown.join(', ')}` : ''}`
        );
        this.events.emit('scan', { ...outcome, source });

        return addition;
    }

    private async writeRecipe(
        recipe: RecipeContent,
        source: ScanSource,
        { at, sentAt }: Sent,
        manager: EntityManager
    ): Promise<ScanOutcome> {
        const ingredients = cleanIngredients(recipe.ingredients);
        const unknown = await this.catalog.missingIds(
            ingredients.map(({ catalogItemId }) => catalogItemId),
            { listable: true },
            manager
        );
        const known = ingredients.filter(({ catalogItemId }) => !unknown.includes(catalogItemId));
        const previous = await this.list.getSnapshots(known, manager);
        const changes = known.map(({ catalogItemId, quantity, note }) => ({
            catalogItemId,
            note,
            quantity,
            previous: previous.get(variantKey(catalogItemId, note))
        }));
        await this.list.writeSnapshots(
            changes.map(({ catalogItemId, note, quantity, previous }) => ({
                catalogItemId,
                note,
                snapshot: addToEntry(previous, quantity)
            })),
            manager
        );
        const title = recipe.name.trim();
        const scan = await this.scans.writeRecipeScan(
            {
                code: recipeCode(recipe),
                source,
                result: unknown.length ? 'recipe_partial' : 'recipe',
                createdAt: at,
                sentAt,
                title
            },
            changes,
            manager
        );

        return { scanId: scan.id, code: scan.code, result: scan.result, title, added: known.length, unknown };
    }

    private async afterCommit(work: Promise<unknown>, what: string): Promise<void> {
        try {
            await work;
        } catch (error) {
            this.logger.warn(`${what} failed after the scan was saved: ${error}`);
        }
    }
}
