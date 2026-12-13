import { expect, test } from '@playwright/test';

const BONUS_CARD = '2620000000008';

test('add a membership card, show it in the colour of its shop, rename it and delete it', async ({ page }) => {
    await page.goto('/#/system');
    await page.locator('a.row.link[href$="/cards"]').click();
    await expect(page.locator('app-cards-page .empty')).toBeVisible();

    await page.locator('app-cards-page .btn.primary').click();
    const sheet = page.locator('app-card-sheet');
    const save = sheet.locator('app-sheet-actions .btn.primary');
    await expect(save).toBeDisabled();

    await sheet.locator('#card-code').fill('2620 0000 00001');
    await expect(save).toBeDisabled();
    await sheet.locator('#card-code').fill('2620 0000 00008');
    await expect(sheet.locator('app-card-code svg')).toBeVisible();
    await save.click();

    const card = page.locator('app-card-page');
    await expect(card.locator('.number')).toHaveText(BONUS_CARD);
    await expect(card.locator('app-card-code svg')).toBeVisible();
    await expect(card.locator('img.logo')).toHaveAttribute('alt', 'Albert Heijn');
    await expect(card).toHaveCSS('background-color', 'rgb(0, 173, 230)');

    await card.locator('button.btn:not(.favourite)').click();
    await sheet.locator('#card-name').fill('thuis');
    await sheet.locator('#card-details').fill('Geldig tot **2027**');
    await sheet.locator('app-sheet-actions .btn.primary').click();
    await expect(sheet).toHaveCount(0);
    await expect(card.locator('.title')).toHaveText('thuis');
    await expect(card.locator('app-markdown')).toHaveCount(0);
    await card.locator('.details .disclosure').click();
    await expect(card.locator('app-markdown strong')).toHaveText('2027');

    const star = card.locator('button.favourite');
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');

    await card.locator('a.btn').click();
    await expect(page.locator('app-cards-page .cards.favourites .shop-card .name')).toHaveText([
        'Albert Heijn · thuis'
    ]);
    await expect(page.locator('app-cards-page .cards.favourites .star')).toBeVisible();

    await page.goto('/#/list');
    await page.locator('app-list-page a.btn[href$="/cards"]').click();
    await page.locator('app-cards-page .shop-card').click();
    await card.locator('button.btn:not(.favourite)').click();
    await sheet.locator('.btn.danger').click();
    await sheet.locator('app-confirm .btn.danger').click();

    await expect(page.locator('app-cards-page .empty')).toBeVisible();
});
