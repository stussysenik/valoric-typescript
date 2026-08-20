import { test } from '@playwright/test';
test('diag', async ({ page }) => {
  page.on('pageerror', (e) => console.log('DIAG_PAGEERROR=' + e.message + '\n' + (e.stack ?? '')));
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
});
