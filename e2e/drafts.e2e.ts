import { APIRequestContext, Locator, Page, expect, test } from '@playwright/test';

import { IMPORTED_RECIPE } from './gemini-stand-in.mjs';
import { CatalogItem, listOf } from './helpers';

type Product = CatalogItem & { draft: boolean };

interface Recipe {
    id: number;
    ingredients: Array<{ catalogItemId: number; text: string }>;
}

const NAME = IMPORTED_RECIPE.name;
const [SEEDED, CONFIRMED, REPLACED] = IMPORTED_RECIPE.ingredients;
const REPLACEMENT = 'Tomaten';
const HOLDS_DRAFT = 'Bevat een conceptproduct: de code kan niet worden afgedrukt';

const productNamed = async (request: APIRequestContext, name: string): Promise<Product> =>
    ((await (await request.get('/api/v1/catalog')).json()) as Array<Product>).find(
        (item) => item.name === name
    ) as Product;
const recipeOf = async (request: APIRequestContext, id: number): Promise<Recipe> =>
    (await request.get(`/api/v1/recipes/${id}`)).json();
const recipeIdOf = (page: Page): number => Number(/#\/recipes\/(\d+)/.exec(page.url())?.[1]);
const draftCard = (page: Page, name: string): Locator => page.locator('a.card.draft', { hasText: name });

test.describe.configure({ mode: 'serial' });

let recipeId: number;

test('import a recipe from pasted text: a new product becomes a draft that the recipe holds but the list refuses', async ({
    page,
    request
}) => {
    await page.goto('/#/recipes');
    await page.getByRole('button', { name: 'Recept importeren' }).click();
    const sheet = page.locator('app-sheet');
    await sheet
        .locator('#recipe-source')
        .fill([NAME, ...IMPORTED_RECIPE.ingredients.map(({ line }) => line), 'Alles koken.'].join('\n'));
    await sheet.getByRole('button', { name: 'Recept importeren' }).click();

    await expect(page.getByRole('heading', { name: NAME, exact: true })).toBeVisible();
    recipeId = recipeIdOf(page);
    await expect(page.locator('.ingredient-lines li')).toContainText(
        IMPORTED_RECIPE.ingredients.map(({ line }) => line)
    );
    await expect(page.locator('.ingredient-lines li').filter({ has: page.locator('.draft-mark') })).toContainText([
        CONFIRMED.line,
        REPLACED.line
    ]);
    await expect(page.locator('.ingredient-lines li', { hasText: SEEDED.line }).locator('.draft-mark')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Codes afdrukken' })).toBeDisabled();
    await expect(page.locator('app-recipe-code').getByRole('img', { name: HOLDS_DRAFT })).toBeVisible();

    const seeded = await productNamed(request, SEEDED.newName);
    const draft = await productNamed(request, CONFIRMED.newName);
    expect([seeded.draft, draft.draft, (await productNamed(request, REPLACED.newName)).draft]).toEqual([
        false,
        true,
        true
    ]);

    await page.getByRole('button', { name: 'Op lijst', exact: true }).click();
    const tickSheet = page.locator('app-recipe-sheet');
    await expect(tickSheet.locator('.choice.draft .choice-name')).toHaveText([CONFIRMED.newName, REPLACED.newName]);
    await expect(tickSheet.locator('input[type=checkbox]')).toHaveCount(1);
    await tickSheet.locator('button.primary').click();
    await expect(page.getByText(`${NAME}: 1 product op de lijst`)).toBeVisible();
    await expect
        .poll(async () => (await listOf(request)).filter((entry) => entry.catalogItem.name === SEEDED.newName).length)
        .toBe(1);
    expect((await listOf(request)).some((entry) => entry.catalogItemId === draft.id)).toBe(false);
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect
        .poll(async () =>
            (await listOf(request)).some((entry) => entry.catalogItemId === seeded.id && entry.state === 'to_buy')
        )
        .toBe(false);

    const refused = await request.patch(`/api/v1/list/${crypto.randomUUID()}`, {
        data: { catalogItemId: draft.id, state: 'to_buy', quantity: 1 }
    });
    expect(refused.status()).toBe(404);

    await page.goto('/#/recipes');
    await page.getByRole('button', { name: 'Recepten kiezen' }).click();
    await expect(page.locator(`#recipe-select-${recipeId}`)).toBeDisabled();
});

test('review the drafts in the inbox: replace one by an existing product and confirm the other', async ({
    page,
    request
}) => {
    const replaced = await productNamed(request, REPLACED.newName);
    const replacement = await productNamed(request, REPLACEMENT);
    const confirmed = await productNamed(request, CONFIRMED.newName);

    await page.goto('/#/inbox');
    await expect(page.locator('a.card.draft')).toHaveCount(2);
    await draftCard(page, REPLACED.newName).click();
    await expect(page.getByRole('heading', { name: REPLACED.newName, exact: true })).toBeVisible();
    await expect(page.locator('.draft-mark')).toHaveText('Concept');
    await page.getByRole('button', { name: 'Vervangen door een ander product' }).click();
    const review = page.locator('.review');
    await review.locator('app-item-autocomplete input').fill(REPLACEMENT);
    await review
        .locator('.option')
        .filter({ has: page.locator('span.grow', { hasText: new RegExp(`^${REPLACEMENT}$`) }) })
        .click();

    await expect(page).toHaveURL(/#\/inbox$/);
    await expect(page.locator('a.card.draft')).toHaveCount(1);
    expect((await request.get(`/api/v1/catalog/${replaced.id}`)).status()).toBe(404);

    await draftCard(page, CONFIRMED.newName).click();
    await page.getByRole('button', { name: 'Bevestigen als product' }).click();
    await expect(page).toHaveURL(/#\/inbox$/);
    await expect(page.locator('a.card.draft')).toHaveCount(0);
    expect((await productNamed(request, CONFIRMED.newName)).draft).toBe(false);

    const recipe = await recipeOf(request, recipeId);
    expect(recipe.ingredients.map(({ catalogItemId }) => catalogItemId)).toEqual([
        (await productNamed(request, SEEDED.newName)).id,
        confirmed.id,
        replacement.id
    ]);

    await page.goto(`/#/recipes/${recipeId}`);
    await expect(page.getByRole('heading', { name: NAME, exact: true })).toBeVisible();
    await expect(page.locator('.ingredient-lines .draft-mark')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Codes afdrukken' })).toBeEnabled();
    await expect(page.getByRole('img', { name: HOLDS_DRAFT })).toHaveCount(0);
});
