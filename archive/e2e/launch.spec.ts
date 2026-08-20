import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('launch value path', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./index.html');
    await expect(page.getByRole('heading', { name: /Hudson Signal/ })).toBeVisible();
  });

  test('runs prompt -> edit -> publish -> reopen in the real browser', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile-chromium', 'the mobile projection hides the inspector; its visible journey is tested below');
    const prompt = page.getByRole('textbox', { name: /CHAT.*GENERATE/ });
    await prompt.fill('a counter with one button that adds one');
    await expect(page.getByRole('button', { name: 'Propose' })).toBeEnabled();
    await page.getByRole('button', { name: 'Propose' }).click();

    await expect(page.getByText(/VALID/)).toBeVisible();
    await expect(page.getByText(/REOPEN MATCHED HEAD/)).toBeVisible();
    await expect(page.getByText(/DELIVERY/)).toBeVisible();
    await expect(page.locator('[data-path]').first()).toBeVisible();
  });

  test('keeps the core prompt and document projection usable on mobile', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile-only contract');
    const prompt = page.getByRole('textbox', { name: /CHAT.*GENERATE/ });
    await expect(prompt).toBeVisible();
    await prompt.fill('a counter with one button that adds one');
    await expect(page.getByRole('button', { name: 'Propose' })).toBeEnabled();
    await page.getByRole('button', { name: 'Propose' }).click();
    await expect(page.locator('[data-path]').first()).toBeVisible();
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', await page.evaluate(() => document.documentElement.clientWidth));
  });

  test('has no automatically detectable WCAG A or AA violations', async ({ page }) => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
