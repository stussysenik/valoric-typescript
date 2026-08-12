//! ts/workspace/test-edit-graph.ts — the Logic graph editor (edit wave lane 5,
//! openspec/changes/edit/specs/edit-graph). Red-first: a palette drop adds a
//! node as ONE insert op naming its path and rounded position; a wire drawn
//! pin-to-pin journals one `wire:` op through the single `parseEndpoint`
//! parser (ts/workspace/graph.ts). A pin that does not parse refuses
//! `edit_graph_malformed_endpoint`, a self-wire refuses
//! `edit_graph_self_wire`, a wire to a non-wire-capable node refuses
//! `edit_graph_no_wire_slot` — all zero bytes, the document byte-identical.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from '../canvas/binding.ts';
import { settleLastOperation } from '../settle.ts';
import { journalOp } from '../journal.ts';
import { validateOpAgainstState } from '../index.ts';
import type { State } from '../index.ts';
import { addNodeOp, GRAPH_REFUSALS, wireOp } from './edit-graph.ts';
import { graphNodes } from './graph.ts';

/** A graph with two nodes: root/0 and root/1 (box-N paths, shell spelling). */
function docWithNodes(): { log: LogEngine; hist: HistoryEngine } {
  const log = new LogEngine();
  const hist = new HistoryEngine();
  const node = (path: string, x: number, y: number) => {
    log.append(0, 'human', 'mark_open', path, {});
    log.append(1, 'human', 'set', path, { x, y, w: 120, h: 80, value: 0 });
    log.append(2, 'human', 'mark_close', path, {});
    settleLastOperation(log, hist);
  };
  node('box-0', 40, 40);
  node('box-1', 200, 40);
  return { log, hist };
}

test('edit-graph: a palette drop adds one insert op; the fold holds the node; undo removes it', async () => {
  await initWasm();
  const { log, hist } = docWithNodes();
  const state: State = hist.state();

  const op = addNodeOp(state, 120.4, 80.6);
  assert.ok(op.fwd['box-2'] !== undefined, 'the insert names the node path');
  assert.deepEqual(op.fwd['box-2'], { x: 120, y: 81, w: 120, h: 80 }, 'position integers, rounded at the boundary');
  assert.equal(validateOpAgainstState(state, op), null, 'the insert passes the grammar gate');

  journalOp(log, 'human', op);
  settleLastOperation(log, hist);
  const folded = foldEvents(log.events());
  assert.deepEqual(folded['box-2'], { x: 120, y: 81, w: 120, h: 80 }, 'the folded state holds the new node');
  assert.equal(graphNodes(folded).length, 3, 'the graph projection draws three nodes');

  const undone = hist.undo();
  assert.ok(undone !== null, 'one op, one undo');
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.equal(afterUndo['box-2'], undefined, 'undo removes the node');
  assert.equal(graphNodes(afterUndo).length, 2, 'the graph is back to two nodes');
  log.free();
  hist.free();
});

test('edit-graph: a valid wire folds with both endpoints; undo removes the wire', async () => {
  await initWasm();
  const { log, hist } = docWithNodes();
  const state: State = hist.state();

  const result = wireOp(state, 'box-0.value', 'box-1.value');
  assert.equal(result.kind, 'op', 'pin-to-pin is legal');
  if (result.kind !== 'op') return;
  assert.ok(result.op.fwd['wire:box-0.value->box-1.value'] !== undefined, 'the wire: op names both endpoints');
  assert.equal(validateOpAgainstState(state, result.op), null, 'the wire passes the grammar gate');

  journalOp(log, 'human', result.op);
  settleLastOperation(log, hist);
  const folded = foldEvents(log.events());
  assert.equal(folded['wire:box-0.value->box-1.value']?.['active'], 1, 'the fold holds the wire');

  const undone = hist.undo();
  assert.ok(undone !== null);
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.equal(afterUndo['wire:box-0.value->box-1.value'], undefined, 'undo removes the wire');
  log.free();
  hist.free();
});

test('edit-graph: a pin that does not parse refuses edit_graph_malformed_endpoint — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithNodes();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = wireOp(state, 'box-0.value', 'nowhere');
  assert.equal(result.kind, 'refusal', 'an unparsable endpoint refuses');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, GRAPH_REFUSALS.malformedEndpoint, 'edit_graph_malformed_endpoint by name');
  assert.equal(log.len(), eventsBefore, 'a refused wire appends zero bytes');
  assert.equal(foldEvents(log.events())['wire:box-0.value->nowhere'], undefined, 'no wire materialized');
  log.free();
  hist.free();
});

test('edit-graph: a self-wire refuses edit_graph_self_wire', async () => {
  await initWasm();
  const { log, hist } = docWithNodes();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = wireOp(state, 'box-0.value', 'box-0.value');
  assert.equal(result.kind, 'refusal', 'a wire to itself refuses');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, GRAPH_REFUSALS.selfWire, 'edit_graph_self_wire by name');
  assert.equal(log.len(), eventsBefore, 'zero bytes');
  log.free();
  hist.free();
});

test('edit-graph: a wire to a non-wire-capable node refuses edit_graph_no_wire_slot', async () => {
  await initWasm();
  const { log, hist } = docWithNodes();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const missing = wireOp(state, 'box-0.value', 'box-1.ghost');
  assert.equal(missing.kind, 'refusal', 'a field the node does not carry refuses');
  if (missing.kind !== 'refusal') return;
  assert.equal(missing.refusal.rule, GRAPH_REFUSALS.noWireSlot, 'edit_graph_no_wire_slot by name');

  const onExpr = wireOp(state, 'box-0.value', 'expr/clock.value');
  assert.equal(onExpr.kind, 'refusal', 'an expression node is not wire-capable');
  if (onExpr.kind !== 'refusal') return;
  assert.equal(onExpr.refusal.rule, GRAPH_REFUSALS.noWireSlot, 'edit_graph_no_wire_slot by name');
  assert.equal(log.len(), eventsBefore, 'refused wires append zero bytes');
  log.free();
  hist.free();
});
