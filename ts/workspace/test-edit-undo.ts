//! test-edit-undo.ts — edit wave lane 8 (edit-undo): undo/redo as registry
//! commands. The falsifiable claim (specs/edit-undo/spec.md): `edit.undo`
//! and `edit.redo` resolve in the command registry for every page and route
//! to the SAME history seam the dock's buttons use — one implementation,
//! two surfaces — and a chord with no DAG to walk refuses by name
//! (`edit_undo_empty`): a silent log line, zero bytes.

import { test, before } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from '../canvas/binding.ts';
import { settleLastOperation } from '../settle.ts';
import { registryForPage, resolveCommand } from './commands.ts';
import { editUndo, editRedo, REFUSAL_EMPTY, type UndoSeam } from './edit-undo.ts';
import type { HistoryApi } from './history.ts';

function box(log: LogEngine, path: string, x: number, y: number): void {
  log.append(0, 'human', 'mark_open', path, {});
  log.append(1, 'human', 'set', path, { x, y, w: 40, h: 40 });
  log.append(2, 'human', 'mark_close', path, {});
}

/** One committed op, then the command under test walks the same DAG the
 *  dock's api wraps — the seam spells `history.ts`'s api. */
function seamFor(hist: HistoryEngine): UndoSeam {
  const api: HistoryApi = {
    undo: () => void hist.undo(),
    redo: () => void hist.redo(),
    inspect: () => {},
  };
  return {
    ...api,
    canUndo: () => hist.canUndo(),
    canRedo: () => hist.canRedo(),
  };
}

let log: LogEngine;
let hist: HistoryEngine;

before(async () => {
  await initWasm();
});

test('edit-undo: edit.undo and edit.redo resolve on every page', () => {
  for (const page of ['design', 'logic', 'motion'] as const) {
    const undo = resolveCommand(page, 'edit.undo');
    assert.ok(undo !== null, `${page} resolves edit.undo`);
    assert.equal(undo?.id, 'edit.undo', `${page}: edit.undo by id`);
    const redo = resolveCommand(page, 'edit.redo');
    assert.ok(redo !== null, `${page} resolves edit.redo`);
    assert.equal(redo?.id, 'edit.redo', `${page}: edit.redo by id`);
    const ids = new Set(registryForPage(page).map((r) => r.id));
    assert.ok(ids.has('edit.undo'), `${page} registry carries edit.undo`);
    assert.ok(ids.has('edit.redo'), `${page} registry carries edit.redo`);
  }
});

test('edit-undo: ⌘Z reverts one op through the history seam, ⇧⌘Z re-applies it', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  box(log, 'box-1', 0, 0);
  settleLastOperation(log, hist);
  box(log, 'box-2', 60, 0);
  settleLastOperation(log, hist);
  const afterTwo = JSON.stringify(hist.state());

  editUndo(seamFor(hist));
  assert.equal('box-2' in hist.state(), false, '⌘Z reverts the second op through the seam');
  editRedo(seamFor(hist));
  assert.equal(JSON.stringify(hist.state()), afterTwo, '⇧⌘Z re-applies it — same head, byte-for-byte');
});

test('edit-undo: no history refuses by name — a silent log line, zero bytes, document unchanged', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  const docBefore = JSON.stringify(hist.state());
  const logBefore = log.events();

  let warned = '';
  const originalWarn = console.warn;
  console.warn = (msg: unknown) => {
    warned = String(msg);
  };
  try {
    const result = editUndo(seamFor(hist));
    assert.equal(result, REFUSAL_EMPTY, 'the refusal names edit_undo_empty');
    assert.equal(warned, REFUSAL_EMPTY, 'the refusal is a silent log line');
    assert.equal(JSON.stringify(hist.state()), docBefore, 'the document is unchanged');
    assert.equal(log.events(), logBefore, 'zero bytes appended');

    const result2 = editRedo(seamFor(hist));
    assert.equal(result2, REFUSAL_EMPTY, 'redo with no DAG refuses the same name');
    assert.equal(log.events(), logBefore, 'zero bytes appended');
  } finally {
    console.warn = originalWarn;
  }
});

test('edit-undo: dock buttons and commands move the same head — one implementation, two surfaces', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  box(log, 'box-1', 0, 0);
  settleLastOperation(log, hist);
  box(log, 'box-2', 60, 0);
  settleLastOperation(log, hist);
  const afterTwo = JSON.stringify(hist.state());
  const seam = seamFor(hist);

  seam.undo();
  const afterDockUndo = JSON.stringify(hist.state());
  assert.notEqual(afterDockUndo, afterTwo, 'the dock button moved the head');

  editRedo(seam);
  assert.equal(JSON.stringify(hist.state()), afterTwo, 'the command walked the same DAG back to the same head, byte-for-byte');
  assert.ok(hist.canUndo(), 'the shared walk keeps the DAG armed');

  seam.redo();
  assert.equal(JSON.stringify(hist.state()), afterTwo, 'both surfaces move one head — redo at the tip is a no-op');
});

test('edit-undo: reload replays byte-identically — the commands never touch the log', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  box(log, 'box-1', 0, 0);
  settleLastOperation(log, hist);
  box(log, 'box-2', 60, 0);
  settleLastOperation(log, hist);
  editUndo(seamFor(hist));

  const logStr = log.events();
  const replay = foldEvents(logStr);
  assert.ok('box-1' in replay && 'box-2' in replay, 'the full log folds both ops — undo is a DAG walk, never an edit');
  const again = foldEvents(logStr);
  assert.equal(JSON.stringify(again), JSON.stringify(replay), 'replay is deterministic');
});
