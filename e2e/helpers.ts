import { APIRequestContext, Locator, Page, expect } from '@playwright/test';

export interface CatalogItem {
    id: number;
    name: string;
}

export interface ListEntry {
    id: string;
    catalogItemId: number;
    note: string;
    quantity: number;
    catalogItem: CatalogItem;
    state: 'to_buy' | 'recent';
}

export const TYPED_CODE = '8710400990024';

export const listOf = async (request: APIRequestContext): Promise<Array<ListEntry>> =>
    (await request.get('/api/v1/list')).json();
export const productOffTheList = async (request: APIRequestContext): Promise<CatalogItem> => {
    const catalog = (await (await request.get('/api/v1/catalog')).json()) as Array<CatalogItem>;
    const listed = new Set((await listOf(request)).map((entry) => entry.catalogItemId));
    const names = catalog.map((item) => item.name.toLowerCase());

    const product = catalog.find(
        (item) => !listed.has(item.id) && names.filter((name) => name.includes(item.name.toLowerCase())).length === 1
    );
    if (!product) {
        throw new Error(
            'Every product with a name of its own is on the list; the e2e database has no product left to add'
        );
    }

    return product;
};
export const tile = (page: Page, tone: 'buy' | 'recent', name: string): Locator =>
    page
        .locator(`app-item-tile:has(button.tile.${tone})`)
        .filter({ has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) });
export const nameInPrompt = async (page: Page, name: string): Promise<void> => {
    const prompt = page.locator('app-naming-prompt');
    await expect(prompt.locator('.sheet')).toBeVisible();
    await prompt.locator('app-item-autocomplete input').fill(name);
    await prompt.locator('app-item-autocomplete .option').first().click();
    await expect(prompt).toHaveCount(0);
};

const REPEAT_PAUSE_MILLISECONDS = 1000;

export const pastTheRepeatPause = async (request: APIRequestContext): Promise<void> => {
    await expect
        .poll(async () => {
            const [latest] = (await (await request.get('/api/v1/scans?limit=1')).json()) as Array<{
                createdAt: string;
            }>;

            return latest ? Date.now() - Date.parse(latest.createdAt) : REPEAT_PAUSE_MILLISECONDS * 2;
        })
        .toBeGreaterThan(REPEAT_PAUSE_MILLISECONDS + 100);
};
