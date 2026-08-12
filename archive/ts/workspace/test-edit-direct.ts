//! ts/workspace/test-edit-direct.ts — the canvas direct-manipulation writer
//! (edit wave lane 2, openspec/changes/edit/specs/edit-direct). Red-first: a
//! move-drag on a placed box journals one gesture through the same
//! append→coalesce→commit path the pointing verb uses; undo restores
//! byte-for-byte; a drag with no placed box refuses `edit_direct_unknown_path`
//! and a drag that would leave the frame refuses `edit_direct_out_of_frame` —
//! both zero bytes. The ≤100ms fold+re-emit number is PRINTED via the
//! falsifier harness's document shape, never asserted green without a number.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { initWasm, LogEngine, HistoryEngine, foldEvents, coalesceEvents } from '../canvas/binding.ts';
import { buildDocument } from '../measure-hot-reload.ts';
import { settleLastOperation } from '../settle.ts';
import { renderScene } from '../canvas/render.ts';
import { journalOp } from '../journal.ts';
import type { State } from '../index.ts';
import { DirectDrag, DIRECT_REFUSALS, directTarget } from './edit-direct.ts';

/** A box placed at (10, 10), the frame law at 1000×800. */
function docWithBox(): { log: LogEngine; hist: HistoryEngine } {
  const log = new LogEngine();
  const hist = new HistoryEngine();
  log.append(0, 'human', 'mark_open', 'box-0', {});
  log.append(1, 'human', 'set', 'box-0', { x: 10, y: 10, w: 40, h: 30 });
  log.append(2, 'human', 'mark_close', 'box-0', {});
  settleLastOperation(log, hist);
  return { log, hist };
}

const inFrame1000x800 = (x: number, y: number): boolean => x >= 0 && y >= 0 && x <= 1000 && y <= 800;

test('edit-direct: a move-drag journals one gesture and folds to the moved box', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const eventsBefore = log.len();
  const state: State = hist.state();
  const scene = renderScene(state);

  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (x, y) => ({ x, y }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  const target = directTarget(state, scene, 15, 15);
  assert.equal(target, 'box-0', 'the pointer is on the placed box');
  drag.down(target, 15, 15);
  drag.move(40, 25);
  drag.up();

  const folded = foldEvents(log.events());
  assert.deepEqual(folded['box-0'], { x: 40, y: 25, w: 40, h: 30 }, 'the fold holds the moved box');
  const ops = coalesceEvents(log.events());
  assert.equal(ops.length, 2, 'the doc op + the drag op');
  assert.equal(log.len() - eventsBefore, 4, 'one gesture: mark_open, set, set, mark_close');

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG walks one op back');
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.deepEqual(afterUndo['box-0'], { x: 10, y: 10, w: 40, h: 30 }, 'undo restores the pre-drag position');
  log.free();
  hist.free();
});

test('edit-direct: a resize-drag journals {w,h} as one undoable op', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const scene = renderScene(state);

  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (_x, _y) => ({ w: 80, h: 60 }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  const target = directTarget(state, scene, 15, 15);
  assert.equal(target, 'box-0');
  const eventsBefore = log.len();
  drag.down(target, 15, 15);
  drag.up();

  const folded = foldEvents(log.events());
  assert.deepEqual(folded['box-0'], { x: 10, y: 10, w: 80, h: 60 }, 'the resize folds');
  assert.equal(log.len() - eventsBefore, 3, 'one gesture: mark_open, set, mark_close');

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG walks one op back');
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.deepEqual(afterUndo['box-0'], { x: 10, y: 10, w: 40, h: 30 }, 'one undo restores the prior size');
  log.free();
  hist.free();
});

test('edit-direct: coordinates round at the boundary — the integer log law', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const scene = renderScene(state);

  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (x, y) => ({ x, y }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  drag.down(directTarget(state, scene, 15, 15), 15.4, 15.6);
  drag.move(39.6, 24.4);
  drag.up();

  const folded = foldEvents(log.events());
  assert.equal(folded['box-0']?.['x'], 40, 'rounds at the boundary');
  assert.equal(folded['box-0']?.['y'], 24, 'rounds at the boundary');
  log.free();
  hist.free();
});

test('edit-direct: a drag with no placed box refuses edit_direct_unknown_path — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const eventsBefore = log.len();
  const state: State = hist.state();
  const scene = renderScene(state);

  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (x, y) => ({ x, y }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  drag.down(directTarget(state, scene, 500, 500), 500, 500);
  drag.up();

  const refusal = drag.lastRefusal();
  assert.ok(refusal !== null, 'the refusal is named');
  assert.equal(refusal?.rule, DIRECT_REFUSALS.unknownPath, 'edit_direct_unknown_path by name');
  assert.equal(log.len(), eventsBefore, 'a refused drag appends zero bytes');
  assert.equal(foldEvents(log.events())['box-0']?.['x'], 10, 'the document is unchanged');
  log.free();
  hist.free();
});

test('edit-direct: a drag that would leave the frame refuses edit_direct_out_of_frame — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const eventsBefore = log.len();
  const state: State = hist.state();
  const scene = renderScene(state);

  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (x, y) => ({ x, y }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  drag.down(directTarget(state, scene, 15, 15), 15, 15);
  drag.move(2000, 2000);
  drag.up();

  const refusal = drag.lastRefusal();
  assert.equal(refusal?.rule, DIRECT_REFUSALS.outOfFrame, 'edit_direct_out_of_frame by name');
  const folded = foldEvents(log.events());
  assert.deepEqual(
    folded['box-0'],
    { x: 15, y: 15, w: 40, h: 30 },
    'the refused move wrote nothing — the box holds its last in-frame position',
  );
  assert.equal(log.len() - eventsBefore, 3, 'only the down gesture bytes + close; the refused move appends zero bytes');
  log.free();
  hist.free();
});

test('edit-direct: the fold + re-emit of a move-drag is ≤100ms — the number is printed, not assumed', async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  buildDocument(log, hist);

  const warm: State = foldEvents(log.events());
  renderScene(warm);

  const t0 = performance.now();
  const state: State = foldEvents(log.events());
  const foldMs = performance.now() - t0;
  const t1 = performance.now();
  const scene = renderScene(state);
  const renderMs = performance.now() - t1;


  const drag = new DirectDrag(
    (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    (x, y) => ({ x, y }),
    () => settleLastOperation(log, hist),
    inFrame1000x800,
  );
  const target = directTarget(state, scene, 20, 24);
  assert.ok(target !== null, 'the harness document has a box at the pointer');
  drag.down(target, 20, 24);
  drag.move(320, 120);
  drag.up();
  const t2 = performance.now();
  const stateAfter: State = foldEvents(log.events());
  const reemitMs = performance.now() - t2;

  const settled = JSON.stringify(state) !== JSON.stringify(stateAfter);
  assert.ok(settled, 'the move-drag landed in the folded state');
  const budget = foldMs + reemitMs;
  console.log(
    `edit-direct budget: fold ${foldMs.toFixed(1)}ms, render ${renderMs.toFixed(1)}ms, re-emit ${reemitMs.toFixed(1)}ms — total ${budget.toFixed(1)}ms ≤ 100ms`,
  );
  assert.ok(budget <= 100, `fold + re-emit ${budget.toFixed(1)}ms ≤ 100ms`);
  assert.ok(renderMs <= 100, `render ${renderMs.toFixed(1)}ms ≤ 100ms`);
  log.free();
  hist.free();
});
