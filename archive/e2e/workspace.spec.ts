import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Outcome-based browser tests for the Valoric workspace shell.
//
// The contract: this is an immutable statechart projecting state -> DOM.
// Every field of `WorkspaceState` maps to a concrete assertable signal
// (aria-pressed, body class, display:flex/none, select value, playhead px).
// So we assert on STATE-LEVEL CHANGES and ANIMATION-LEVEL COMPLETION, never
// on elapsed time. Playwright auto-retrying assertions (toHaveAttribute,
// toHaveClass, toBeVisible) poll the DOM until the outcome holds or the
// timeout elapses — that is the outcome, not a timer we chose. For animation
// completion (the playhead actually moving) we use expect.poll on the
// rendered pixel value, not waitForTimeout.
//
// No fixed waits anywhere in this file. If you add one, you are testing the
// clock, not the product.

async function gotoShell(page: Page) {
  await page.goto('/');
  // The shell mounts into #workspace and projects state -> DOM. The rail's tabs
  // live in the static #rail; the real "mounted" signal is the state projection
  // itself — the Design page rendering with display:flex. Wait for that, not a
  // timeout. (Asserting on the projection, not the static skeleton.)
  await expect(page.locator('.page.design')).toHaveCSS('display', 'flex');
}

const RAIL = ['design', 'logic', 'motion'] as const;

test.describe('workspace shell — state-level projection', () => {
  test.beforeEach(async ({ page }) => {
    await gotoShell(page);
  });

  test('renders the three-page rail and starts on Design', async ({ page }) => {
    for (const id of RAIL) {
      const tab = page.locator(`.tab[data-page="${id}"]`);
      await expect(tab).toHaveAttribute('aria-label', id[0]!.toUpperCase() + id.slice(1));
    }
    await expect(page.locator('.page.design')).toHaveCSS('display', 'flex');
    await expect(page.locator('.page.logic')).toHaveCSS('display', 'none');
    await expect(page.locator('.page.motion')).toHaveCSS('display', 'none');
  });

  test('rail click switches the active page (display projection)', async ({ page }) => {
    await page.locator('.tab[data-page="logic"]').click();
    await expect(page.locator('.page.logic')).toHaveCSS('display', 'flex');
    await expect(page.locator('.page.design')).toHaveCSS('display', 'none');

    await page.locator('.tab[data-page="motion"]').click();
    await expect(page.locator('.page.motion')).toHaveCSS('display', 'flex');

    await page.locator('.tab[data-page="design"]').click();
    await expect(page.locator('.page.design')).toHaveCSS('display', 'flex');
  });

  test('panel toggles flip aria-pressed and the pane display', async ({ page }) => {
    // Design carries Layers (left) + Inspector (right). The resting state differs
    // by viewport (expanded on desktop, collapsed on mobile) — the contract is
    // the flip, so read the initial state and assert it inverts on each click.
    const layers = page.getByRole('button', { name: 'Layers' });
    const pane = page.locator('.page.design .pane.l').first();
    // Wait on the button we act on, not the pane: the pane starts COLLAPSED on
    // mobile (hidden) by design, so waiting for it to be visible would time out
    // on mobile viewports. The pane locator is only consumed by the auto-retrying
    // expect() assertions below, which handle their own waiting.
    await layers.waitFor();

    const startPressed = await layers.getAttribute('aria-pressed');
    const startExpanded = startPressed === 'true';

    await layers.click();
    await expect(layers).toHaveAttribute('aria-pressed', startExpanded ? 'false' : 'true');
    if (startExpanded) {
      await expect(pane).toHaveCSS('display', 'none');
    } else {
      await expect(pane).toBeVisible();
    }

    await layers.click();
    await expect(layers).toHaveAttribute('aria-pressed', startPressed);
    if (startExpanded) {
      await expect(pane).toBeVisible();
    } else {
      await expect(pane).toHaveCSS('display', 'none');
    }
  });

  test('device frame select swaps the frame class', async ({ page }) => {
    // `.page.design .frame` matches both the stage wrapper ("stage frame") and the
    // device frame ("frame desktop"); target the device frame, which carries the
    // swappable desktop/phone/tablet class.
    const frame = page.locator('.page.design .frame:not(.stage)');
    await expect(frame).toHaveClass(/desktop/);

    // Each page carries a "Device frame" select; scope to the live Design page.
    const deviceFrame = page.locator('.page.design').getByLabel('Device frame');
    await deviceFrame.selectOption('phone');
    await expect(frame).toHaveClass(/phone/);
    await expect(frame).not.toHaveClass(/desktop/);

    await deviceFrame.selectOption('tablet');
    await expect(frame).toHaveClass(/tablet/);
  });

  test('zoom select accepts preset values', async ({ page }) => {
    // Three pages each carry a "Zoom scale" select; scope to the live Design page.
    const zoom = page.locator('.page.design').getByLabel('Zoom scale');
    await expect(zoom).toHaveValue('fit');
    await zoom.selectOption('100');
    await expect(zoom).toHaveValue('100');
  });

  test('theme + monochrome toggles toggle body classes and aria-pressed', async ({ page }) => {
    // Monochrome defaults ON (body renders in monochrome-mode at rest). The
    // contract is the toggle flip, not the resting state — assert the change.
    const monochrome = page.getByRole('button', { name: 'Monochrome' });
    const monoStart = await monochrome.getAttribute('aria-pressed');
    const bodyStart = await page.locator('body').getAttribute('class');
    const monoWasOn = bodyStart?.includes('monochrome-mode') ?? false;

    await monochrome.click();
    await expect(monochrome).toHaveAttribute('aria-pressed', monoWasOn ? 'false' : 'true');
    if (monoWasOn) {
      await expect(page.locator('body')).not.toHaveClass(/monochrome-mode/);
    } else {
      await expect(page.locator('body')).toHaveClass(/monochrome-mode/);
    }

    const theme = page.getByRole('button', { name: 'Theme' });
    await expect(theme).toHaveAttribute('aria-pressed', 'false');
    await theme.click();
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('body')).toHaveClass(/light-mode/);
  });

  test('live readout reflects a non-zero event count after interaction', async ({ page }) => {
    await page.locator('.tab[data-page="logic"]').click();
    await expect
      .poll(async () => (await page.locator('.live').first().textContent())?.trim() ?? '')
      .not.toMatch(/^0 events/);
  });
});

