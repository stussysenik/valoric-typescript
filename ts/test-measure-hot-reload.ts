//! The MVP hot-reload measurement leg (VISION §11, FIGMA-VS-VALORIC.md's
//! falsifier): the counting law with stubbed seams, the exact gate line, the
//! budget envelope, and the offline integration pin over the real wasm core.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  HOT_RELOAD_WIDTHS,
  buildDocument,
  formatHotReload,
  measureHotReload,
  withinBudget,
  type HotReloadMeasurement,
} from './measure-hot-reload.ts';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from './canvas/binding.ts';

test('the document carries all three verbs on one log, and fold sees them', async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  buildDocument(log, hist, 40);
  const state = foldEvents(log.events());
  assert.ok(log.len() >= 40 * 3 + 9, 'boxes plus wire, motion, layout gestures are journaled');
  assert.equal(state['box/39']?.['w'], 120);
  assert.equal(state['wire:box/0.x->box/1.x']?.['active'], 1);
  assert.equal(state['motion:box/0.x']?.['curve'], 3);
  assert.equal(state['layout:box/0']?.['min_w'], 280);
  log.free();
  hist.free();
});

test('the gate line is exact and carries numbers, not adjectives', async () => {
  const m: HotReloadMeasurement = {
    events: 132,
    ops: 44,
    foldMs: 0.25,
    renderMs: 0.1,
    stages: [
      { width: 320, solveMs: 0.05 },
      { width: 768, solveMs: 0.05 },
      { width: 1440, solveMs: 0.05 },
    ],
    reemitMs: 0.2,
  };
  const line = formatHotReload(m);
  assert.match(line, /^MVP Hot Reload: 132 events \/ 44 ops, fold 0.3ms, render 0.1ms, solve 320px 0.1ms \/ 768px 0.1ms \/ 1440px 0.1ms, re-emit 0.2ms$/);
  assert.equal(HOT_RELOAD_WIDTHS.length, 3);
  assert.deepEqual(HOT_RELOAD_WIDTHS, [320, 768, 1440]);
});

test('the budget envelope holds for a fast document and trips on a slow stage', () => {
  const fast: HotReloadMeasurement = {
    events: 132, ops: 44, foldMs: 1, renderMs: 1,
    stages: [{ width: 320, solveMs: 1 }, { width: 768, solveMs: 1 }, { width: 1440, solveMs: 1 }],
    reemitMs: 1,
  };
  assert.ok(withinBudget(fast));

  const slowStage: HotReloadMeasurement = { ...fast, foldMs: 600 };
  assert.ok(!withinBudget(slowStage), 'a quadratic fold must trip the stage envelope');

  const slowTotal: HotReloadMeasurement = {
    ...fast,
    foldMs: 400, renderMs: 400, reemitMs: 400,
    stages: [{ width: 320, solveMs: 100 }, { width: 768, solveMs: 100 }, { width: 1440, solveMs: 100 }],
  };
  assert.ok(!withinBudget(slowTotal), 'a slow re-emit cycle must trip the total envelope');
});

test('the offline integration pin: real wasm, real document, three widths, budget green', async () => {
  const m = await measureHotReload();
  assert.ok(m.events >= 129, 'the measured document is not empty');
  assert.ok(m.ops > 0, 'coalescing sees operations');
  assert.equal(m.stages.length, 3);
  for (const stage of m.stages) {
    assert.ok(HOT_RELOAD_WIDTHS.includes(stage.width as (typeof HOT_RELOAD_WIDTHS)[number]));
  }
  assert.ok(withinBudget(m), 'the real measurement sits inside the MVP envelope');
  assert.ok(m.reemitMs >= 0);
});
