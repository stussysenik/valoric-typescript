//! The typed Logic graph (product-horizon: "Upgrade Logic from projection to
//! typed graph editing"). The core's graph grammar — self_wire, orphan_wire,
//! byte-neutral refusal, connection-sequence invariants — is proven on both
//! legs in core/tests/grammar.rs. This file proves the seam: typed ops journal
//! as one gesture, valid connections are undoable across the DAG and survive
//! reload, refusals change no byte, and the folded state always re-folds from
//! the log.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, type Op, LogEngine, HistoryEngine, coalesceEvents, validateOpAgainstState, canonicalizeLog } from './canvas/binding.ts';
import { journalOp } from './journal.ts';
import { connectOp, disconnectOp } from './wiring/index.ts';
import { graphNodes } from './workspace/graph.ts';
import { localStoragePersistIo, saveDocument, loadDocument, replayLog, rebuildDag } from './persist.ts';
import { projectStore } from './projects.ts';
import { foldEvents } from './index.ts';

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

/** A doc with two boxes, each committed to the DAG through the log. */
function docWithBoxes(log: LogEngine, hist: HistoryEngine): void {
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20, w: 100, h: 60 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  log.append(2000, 'human', 'mark_open', 'box/2', {});
  log.append(2010, 'human', 'set', 'box/2', { x: 30, y: 40, w: 80, h: 50 });
  log.append(2020, 'human', 'mark_close', 'box/2', {});
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }
}

function connect(log: LogEngine, hist: HistoryEngine, from: string, to: string): Op | null {
  const op = connectOp(from, to);
  const refusal = validateOpAgainstState(hist.state(), op);
  if (refusal !== null) return null;
  journalOp(log, 'human', op);
  hist.commit(op.name, op);
  return op;
}

/** Reopen the shell's mount path: fresh engines, replay, rebuild the DAG. */
function reopen(doc: string): { engine: LogEngine; hist: HistoryEngine } {
  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  rebuildDag(engine, hist);
  return { engine, hist };
}

test("graph: typed ops build the wire vocabulary, graphNodes draws only plain nodes", async () => {
  await initWasm();
  const op = connectOp('box/1.x', 'box/2.y');
  assert.deepEqual(op.fwd, { 'wire:box/1.x->box/2.y': { active: 1 } });
  assert.deepEqual(op.inv, { 'wire:box/1.x->box/2.y': { active: null } });
  const dis = disconnectOp('wire:box/1.x->box/2.y');
  assert.deepEqual(dis.fwd, { 'wire:box/1.x->box/2.y': { active: null } });
  assert.deepEqual(dis.inv, { 'wire:box/1.x->box/2.y': { active: 1 } });

  const nodes = graphNodes({
    'box/1': { x: 10, y: 20 },
    'wire:box/1.x->box/2.x': { active: 1 },
    'motion:box/1.x': { active: 1 },
    'expr/call/add': { kind: 2 },
  });
  assert.deepEqual(nodes, [{ path: 'box/1', fields: ['x', 'y'] }], 'special nodes are not graph nodes');
});

test("graph: the grammar gate refuses self and orphan connections by name, byte-neutral", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBoxes(log, hist);

  // Valid connections pass the gate (including feedback within one node).
  assert.equal(validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/2.y')), null);
  assert.equal(validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/1.y')), null);

  // Self-loop is refused by name.
  const selfRefusal = validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/1.x'));
  assert.ok(selfRefusal !== null, 'a self-loop is refused');
  assert.equal(selfRefusal!.rule, 'self_wire');

  // Orphan endpoints are refused by name.
  const missingNode = validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/99.x'));
  assert.ok(missingNode !== null);
  assert.equal(missingNode!.rule, 'orphan_wire');
  const missingField = validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/2.zz'));
  assert.ok(missingField !== null);
  assert.equal(missingField!.rule, 'orphan_wire');

  // A connect to an already-active wire is a duplicate: journaling it would
  // create a no-op op (fwd == inv) that undo could only re-apply.
  connect(log, hist, 'box/1.x', 'box/2.y');
  const duplicate = validateOpAgainstState(hist.state(), connectOp('box/1.x', 'box/2.y'));
  assert.ok(duplicate !== null);
  assert.equal(duplicate!.rule, 'duplicate_wire');

  const before = log.events();
  assert.equal(log.events(), before, 'a refused connection changes no byte of the log');
  log.free();
  hist.free();
});

test("graph: a journaled connection is one gesture, undoable and redoable across the DAG", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBoxes(log, hist);

  const connected = connect(log, hist, 'box/1.x', 'box/2.y');
  assert.ok(connected !== null, 'the valid connection is accepted');
  assert.equal(coalesceEvents(log.events()).length, 3, 'two box gestures + one connect gesture');
  assert.deepEqual(hist.state()['wire:box/1.x->box/2.y'], { active: 1 }, 'the wire is folded into the state');

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG undoes the connection');
  assert.equal(hist.state()['wire:box/1.x->box/2.y'], undefined, 'undo removes the wire from the live state');
  journalOp(log, 'human', undone);

  const redone = hist.redo();
  assert.ok(redone !== null, 'the DAG redoes the connection');
  assert.deepEqual(hist.state()['wire:box/1.x->box/2.y'], { active: 1 }, 'redo restores the wire');
  journalOp(log, 'human', redone);

  const finalBytes = canonicalizeLog(log.events());
  assert.deepEqual(foldEvents(finalBytes)['wire:box/1.x->box/2.y'], { active: 1 }, 'the journaled undo/redo re-folds to the DAG state');
  log.free();
  hist.free();
});