test.describe('workspace shell — animation-level completion', () => {
  test('playback advances the playhead, then stops on toggle', async ({ page }) => {
    await gotoShell(page);
    await page.locator('.tab[data-page="motion"]').click();

    const play = page.getByRole('button', { name: 'Play' });
    const playhead = page.locator('.page.motion .tl-playhead').first();
    const clock = page.locator('.page.motion .tl-time').first();

    // At rest: playhead at 0, clock at 0 ms, not playing.
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await expect(playhead).toHaveCSS('left', '0px');
    await expect(clock).toHaveText('0 ms');

    // Play -> the rAF loop advances clock*0.2 px. Assert the outcome: the
    // playhead actually leaves 0px and the clock reads non-zero.
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => Number.parseFloat(await playhead.evaluate((el) => el.style.left)), {
        timeout: 5_000,
      })
      .toBeGreaterThan(0);
    await expect
      .poll(async () => Number.parseInt((await clock.textContent()) ?? '0', 10))
      .toBeGreaterThan(0);

    // Stop -> playback halts. stopPlayback is a PAUSE: the rAF loop is cancelled
    // and the clock/playhead freeze at their current non-zero value (a separate
    // Reset returns to 0). The animation-level completion is that the playhead
    // STOPS ADVANCING, not that it returns to 0. Assert it freezes: sample the
    // playhead position, let a frame elapse, confirm it is unchanged and still
    // non-zero. (Outcome-based: we assert the motion halted, not a timer.)
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    const frozenLeft = await playhead.evaluate((el) => el.style.left);
    const frozenClock = (await clock.textContent())?.trim() ?? '';
    expect(Number.parseFloat(frozenLeft)).toBeGreaterThan(0);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(playhead).toHaveCSS('left', frozenLeft);
    await expect(clock).toHaveText(frozenClock);
  });
});

test.describe('workspace shell — mobile viewport', () => {
  test('rail + page projection hold at iPhone width', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile-only contract');
    await gotoShell(page);
    await expect(page.locator('.page.design')).toHaveCSS('display', 'flex');
    await expect(page.locator('.tab')).toHaveCount(3);

    await page.locator('.tab[data-page="motion"]').click();
    await expect(page.locator('.page.motion')).toHaveCSS('display', 'flex');

    // No horizontal overflow: the shell fits the device width.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('workspace shell — accessibility', () => {
  test('has no automatically detectable WCAG A or AA violations', async ({ page }) => {
    await gotoShell(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
