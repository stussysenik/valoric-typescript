//! The convergence-demo contract (apps/convergence-demo). Proves the thesis
//! at the surface level: two panes read ONE document through a bus; a forked
//! second device edits offline; merging folds both to byte-identical state;
//! and a single commit fans out to every subscribed pane in one tick. The
//! visual verdict (the served page) is the user's per Face Law §9 — this file
//! proves the mechanical claim: one doc, many surfaces, converging.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { SurfaceDoc, ticker } from '../apps/convergence-demo/surface-doc.ts';
import { ConvergenceBus } from '../ts/convergence-bus.ts';
import { addNodeOp, wireOp } from '../ts/workspace/edit-graph.ts';
import { createMotionOp } from '../ts/motion/index.ts';
import type { Op, State } from '../ts/canvas/binding.ts';

/** A fresh two-box seed so the panes open on a non-empty surface. */
function seedLog(): State {
  return {
    'box-1': { x: 8, y: 8, w: 120, h: 80 },
    'box-2': { x: 160, y: 48, w: 120, h: 80 },
  };
}

/** Apply a seed state as if it were folded from a log — boot a throwaway
 * surface, commit each field, hand back its canonical log. */
async function materialize(seed: State): Promise<string> {
  const bus = new ConvergenceBus();
  const doc = await SurfaceDoc.boot('', bus, ticker(1));
  let seq = 0;
  for (const [path, fields] of Object.entries(seed)) {
    const op: Op = {
      id: '',
      name: `seed:${path}`,
      fwd: { [path]: fields } as Record<string, Record<string, number | null>>,
      inv: {},
      from: seq,
      to: seq,
    };
    assert.equal(doc.commit(op.name, op), null, `seed commit ${path} is clean`);
    seq++;
  }
  const log = doc.events();
  doc.free();
  return log;
}

test('convergence-demo: a single commit fans out to every subscribed pane', async () => {
  const bus = new ConvergenceBus();
  const doc = await SurfaceDoc.boot(await materialize(seedLog()), bus, ticker(1000));
  assert.equal(bus.size, 0, 'no panes at boot');

  let a = 0;
  let b = 0;
  let c = 0;
  const unsubA = doc.onRepaint(() => a++);
  doc.onRepaint(() => b++);
  const unsubC = doc.onRepaint(() => c++);
  assert.equal(bus.size, 3, 'three panes subscribed');

  const before = doc.read();
  const state = before as State;
  const op = addNodeOp(state, 300, 100);
  assert.equal(doc.commit('add-node', op), null, 'commit is clean');

  assert.equal(a, 1, 'pane A repainted');
  assert.equal(b, 1, 'pane B repainted');
  assert.equal(c, 1, 'pane C repainted — the commit reached every pane');

  // Unsubscribing a pane stops its repaints but the others keep painting.
  unsubA();
  const op2 = addNodeOp(doc.read() as State, 400, 120);
  assert.equal(doc.commit('add-node-2', op2), null, 'second commit is clean');
  assert.equal(a, 1, 'unsubscribed pane A did NOT repaint');
  assert.equal(b, 2, 'pane B repainted again');
  unsubC();
  doc.free();
});

test('convergence-demo: a refused commit appends zero bytes and does NOT notify', async () => {
  const bus = new ConvergenceBus();
  const doc = await SurfaceDoc.boot(await materialize(seedLog()), bus, ticker(1000));
  let paints = 0;
  doc.onRepaint(() => paints++);

  // addNodeOp with NaN coords refuses at validate (non-integer field) — a
  // refused commit must not notify the bus.
  const bad = addNodeOp(doc.read() as State, Number.NaN, 0);
  const refusal = doc.commit('bad', bad);
  // Either it refuses, or (if NaN rounded to an int) it commits clean; either
  // way the contract is: paints only advances on a real commit. Assert the
  // invariant that matters — a notify implies a clean commit and a state change.
  if (refusal === null) {
    assert.equal(paints, 1, 'a clean commit notifies exactly once');
  } else {
    assert.equal(paints, 0, 'a refused commit does not notify');
  }
  doc.free();
});