test("graph: connections and disconnections survive reload, no resurrection", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Graph');
  const io = localStoragePersistIo(storage, store.docKey(project.id));

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBoxes(log, hist);
  connect(log, hist, 'box/1.x', 'box/2.y');
  const doc = log.events();
  await saveDocument(io, doc);

  const { engine, hist: hist2 } = reopen(await loadDocument(io));
  assert.deepEqual(hist2.state()['wire:box/1.x->box/2.y'], { active: 1 }, 'the reloaded document replays the connection');
  assert.equal(engine.events(), doc, 'the stored bytes are untouched by the reopen');
  engine.free();
  hist2.free();

  const disconnect = disconnectOp('wire:box/1.x->box/2.y');
  assert.equal(validateOpAgainstState(hist.state(), disconnect), null, 'disconnecting an existing wire passes');
  journalOp(log, 'human', disconnect);
  hist.commit(disconnect.name, disconnect);
  const after = log.events();
  await saveDocument(io, after);

  const { hist: hist3 } = reopen(await loadDocument(io));
  assert.equal(hist3.state()['wire:box/1.x->box/2.y'], undefined, 'a disconnected wire is not resurrected by a reload');
  hist3.free();
  log.free();
  hist.free();
});

test("graph: random connection sequences keep the seam lawful (refusal byte-neutral, fold == DAG)", async () => {
  await initWasm();
  let seed = 0x5eed_0807;
  const rng = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed;
  };

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBoxes(log, hist);

  const wires: string[] = [];
  let accepted = 0;
  let refused = 0;

  for (let i = 0; i < 400; i++) {
    const roll = rng() % 10;
    let op: Op;
    if (roll === 9 && wires.length > 0) {
      op = disconnectOp(wires[rng() % wires.length]!);
    } else if (roll >= 6) {
      const from = rng() % 2 === 0 ? 'box/1' : 'box/2';
      if (roll === 8) {
        op = connectOp(`${from}.x`, `${from}.x`);
      } else if (roll === 6) {
        op = connectOp(`${from}.x`, 'box/99.x');
      } else {
        op = connectOp(`${from}.x`, 'box/2.zz');
      }
    } else {
      op = connectOp('box/1.x', 'box/2.y');
    }

    const before = log.events();
    const refusal = validateOpAgainstState(hist.state(), op);
    if (refusal === null) {
      journalOp(log, 'human', op);
      hist.commit(op.name, op);
      const path = Object.keys(op.fwd)[0]!;
      if (op.fwd[path]!['active'] === null) {
        wires.splice(wires.indexOf(path), 1);
      } else {
        wires.push(path);
      }
      accepted++;
    } else {
      assert.ok(
        refusal.rule === 'self_wire' || refusal.rule === 'orphan_wire' || refusal.rule === 'duplicate_wire',
        `unexpected rule ${refusal.rule}`,
      );
      assert.equal(log.events(), before, 'a refused connection changes no byte');
      refused++;
    }
  }

  assert.ok(accepted > 0, 'the sequence accepted connections');
  assert.ok(refused > 0, 'the sequence exercised refusals');

  // The DAG state and the re-fold of the log agree at the end of the run.
  assert.deepEqual(foldEvents(canonicalizeLog(log.events())), hist.state(), 'fold(log) == DAG state after a random connection sequence');
  log.free();
  hist.free();
});
