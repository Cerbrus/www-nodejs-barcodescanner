import { APIRequestContext, Page, expect, test } from '@playwright/test';

import { withCheckDigit } from './barcode-video.mjs';
import { PROPOSED_PRODUCT } from './gemini-stand-in.mjs';
import { CatalogItem, listOf, productOffTheList } from './helpers';

const VARIANT = 'Halfvolle';

test.describe.configure({ mode: 'serial' });

const anotherProduct = async (request: APIRequestContext, besides: CatalogItem): Promise<CatalogItem> => {
    const catalog = (await (await request.get('/api/v1/catalog')).json()) as Array<CatalogItem>;
    const listed = new Set((await listOf(request)).map((entry) => entry.catalogItemId));

    return catalog.find(
        (item) => item.id !== besides.id && !listed.has(item.id) && !item.name.includes(besides.name)
    ) as CatalogItem;
};

const typeCode = async (page: Page, code: string): Promise<void> => {
    await page.goto('/#/scan');
    await page.locator('button.handle').click();
    await page.locator('form.manual input').fill(code);
    await page.locator('form.manual button[type=submit]').click();
};

const scanWithProposal = async (page: Page, code: string, proposed: CatalogItem): Promise<void> => {
    await page.route(`**/api/v1/barcodes/${code}`, async (route) => {
        if (route.request().method() !== 'GET') {
            return route.continue();
        }

        const response = await route.fetch();
        const barcode = (await response.json()) as object;

        return route.fulfill({
            response,
            json: { ...barcode, proposal: { catalogItemId: proposed.id, name: proposed.name, note: VARIANT } }
        });
    });

    await typeCode(page, code);
    await expect(page.locator('app-naming-prompt .proposal')).toContainText(proposed.name);
    await expect(page.locator('#naming-variant')).toHaveValue(VARIANT);
};

const barcodeOf = async (
    request: APIRequestContext,
    code: string
): Promise<{ catalogItemId?: number; note?: string }> => (await request.get(`/api/v1/barcodes/${code}`)).json();

test('link the proposed product with its variant in one tap', async ({ page, request }) => {
    const code = withCheckDigit('871040099003');
    const proposed = await productOffTheList(request);

    await scanWithProposal(page, code, proposed);
    await page.locator('app-naming-prompt .proposal button.primary').click();
    await expect(page.locator('app-naming-prompt')).toHaveCount(0);

    const barcode = await barcodeOf(request, code);
    expect([barcode.catalogItemId, barcode.note]).toEqual([proposed.id, VARIANT]);
    expect((await listOf(request)).some((entry) => entry.catalogItemId === proposed.id && entry.note === VARIANT)).toBe(
        true
    );
});

test('pick another product than the proposed one, without the proposed variant', async ({ page, request }) => {
    const code = withCheckDigit('871040099004');
    const other = await productOffTheList(request);
    const proposed = await anotherProduct(request, other);

    await scanWithProposal(page, code, proposed);
    const prompt = page.locator('app-naming-prompt');
    await prompt.locator('app-item-autocomplete input').fill(other.name);
    await expect(page.locator('#naming-variant')).toHaveValue('');
    await prompt.locator('app-item-autocomplete .option').first().click();
    await expect(prompt).toHaveCount(0);

    const barcode = await barcodeOf(request, code);
    expect([barcode.catalogItemId, barcode.note ?? '']).toEqual([other.id, '']);
    expect((await listOf(request)).some((entry) => entry.catalogItemId === other.id && entry.note === '')).toBe(true);
});

test('an unknown barcode gets the product the AI service proposes, a new one with its section and icon', async ({
    page,
    request
}) => {
    const code = withCheckDigit('871040099006');
    const { newName, note, sectionId, icon } = PROPOSED_PRODUCT;

    await typeCode(page, code);
    const prompt = page.locator('app-naming-prompt');
    await expect(prompt.locator('.proposal')).toContainText(newName);
    await expect(page.locator('#naming-variant')).toHaveValue(note);
    await prompt.locator('.proposal button.primary').click();
    const form = prompt.locator('app-new-item-form');
    await expect(form.locator('#new-item-name')).toHaveValue(newName);
    await expect(form.locator('#new-item-section')).toHaveValue(sectionId);
    await expect(form.locator('button.icon-choice img')).toHaveAttribute('src', `/icons/${icon}.png`);
    await form.locator('button.primary').click();
    await expect(prompt).toHaveCount(0);

    const catalog = (await (await request.get('/api/v1/catalog')).json()) as Array<
        CatalogItem & { sectionId: string; icon?: string }
    >;
    const created = catalog.find((item) => item.name === newName);
    expect([created?.sectionId, created?.icon]).toEqual([sectionId, icon]);
    const barcode = await barcodeOf(request, code);
    expect([barcode.catalogItemId, barcode.note]).toEqual([created?.id, note]);
});
