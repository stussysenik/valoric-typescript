//! test-edit-layers.ts — edit wave lane 4 (edit-layers): the layers row
//! writer. The falsifiable claim (specs/edit-layers/spec.md): the layers
//! panel is a writer — a row reorders, adds, or deletes a node through the
//! same append → coalesce → commit path a gesture uses; reorder is a
//! remove+add pair (the T39 text precedent), delete is one remove, add is
//! one insert — each one undoable op. The re-parenting-or-refuse law is
//! stated in the module and tested both ways (this lane refuses childful
//! deletes by name).

import { test, before } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from '../canvas/binding.ts';
import { settleLastOperation } from '../settle.ts';
import { rowPaths, reorderRow, deleteRow, addRow, REFUSAL_HAS_CHILDREN, REFUSAL_OUT_OF_RANGE } from './edit-layers.ts';

function box(log: LogEngine, n: number, tag: number, x: number, y: number): void {
  log.append(0, 'human', 'mark_open', `box-${n}`, {});
  log.append(1, 'human', 'set', `box-${n}`, { tag, x, y, w: 40, h: 40 });
  log.append(2, 'human', 'mark_close', `box-${n}`, {});
}

function buildDoc(log: LogEngine, hist: HistoryEngine): void {
  box(log, 1, 1, 0, 0);
  settleLastOperation(log, hist);
  box(log, 2, 2, 60, 0);
  settleLastOperation(log, hist);
  box(log, 3, 3, 120, 0);
  settleLastOperation(log, hist);
}

function seam(log: LogEngine, hist: HistoryEngine): Parameters<typeof reorderRow>[1] {
  return {
    append: (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    settle: () => settleLastOperation(log, hist),
  };
}

function eventsOf(log: LogEngine): string {
  return log.events();
}

let log: LogEngine;
let hist: HistoryEngine;

before(async () => {
  await initWasm();
});

test('edit-layers: rows are the top-level boxes in path order', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  assert.deepEqual(rowPaths(hist.state()), ['box-1', 'box-2', 'box-3'], 'three rows, path order');
});

test('edit-layers: reorder is a remove+add pair — A below C folds to [B, C, A], one undo restores', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const refusal = reorderRow(hist.state(), seam(log, hist), 0, 2);
  assert.equal(refusal, null, 'the drag lands');
  assert.deepEqual(rowPaths(hist.state()), ['box-1', 'box-2', 'box-3'], 'the folded order matches the dragged order');
  assert.deepEqual(hist.state()['box-3'], { tag: 1, x: 0, y: 0, w: 40, h: 40 }, 'the moved row carries its own fields');
  assert.equal(hist.branch().length, 4, 'the reorder is one committed op');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'one undo restores [A, B, C] byte-for-byte');
});

test('edit-layers: a move-up reorder shifts the block the other way — C to the top folds to [C, A, B]', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const refusal = reorderRow(hist.state(), seam(log, hist), 2, 0);
  assert.equal(refusal, null, 'the drag lands');
  assert.deepEqual(rowPaths(hist.state()), ['box-1', 'box-2', 'box-3'], 'three rows hold');
  assert.deepEqual(hist.state()['box-1'], { tag: 3, x: 120, y: 0, w: 40, h: 40 }, 'C now sorts first');
  assert.deepEqual(hist.state()['box-3'], { tag: 2, x: 60, y: 0, w: 40, h: 40 }, 'B now sorts last');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'one undo restores [A, B, C] byte-for-byte');
});

test('edit-layers: delete is one remove — B gone folds to [A, C], one undo restores', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const refusal = deleteRow(hist.state(), seam(log, hist), 'box-2');
  assert.equal(refusal, null, 'the delete lands');
  assert.deepEqual(rowPaths(hist.state()), ['box-1', 'box-3'], 'B is removed, [A, C] holds');
  assert.equal(hist.branch().length, 4, 'the delete is one committed op');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'one undo restores [A, B, C] byte-for-byte');
});

test('edit-layers: a childful delete refuses by name, zero bytes — the re-parenting law is refused, never guessed', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  log.append(0, 'human', 'mark_open', 'box-2/a', {});
  log.append(1, 'human', 'set', 'box-2/a', { tag: 9, x: 0, y: 0, w: 10, h: 10 });
  log.append(2, 'human', 'mark_close', 'box-2/a', {});
  settleLastOperation(log, hist);
  const logBefore = eventsOf(log);

  const refusal = deleteRow(hist.state(), seam(log, hist), 'box-2');
  assert.equal(refusal, REFUSAL_HAS_CHILDREN, 'the refusal names edit_layers_has_children');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');
  assert.ok('box-2' in hist.state(), 'the childful row survives');
  assert.ok('box-2/a' in hist.state(), 'its child survives');
});

test('edit-layers: reorder/delete to an index outside the row count refuses by name, zero bytes', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const logBefore = eventsOf(log);

  const refusal = reorderRow(hist.state(), seam(log, hist), 0, 3);
  assert.equal(refusal, REFUSAL_OUT_OF_RANGE, 'the refusal names edit_layers_out_of_range');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');

  const refusal2 = reorderRow(hist.state(), seam(log, hist), 4, 1);
  assert.equal(refusal2, REFUSAL_OUT_OF_RANGE, 'a source beyond the rows refuses too');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');

  const refusal3 = deleteRow(hist.state(), seam(log, hist), 'box-9');
  assert.equal(refusal3, REFUSAL_OUT_OF_RANGE, 'an unknown row refuses');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');
});

test('edit-layers: add is one insert — the new row lands and undoes', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const path = addRow(hist.state(), seam(log, hist), { tag: 4, x: 200, y: 0, w: 40, h: 40 });
  assert.equal(path, 'box-4', 'the insert takes the next free path');
  assert.deepEqual(hist.state()['box-4'], { tag: 4, x: 200, y: 0, w: 40, h: 40 }, 'the new row carries its fields');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'one undo restores the prior rows byte-for-byte');
});

test('edit-layers: reload replays byte-identically — reorder, delete, and add are pure folds', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  reorderRow(hist.state(), seam(log, hist), 0, 2);
  deleteRow(hist.state(), seam(log, hist), 'box-2');
  addRow(hist.state(), seam(log, hist), { tag: 4, x: 200, y: 0, w: 40, h: 40 });

  const logStr = log.events();
  const replay = foldEvents(logStr);
  assert.deepEqual(replay, hist.state(), 'a fresh fold of the log equals the live state');
  const again = foldEvents(logStr);
  assert.equal(JSON.stringify(again), JSON.stringify(replay), 'replay is deterministic');
});
