import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { APIRequestContext, Page, expect, test } from '@playwright/test';

import { withCheckDigit } from './barcode-video.mjs';
import { productOffTheList } from './helpers';

const BASELINE_FILE = join(__dirname, 'a11y-baseline.json');
const RECORDING = process.env['A11Y_BASELINE'] === 'write';
const UNNAMED_CODE = withCheckDigit('871040099777');
const SCHEMES = ['light', 'dark'] as const;
const STILL = '*, ::before, ::after { transition: none !important; animation: none !important; }';

test.describe.configure({ mode: 'serial' });
test.use({ bypassCSP: true });

const violations = async (page: Page, where: string, rules?: Array<string>): Promise<Array<string>> => {
    const axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']);
    const { violations: found } = await (rules ? axe.withRules(rules) : axe).analyze();

    return found.map((violation) => `${where} ${violation.id}`);
};

const compareWithBaseline = (scope: string, found: Array<string>): void => {
    const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf-8')) as Array<string>;
    const known = baseline.filter((entry) => entry.startsWith(scope));
    const seen = Array.from(new Set(found)).sort();

    if (RECORDING) {
        writeFileSync(
            BASELINE_FILE,
            `${JSON.stringify([...baseline.filter((entry) => !entry.startsWith(scope)), ...seen].sort(), null, 4)}\n`
        );
        return;
    }

    expect(
        seen.filter((entry) => !known.includes(entry)),
        'new violations'
    ).toEqual([]);
    expect(
        known.filter((entry) => !seen.includes(entry)),
        'fixed violations still in a11y-baseline.json'
    ).toEqual([]);
};

const aRecipe = async (request: APIRequestContext): Promise<number> => {
    const product = await productOffTheList(request);
    const response = await request.post('/api/v1/recipes', {
        data: {
            name: 'Toegankelijke soep',
            description: 'Alles in **een** pan.',
            category: 'dinner',
            sourceUrl: '',
            ingredients: [{ catalogItemId: product.id, quantity: 2, note: '' }]
        }
    });

    return ((await response.json()) as { id: number }).id;
};

const shown = async (page: Page, path: string): Promise<void> => {
    await page.goto(`/#${path}`);
    await expect(page.locator('app-shell nav')).toBeVisible();
    await expect(page.getByText('Laden…')).toHaveCount(0);
    await page.addStyleTag({ content: STILL });
};

test('the main pages and the naming sheet break no accessibility rule beyond the known ones', async ({
    page,
    request
}) => {
    const recipeId = await aRecipe(request);
    await request.post('/api/v1/scans', { data: { code: UNNAMED_CODE } });
    const found: Array<string> = [];
    const pages: Array<[string, string]> = [
        ['list', '/list'],
        ['scan', '/scan'],
        ['inbox', '/inbox'],
        ['recipes', '/recipes'],
        ['recipe', `/recipes/${recipeId}`],
        ['system', '/system'],
        ['sounds', '/sounds'],
        ['remarks', '/remarks']
    ];

    for (const [name, path] of pages) {
        await shown(page, path);
        found.push(...(await violations(page, `page:${name}`)));
    }

    await shown(page, '/inbox');
    await page.locator('button.card', { hasText: UNNAMED_CODE }).click();
    await expect(page.locator('app-naming-prompt .sheet')).toBeVisible();
    found.push(...(await violations(page, 'page:naming-sheet')));

    compareWithBaseline('page:', found);
});

test('every theme has readable text on the list, light and dark', async ({ page }) => {
    test.setTimeout(240_000);
    await shown(page, '/system');
    const skins = await page
        .locator('app-skin-select option')
        .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
    const found: Array<string> = [];
    await shown(page, '/list');

    for (const skin of skins) {
        for (const scheme of SCHEMES) {
            await page.emulateMedia({ colorScheme: scheme });
            await page.evaluate((name) => {
                if (name === 'default') {
                    delete document.documentElement.dataset['skin'];
                } else {
                    document.documentElement.dataset['skin'] = name;
                }
            }, skin);
            found.push(...(await violations(page, `skin:${skin}:${scheme}`, ['color-contrast'])));
        }
    }

    expect(skins.length).toBeGreaterThan(30);
    compareWithBaseline('skin:', found);
});
