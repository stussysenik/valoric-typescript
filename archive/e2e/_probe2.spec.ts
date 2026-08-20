import { expect, test, type Page } from '@playwright/test';
test('PROBE2 module error', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto('/');
  await page.waitForTimeout(2000);
  // print the vite error overlay if present
  const overlay = await page.locator('#vite-error-overlay, [data-vite-error]').textContent().catch(() => '(no overlay)');
  console.log('OVERLAY>', overlay);
  console.log('LOGS>\n' + logs.join('\n'));
});
