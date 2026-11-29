import { expect, test } from '@playwright/test';

import { VERTICAL_CAMERA_CODE } from './playwright.config';

test('read a barcode that stands upright in the camera picture', async ({ page }) => {
    await page.goto('/#/scan');
    await expect(page.locator('.camera .last')).toContainText(VERTICAL_CAMERA_CODE, { timeout: 20_000 });
});
