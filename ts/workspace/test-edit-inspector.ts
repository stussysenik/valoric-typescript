//! ts/workspace/test-edit-inspector.ts — the inspector field writer (edit
//! wave lane 3, openspec/changes/edit/specs/edit-inspector). Red-first: a
//! value the inspector shows is a value the inspector can change — a focused
//! leaf field, typed, journaled as ONE set op through the same append path,
//! refused by name before any append. A structured (non-leaf) row refuses
//! `edit_inspector_not_editable`; a value outside the field's declared bounds
//! refuses `edit_inspector_out_of_bounds` — both zero bytes, the document
//! byte-identical.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents, coalesceEvents } from '../canvas/binding.ts';
import { settleLastOperation } from '../settle.ts';
import { journalOp } from '../journal.ts';
import { validateOpAgainstState } from '../index.ts';
import type { State } from '../index.ts';
import { commitField, FIELD_BOUNDS, INSPECTOR_REFUSALS, isStructuredNode } from './edit-inspector.ts';

/** A document with one box at root/0 {x:10, y:10, w:40, h:30}. */
function docWithBox(): { log: LogEngine; hist: HistoryEngine } {
  const log = new LogEngine();
  const hist = new HistoryEngine();
  log.append(0, 'human', 'mark_open', 'box-0', {});
  log.append(1, 'human', 'set', 'box-0', { x: 10, y: 10, w: 40, h: 30 });
  log.append(2, 'human', 'mark_close', 'box-0', {});
  settleLastOperation(log, hist);
  return { log, hist };
}

test('edit-inspector: a typed leaf value journals one set op; the fold shows it, undo restores', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = commitField(state, 'box-0', 'x', 42, FIELD_BOUNDS['x'] ?? null);
  assert.equal(result.kind, 'op', 'a leaf integer field is editable');
  if (result.kind !== 'op') return;
  assert.equal(result.op.fwd['box-0']?.['x'], 42, 'one set op on the selected path');
  assert.equal(validateOpAgainstState(state, result.op), null, 'the committed value passes the grammar gate');

  journalOp(log, 'human', result.op);
  settleLastOperation(log, hist);
  const folded = foldEvents(log.events());
  assert.equal(folded['box-0']?.['x'], 42, 'the fold shows the new value');
  assert.equal(coalesceEvents(log.events()).length, 2, 'one op, one undo');
  assert.equal(log.len() - eventsBefore, 3, 'one gesture: mark_open, set, mark_close');

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG walks one op back');
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.equal(afterUndo['box-0']?.['x'], 10, 'undo restores the old value');
  log.free();
  hist.free();
});

test('edit-inspector: a structured (non-leaf) row refuses edit_inspector_not_editable — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const eventsBefore = log.len();

  assert.equal(isStructuredNode(state, 'box-0'), false, 'a leaf box is not structured');
  const structured = commitField({ ...state, 'box-0/0': { x: 1 } }, 'box-0', 'x', 42, FIELD_BOUNDS['x'] ?? null);
  assert.equal(structured.kind, 'refusal', 'a node with children is a structured row');
  if (structured.kind !== 'refusal') return;
  assert.equal(structured.refusal.rule, INSPECTOR_REFUSALS.notEditable, 'edit_inspector_not_editable by name');
  assert.equal(log.len(), eventsBefore, 'a refused edit appends zero bytes');
  log.free();
  hist.free();
});

test('edit-inspector: a value outside the declared bounds refuses edit_inspector_out_of_bounds — byte-identical', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = commitField(state, 'box-0', 'x', 200, { min: 0, max: 100 });
  assert.equal(result.kind, 'refusal', '200 is outside the declared 0..=100 bound');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, INSPECTOR_REFUSALS.outOfBounds, 'edit_inspector_out_of_bounds by name');
  assert.equal(log.len(), eventsBefore, 'a refused edit appends zero bytes');
  assert.equal(foldEvents(log.events())['box-0']?.['x'], 10, 'the document is byte-identical');
  log.free();
  hist.free();
});

test('edit-inspector: a field with no declared row is not editable — not_editable by name', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = commitField(state, 'box-0', 'meta', 7, null);
  assert.equal(result.kind, 'refusal', 'an undeclared field is a structured row to the inspector');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, INSPECTOR_REFUSALS.notEditable, 'edit_inspector_not_editable by name');
  assert.equal(log.len(), eventsBefore, 'zero bytes');
  log.free();
  hist.free();
});

test('edit-inspector: the declared bounds are one table — x/y/w/h and the motion tokens', () => {
  for (const field of ['x', 'y', 'w', 'h', 'at', 'duration', 'curve', 'start', 'end']) {
    const bounds = FIELD_BOUNDS[field];
    assert.ok(bounds !== undefined, `${field} is declared`);
    assert.ok(bounds.min <= bounds.max, `${field}: min <= max`);
  }
  assert.equal(FIELD_BOUNDS['curve']?.max, 3, 'curve is the closed easing set');
});

test('edit-inspector: a no-change commit is not an op — fwd == inv would make undo re-apply (the duplicate_wire lesson)', async () => {
  await initWasm();
  const { log, hist } = docWithBox();
  const state: State = hist.state();

  const result = commitField(state, 'box-0', 'x', 10, FIELD_BOUNDS['x'] ?? null);
  assert.equal(result.kind, 'noop', 'typing the same value journals nothing');
  log.free();
  hist.free();
});
