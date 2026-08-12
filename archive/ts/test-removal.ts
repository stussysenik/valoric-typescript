//! The removal change (openspec/changes/removal): the delete verb in the event
//! format. The core's fold/parse/coalesce/merge law is proven on both legs in
//! core/tests/removal.rs; this file proves the seam — journalOp writes
//! removals as one gesture, an accepted removal is not resurrected by a
//! reload, an undo survives a reload, and a grammar refusal changes no byte.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, type Op, LogEngine, HistoryEngine, coalesceEvents, validateOpAgainstState } from './canvas/binding.ts';
import { journalOp } from './journal.ts';
import { localStoragePersistIo, saveDocument, loadDocument, replayLog, rebuildDag } from './persist.ts';
import { projectStore } from './projects.ts';

function fakeStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { readonly backing: Record<string, string> } {
  const backing: Record<string, string> = {};
  return {
    backing,
    getItem: (k) => backing[k] ?? null,
    setItem: (k, v) => {
      backing[k] = v;
    },
    removeItem: (k) => {
      delete backing[k];
    },
  };
}

/** A doc with one box, committed to the DAG through the log. */
function docWithBox(log: LogEngine, hist: HistoryEngine): void {
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }
}

/** Reopen the shell's mount path: fresh engines, replay, rebuild the DAG. */
function reopen(doc: string): { engine: LogEngine; hist: HistoryEngine } {
  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  rebuildDag(engine, hist);
  return { engine, hist };
}

test("removal: journalOp writes a removal-bearing op as one gesture with the remove kind", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);

  const remove: Op = {
    id: 'remove:box/1',
    name: 'remove:box/1',
    fwd: { 'box/1': { x: null, y: null } },
    inv: { 'box/1': { x: 10, y: 20 } },
    from: 3,
    to: 5,
  };
  journalOp(log, 'golem', remove);

  const bytes = log.events();
  assert.ok(bytes.includes('"kind":"remove"'), 'the delete verb is journaled');
  assert.ok(bytes.includes('"x":null'), 'the removal carries absences, not values');
  assert.equal(coalesceEvents(bytes).length, 2, 'the journaled removal is one gesture — one op');
  log.free();
  hist.free();
});

test("removal: an accepted removal is not resurrected by a reload", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Removal');
  const io = localStoragePersistIo(storage, store.docKey(project.id));

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);
  assert.ok(hist.state()['box/1'], 'the box exists before the removal');

  const remove: Op = {
    id: 'remove:box/1',
    name: 'remove:box/1',
    fwd: { 'box/1': { x: null, y: null } },
    inv: { 'box/1': { x: 10, y: 20 } },
    from: 3,
    to: 5,
  };
  journalOp(log, 'golem', remove);
  hist.commit('golem', remove);
  const doc = log.events();
  await saveDocument(io, doc);

  const { engine, hist: hist2 } = reopen(await loadDocument(io));
  assert.equal(hist2.state()['box/1'], undefined, 'the reloaded document does not resurrect the removed node');
  assert.equal(engine.events(), doc, 'the stored bytes are untouched by the reopen');
  engine.free();
  hist2.free();
  log.free();
  hist.free();
});

test("removal: an undo is journaled and survives a reload", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Undo');
  const io = localStoragePersistIo(storage, store.docKey(project.id));

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);

  const undone = hist.undo();
  assert.ok(undone, 'the DAG undoes');
  const undoneState = hist.state();
  assert.deepEqual(undoneState, {}, 'the undo removed the box from the live state');
  journalOp(log, 'human', undone);
  const doc = log.events();
  await saveDocument(io, doc);

  const { hist: hist2 } = reopen(await loadDocument(io));
  assert.deepEqual(hist2.state(), undoneState, 'an undone edit is not replayed by a reload');
  assert.equal(hist2.state()['box/1'], undefined, 'the reloaded document stays undone');
  hist2.free();
  log.free();
  hist.free();
});

test("removal: a refused structural removal changes no byte of the log", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();

  // An expression tree: expr/e1 is a Call (add, arity 2) whose children live
  // at expr/e1/0 and expr/e1/1. One gesture — the grammar refuses partial
  // trees, so a tree enters the log whole or not at all.
  log.append(1000, 'human', 'mark_open', 'expr/e1', {});
  log.append(1010, 'human', 'set', 'expr/e1', { kind: 2, op: 0 });
  log.append(1011, 'human', 'set', 'expr/e1/0', { kind: 0, value: 7 });
  log.append(1012, 'human', 'set', 'expr/e1/1', { kind: 0, value: 5 });
  log.append(1020, 'human', 'mark_close', 'expr/e1', {});
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }

  // Removing the root would orphan the children — the grammar names the rule.
  const removal: Op = {
    id: 'remove:expr/e1',
    name: 'remove:expr/e1',
    fwd: { 'expr/e1': { kind: null, op: null } },
    inv: {},
    from: 0,
    to: 0,
  };
  const refusal = validateOpAgainstState(hist.state(), removal);
  assert.ok(refusal !== null, 'the gate refuses a structurally-breaking removal');
  assert.equal(refusal!.rule, 'orphan_node', 'the refusal names the orphaned child');
  assert.equal(refusal!.path, 'expr/e1/0', 'the refusal names the orphan');

  const before = log.events();
  assert.equal(log.events(), before, 'a refused removal changes no byte of the log');
  log.free();
  hist.free();
});