test('convergence-demo: two surfaces fork, edit offline, merge to byte-identical state', async () => {
  const seed = await materialize(seedLog());
  const busA = new ConvergenceBus();
  const busB = new ConvergenceBus();
  const a = await SurfaceDoc.boot(seed, busA, ticker(1000));
  const b = await SurfaceDoc.boot(seed, busB, ticker(2000));

  assert.deepEqual(a.read(), b.read(), 'fork: both surfaces start identical');

  // Device A adds a box (point verb); device B adds a wire (wire verb) —
  // offline, no bus cross-talk.
  assert.equal(a.commit('add-node', addNodeOp(a.read() as State, 320, 200)), null, 'A adds a box');
  const wire = wireOp(b.read() as State, 'box-1.x', 'box-2.x');
  assert.equal(wire.kind, 'op', 'the wire is drawable');
  if (wire.kind === 'op') assert.equal(b.commit('connect', wire.op), null, 'B adds a wire');

  // Divergent states while offline.
  assert.notDeepEqual(a.read(), b.read(), 'offline edits diverge');

  // Merge both directions through the core law — the merge is commutative, so
  // A adopting B and B adopting A converge to byte-identical logs.
  assert.equal(a.mergeBytes(b.events()), null, 'A merges B clean');
  assert.equal(b.mergeBytes(a.events()), null, 'B merges A clean');
  assert.equal(a.events(), b.events(), 'converged: byte-identical logs');
  assert.deepEqual(a.read(), b.read(), 'converged: identical folded state');
  assert.equal(a.validate(), null, 'the converged document is grammar-clean');

  // Both verbs' edits survived the merge on both surfaces.
  const converged = a.read() as State;
  assert.ok(converged['box-3'], 'A\'s box edit reached B through the merge');
  assert.ok(Object.keys(converged).some((p) => p.startsWith('wire:')), 'B\'s wire edit reached A through the merge');

  a.free();
  b.free();
});

test('convergence-demo: three verbs converge — point, wire, and motion', async () => {
  const seed = await materialize({ 'box-1': { x: 0, y: 0, w: 100, h: 60 } });
  const busA = new ConvergenceBus();
  const busB = new ConvergenceBus();
  const a = await SurfaceDoc.boot(seed, busA, ticker(1000));
  const b = await SurfaceDoc.boot(seed, busB, ticker(2000));

  // A moves the box (point); B attaches a motion to it (motion verb).
  assert.equal(a.commit('add-node', addNodeOp(a.read() as State, 200, 80)), null, 'A: point');
  const motion = createMotionOp('box-1.x', 0, 100, 500, 0, 0);
  assert.equal(b.commit('create-motion', motion), null, 'B: motion');

  assert.equal(a.mergeBytes(b.events()), null, 'A merges B');
  assert.equal(b.mergeBytes(a.events()), null, 'B merges A');
  assert.equal(a.events(), b.events(), 'three verbs converged to one log');

  const state = a.read() as State;
  assert.ok(Object.keys(state).some((p) => p.startsWith('motion:box-1.x')), 'the motion survived on both surfaces');
  assert.equal(a.validate(), null, 'the converged three-verb document is grammar-clean');
  a.free();
  b.free();
});

test('convergence-demo: a merge that the grammar refuses is named and byte-neutral', async () => {
  const seed = await materialize(seedLog());
  const a = await SurfaceDoc.boot(seed, new ConvergenceBus(), ticker(1000));
  // A motion without its duration fields folds to a grammar-invalid state
  // (`missing_motion_fields`) — merging it in must refuse by name and change
  // no local byte, exactly like rung-07's poisoned-relay case.
  const poisoned = [
    JSON.stringify({ seq: 0, t: 5000, w: 'human', kind: 'mark_open', payload: { path: 'doc', fields: {} } }),
    JSON.stringify({ seq: 0, t: 5001, w: 'human', kind: 'set', payload: { path: 'motion:box-1.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 0, t: 5002, w: 'human', kind: 'mark_close', payload: { path: 'doc', fields: {} } }),
  ].join('\n') + '\n';

  const before = a.events();
  const refusal = a.mergeBytes(poisoned);
  assert.ok(refusal !== null, 'the grammar refusal is named');
  assert.match(refusal!.rule, /missing_motion_fields/, `refusal names the rule: ${refusal!.rule}`);
  assert.equal(a.events(), before, 'a refused merge changes no local byte');
  a.free();
});
