import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { HistoryEngine, foldEvents, coalesceEvents, mergeEvents, applyOpToState, hashOp, type Op } from './index.ts';
import { CanvasView } from './canvas/view.ts';

// Stress tests for scalability and performance

test('Stress: 1000 boxes with gestures - fold and render', () => {
  const events: string[] = [];
  let seq = 0;
  
  // Create 1000 boxes with gestures
  for (let i = 0; i < 1000; i++) {
    const path = `box/${i}`;
    const x = (i % 10) * 100;
    const y = Math.floor(i / 10) * 50;
    
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 10, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 10 + 5, w: 'human', kind: 'set', payload: { path, fields: { x, y, w: 40, h: 30 } } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 10 + 10, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }));
  }
  
  const log = events.join('\n') + '\n';
  
  // Should fold without error
  const state = foldEvents(log);
  
  // Verify all boxes are present
  assert.equal(Object.keys(state).length, 1000);
  
  // Verify first and last box
  assert.deepEqual(state['box/0'], { x: 0, y: 0, w: 40, h: 30 });
  assert.deepEqual(state['box/999'], { x: 900, y: 4950, w: 40, h: 30 });
});

test('Stress: 1000 boxes - coalesce and commit to history', () => {
  const hist = new HistoryEngine();
  const events: string[] = [];
  let seq = 0;
  
  // Create 1000 boxes
  for (let i = 0; i < 1000; i++) {
    const path = `box/${i}`;
    const x = i * 10;
    const y = i * 10;
    
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 1, w: 'human', kind: 'set', payload: { path, fields: { x, y } } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 2, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }));
  }
  
  const log = events.join('\n') + '\n';
  const ops = coalesceEvents(log);
  
  // Should have 1000 ops (one per box)
  assert.equal(ops.length, 1000);
  
  // Commit all ops
  for (const op of ops) {
    hist.commit(`create box ${op.name}`, op);
  }
  
  // Verify state
  const state = hist.state();
  assert.equal(Object.keys(state).length, 1000);
  
  // Undo all
  for (let i = 0; i < 1000; i++) {
    const undone = hist.undo();
    assert.ok(undone);
  }
  
  // Should be back to empty
  assert.deepEqual(hist.state(), {});
  
  hist.free();
});

test('Stress: Canvas render with 1000 boxes', () => {
  const hist = new HistoryEngine();
  const events: string[] = [];
  let seq = 0;
  
  // Create 1000 boxes
  for (let i = 0; i < 1000; i++) {
    const path = `box/${i}`;
    const x = (i % 20) * 50;
    const y = Math.floor(i / 20) * 30;
    
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 1, w: 'human', kind: 'set', payload: { path, fields: { x, y, w: 40, h: 25 } } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 2, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }));
  }
  
  const log = events.join('\n') + '\n';
  const ops = coalesceEvents(log);
  
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  
  // Render the scene
  const view = new CanvasView(hist);
  const scene = view.render();
  
  // Should have all 1000 boxes
  assert.equal(scene.boxes.length, 1000);
  
  // Verify hit testing works
  // Box at position (0, 0) with w=40, h=25
  const hit = scene.boxes.find(b => b.x === 0 && b.y === 0);
  assert.ok(hit);
  
  hist.free();
});

test('Stress: 100 wires between 100 boxes - network stress', () => {
  const hist = new HistoryEngine();
  const events: string[] = [];
  let seq = 0;
  
  // Create 100 boxes in a grid
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      const path = `box/${i}-${j}`;
      events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 100 + j, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }));
      events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 100 + j + 1, w: 'human', kind: 'set', payload: { path, fields: { x: i * 50, y: j * 50 } } }));
      events.push(JSON.stringify({ seq: seq++, t: 1000 + i * 100 + j + 2, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }));
    }
  }
  
  // Create wires: connect each box to its right and bottom neighbors
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      const from = `box/${i}-${j}`;
      
      // Wire to right neighbor
      if (j < 9) {
        const to = `box/${i}-${j + 1}`;
        events.push(JSON.stringify({ seq: seq++, t: 2000 + i * 100 + j, w: 'human', kind: 'mark_open', payload: { path: `wire:${from}.x->${to}.x`, fields: {} } }));
        events.push(JSON.stringify({ seq: seq++, t: 2000 + i * 100 + j + 1, w: 'human', kind: 'set', payload: { path: `wire:${from}.x->${to}.x`, fields: { active: 1 } } }));
        events.push(JSON.stringify({ seq: seq++, t: 2000 + i * 100 + j + 2, w: 'human', kind: 'mark_close', payload: { path: `wire:${from}.x->${to}.x`, fields: {} } }));
      }
      
      // Wire to bottom neighbor
      if (i < 9) {
        const to = `box/${i + 1}-${j}`;
        events.push(JSON.stringify({ seq: seq++, t: 3000 + i * 100 + j, w: 'human', kind: 'mark_open', payload: { path: `wire:${from}.y->${to}.y`, fields: {} } }));
        events.push(JSON.stringify({ seq: seq++, t: 3000 + i * 100 + j + 1, w: 'human', kind: 'set', payload: { path: `wire:${from}.y->${to}.y`, fields: { active: 1 } } }));
        events.push(JSON.stringify({ seq: seq++, t: 3000 + i * 100 + j + 2, w: 'human', kind: 'mark_close', payload: { path: `wire:${from}.y->${to}.y`, fields: {} } }));
      }
    }
  }
  
  const log = events.join('\n') + '\n';
  const ops = coalesceEvents(log);
  
  // Should have 100 boxes + ~180 wires = 280 ops
  assert.ok(ops.length >= 280 && ops.length <= 282);
  
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  
  const state = hist.state();
  
  // Count boxes and wires
  const boxKeys = Object.keys(state).filter(k => k.startsWith('box/'));
  const wireKeys = Object.keys(state).filter(k => k.startsWith('wire:'));
  
  assert.equal(boxKeys.length, 100);
  assert.ok(wireKeys.length >= 180 && wireKeys.length <= 182);
  
  hist.free();
});

test('Stress: Deep nesting - 100 levels of children', () => {
  const hist = new HistoryEngine();
  const events: string[] = [];
  let seq = 0;
  
  // Create a deeply nested structure: root/0/0/0/.../0 (100 levels)
  let currentPath = 'root';
  for (let i = 0; i < 100; i++) {
    const childPath = `${currentPath}/${i}`;
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i, w: 'import', kind: 'mark_open', payload: { path: childPath, fields: {} } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 1, w: 'import', kind: 'set', payload: { path: childPath, fields: { tag: 0, x: i * 10, y: i * 10 } } }));
    events.push(JSON.stringify({ seq: seq++, t: 1000 + i + 2, w: 'import', kind: 'mark_close', payload: { path: childPath, fields: {} } }));
    currentPath = childPath;
  }
  
  const log = events.join('\n') + '\n';
  const ops = coalesceEvents(log);
  
  // Should have 100 ops
  assert.equal(ops.length, 100);
  
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  
  const state = hist.state();
  
  // Verify the deepest node exists
  let deepestPath = 'root';
  for (let i = 0; i < 100; i++) {
    deepestPath = `${deepestPath}/${i}`;
  }
  
  assert.ok(state[deepestPath]);
  assert.equal((state[deepestPath] as any).x, 990);
  
  hist.free();
});

test('Stress: Rapid undo/redo - 1000 operations', () => {
  const hist = new HistoryEngine();
  
  // Create and commit 1000 operations
  for (let i = 0; i < 1000; i++) {
    const op = {
      id: `op-${i}`,
      name: `set:node/1.x`,
      fwd: { 'node/1': { x: i } } as const,
      inv: { 'node/1': { x: i > 0 ? i - 1 : null } } as const,
      from: 0,
      to: 0,
    };
    hist.commit(`step${i}`, op);
  }
  
  // Verify final state
  assert.equal((hist.state()['node/1'] as any).x, 999);
  
  // Undo all 1000
  for (let i = 0; i < 1000; i++) {
    const undone = hist.undo();
    assert.ok(undone);
  }
  
  assert.equal(hist.state()['node/1'], undefined);
  
  // Redo all 1000
  for (let i = 0; i < 1000; i++) {
    const redone = hist.redo();
    assert.ok(redone);
  }
  
  assert.equal((hist.state()['node/1'] as any).x, 999);
  
  hist.free();
});

test('Stress: Alternating undo/commit creates DAG branches', () => {
  const hist = new HistoryEngine();
  
  // Create initial state
  for (let i = 0; i < 100; i++) {
    const op = {
      id: `op-${i}`,
      name: `set:node/${i}.x`,
      fwd: { [`node/${i}`]: { x: i * 10 } } as const,
      inv: { [`node/${i}`]: { x: null } } as const,
      from: 0,
      to: 0,
    };
    hist.commit(`initial-${i}`, op);
  }
  
  // Undo half
  for (let i = 0; i < 50; i++) {
    hist.undo();
  }
  
  // Commit new operations on the forked branch
  for (let i = 0; i < 50; i++) {
    const op = {
      id: `alt-${i}`,
      name: `set:node/${i}.y`,
      fwd: { [`node/${i}`]: { y: i * 20 } } as const,
      inv: { [`node/${i}`]: { y: null } } as const,
      from: 0,
      to: 0,
    };
    hist.commit(`alt-${i}`, op);
  }
  
  // Verify state has both x (from first 50) and y (from alt 50)
  const state = hist.state();
  
  // First 50 nodes should have x but no y
  for (let i = 0; i < 50; i++) {
    assert.equal((state[`node/${i}`] as any).x, i * 10);
    assert.equal((state[`node/${i}`] as any).y, i * 20);
  }
  
  // Last 50 nodes should not exist (were undone)
  for (let i = 50; i < 100; i++) {
    assert.equal(state[`node/${i}`], undefined);
  }
  
  // Redo should not be possible (forked)
  assert.equal(hist.canRedo(), false);
  
  hist.free();
});

// --- Stress: tripwires, interleaved writers, merge scale, reopen (lane 24) --

function genBoxGesture(seq: number, t: number, w: string, path: string, fields: Record<string, number>): string[] {
  return [
    JSON.stringify({ seq: seq++, t, w, kind: 'mark_open', payload: { path, fields: {} } }),
    JSON.stringify({ seq: seq++, t: t + 10, w, kind: 'set', payload: { path, fields } }),
    JSON.stringify({ seq: seq++, t: t + 11, w, kind: 'mark_close', payload: { path, fields: {} } }),
  ];
}

test('Stress: full 1000-box pipeline stays inside a wall-clock tripwire', () => {
  // The tripwire exists so an unbounded or quadratic regression trips the gate
  // instead of silently passing. Baseline is well under 200ms on the node leg.
  const lines: string[] = [];
  let seq = 0;
  for (let i = 0; i < 1000; i++) {
    lines.push(...genBoxGesture(seq, 1000 + i * 10, 'human', `box/${i}`, { x: i * 10, y: i * 10, w: 40, h: 30 }));
    seq += 3;
  }
  const log = lines.join('\n') + '\n';

  const started = Date.now();
  const state = foldEvents(log);
  const ops = coalesceEvents(log);
  const hist = new HistoryEngine();
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  const elapsed = Date.now() - started;

  assert.equal(Object.keys(state).length, 1000);
  assert.equal(Object.keys(hist.state()).length, 1000);
  assert.deepEqual(hist.state(), state, 'DAG state must equal fold(log)');
  assert.ok(elapsed < 5000, `full pipeline took ${elapsed}ms — a bound is gone`);
  hist.free();
});

test('Stress: two interleaved writers on shared paths — fold == DAG, undo/redo round trip', () => {
  // 600 gestures from two writers over 50 SHARED paths: the DAG must land on
  // exactly fold(log), and a full undo/redo round trip must land back.
  let seq = 0;
  let state = 7;
  const lines: string[] = [];
  const rnd = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let g = 0; g < 600; g++) {
    const w = g % 2 === 0 ? 'human' : 'golem';
    const path = `box/${Math.floor(rnd() * 50)}`;
    const t = g * 20;
    lines.push(...genBoxGesture(seq, t, w, path, { x: Math.floor(rnd() * 1000), y: Math.floor(rnd() * 1000) }));
    seq += 3;
  }

  const log = lines.join('\n') + '\n';
  const folded = foldEvents(log);

  const hist = new HistoryEngine();
  for (const op of coalesceEvents(log)) {
    hist.commit(op.name, op);
  }
  assert.deepEqual(hist.state(), folded, 'two-writer DAG state must equal fold(log)');

  while (hist.canUndo()) {
    hist.undo();
  }
  assert.deepEqual(hist.state(), {}, 'undo all lands on the empty document');
  while (hist.canRedo()) {
    hist.redo();
  }
  assert.deepEqual(hist.state(), folded, 'redo all lands back on fold(log)');
  hist.free();
});

test('Stress: two 300-event offline logs merge deterministically inside a tripwire', () => {
  const mkLog = (seed: number, writer: string): string => {
    let seq = 0;
    let state = seed;
    const rnd = () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };
    const lines: string[] = [];
    for (let g = 0; g < 300; g++) {
      // 60% of gestures land on shared paths (box/0..box/29), the rest on
      // private ones — so the merge exercises both dedupe and conflict.
      const path = rnd() < 0.6 ? `box/${Math.floor(rnd() * 30)}` : `box/${30 + Math.floor(rnd() * 20)}`;
      const t = Math.floor(rnd() * 1000);
      lines.push(...genBoxGesture(seq, t, writer, path, { x: Math.floor(rnd() * 1000), y: Math.floor(rnd() * 1000) }));
      seq += 3;
    }
    return lines.join('\n') + '\n';
  };

  const a = mkLog(11, 'human');
  const b = mkLog(23, 'golem');

  const started = Date.now();
  const m1 = mergeEvents(a, b);
  const m2 = mergeEvents(b, a);
  const elapsed = Date.now() - started;

  assert.ok(elapsed < 3000, `merge took ${elapsed}ms — a bound is gone`);
  assert.equal(m1, m2, 'merged bytes must not depend on argument order');
  assert.deepEqual(foldEvents(m1), foldEvents(m2), 'folded states must agree');

  // Content dedupe holds at scale: no repeated lines in the merged log.
  const seen = new Set(m1.split('\n').filter((l) => l.length > 0));
  assert.equal(seen.size, m1.split('\n').filter((l) => l.length > 0).length, 'merged log must not repeat lines');
});

test('Stress: reopen law at scale — a fresh engine replaying the log lands on fold(log)', () => {
  // The reload path: persist a 500-gesture log, fold it, then replay its
  // coalesced ops into a fresh engine. The fresh engine must land byte-equal.
  let seq = 0;
  let state = 3;
  const rnd = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const lines: string[] = [];
  for (let g = 0; g < 500; g++) {
    const path = `box/${Math.floor(rnd() * 40)}`;
    const t = g * 25;
    lines.push(...genBoxGesture(seq, t, 'human', path, { x: Math.floor(rnd() * 1000), y: Math.floor(rnd() * 1000) }));
    seq += 3;
  }

  const log = lines.join('\n') + '\n';
  const folded = foldEvents(log);

  const fresh = new HistoryEngine();
  for (const op of coalesceEvents(log)) {
    fresh.commit(op.name, op);
  }
  assert.deepEqual(fresh.state(), folded, 'reopen must land on fold(log)');

  // Undo/redo across the reopen: walk back, walk forward, land on fold again.
  while (fresh.canUndo()) {
    fresh.undo();
  }
  while (fresh.canRedo()) {
    fresh.redo();
  }
  assert.deepEqual(fresh.state(), folded, 'undo/redo after reopen must land on fold(log)');
  fresh.free();
});

// --- DAG law, randomized walk (lane 24, slice E) -----------------------------
// The stress suite proves fold == DAG at rest and full undo-all/redo-all
// round trips. This sweep proves the law AT EVERY STEP of a seeded random
// walk — commits, undos, redos, and a fork (commit after undo, which must
// kill the redo stack) interleaved arbitrarily. After every single step the
// engine's state must equal the fold of exactly the ops its head points at:
// undo is a read of the log, and the DAG is the log's projection.

function applyOpsToEmpty(ops: readonly Op[]): ReturnType<typeof foldEvents> {
  let base: ReturnType<typeof foldEvents> = {};
  for (const op of ops) {
    base = applyOpToState(base, op);
  }
  return base;
}

test('Stress: randomized DAG walk — fold == DAG at every step, fork kills the redo stack', () => {
  for (let seed = 1; seed <= 10; seed++) {
    let state = seed * 7919;
    const rnd = () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };

    // 40 gestures over 12 SHARED paths — same-path conflicts make undo
    // semantics real (the inverse patch must restore the true previous value).
    let seq = 0;
    const lines: string[] = [];
    for (let g = 0; g < 40; g++) {
      const path = `box/${Math.floor(rnd() * 12)}`;
      const t = g * 20;
      lines.push(...genBoxGesture(seq, t, 'human', path, { x: Math.floor(rnd() * 1000), y: Math.floor(rnd() * 1000) }));
      seq += 3;
    }
    const ops: readonly Op[] = coalesceEvents(lines.join('\n') + '\n');
    assert.equal(ops.length, 40, `seed ${seed}: one op per gesture`);

    const hist = new HistoryEngine();
    // `applied` mirrors the engine's stack exactly: commit pushes, undo pops
    // into `redoStack`, redo pops back, a fork truncates and pushes. The fold
    // of `applied` is the law's reference — the engine must equal it always.
    // A fork ABANDONS the original log (a coalesced op's inverse is only valid
    // in log order from genesis); after a fork every new op is built from the
    // live document, exactly as the surface verbs do.
    const applied: Op[] = [];
    let redoStack: Op[] = [];
    let forked = false;

    const check = (step: string): void => {
      const expected = applyOpsToEmpty(applied);
      assert.deepEqual(hist.state(), expected, `seed ${seed} ${step}: fold(log head) must equal DAG state`);
    };

    check('genesis');
    for (let step = 0; step < 300; step++) {
      const roll = rnd();
      const commitNext = (op: Op): void => {
        hist.commit(op.name, op);
        applied.push(op);
      };
      if (roll < 0.4 && applied.length < 40) {
        commitNext(forked ? buildFork(hist, rnd) : ops[applied.length]!);
      } else if (roll < 0.6 && applied.length > 0) {
        hist.undo();
        redoStack.push(applied.pop()!);
      } else if (roll < 0.8 && redoStack.length > 0 && hist.canRedo()) {
        hist.redo();
        applied.push(redoStack.pop()!);
      } else if (roll < 0.95 && applied.length < 40) {
        // Fork: an op the original log does not contain. The log's tail is
        // dead; everything after is built from the live document.
        forked = true;
        commitNext(buildFork(hist, rnd));
        assert.equal(hist.canRedo(), false, `seed ${seed} step ${step}: a commit after undo must kill the redo stack`);
      } else {
        // Idle step: the engine must not move on its own.
        check(`idle ${step}`);
      }
      check(`step ${step}`);
    }
    check('walk end');
    hist.free();
  }
});

/** One op built from the LIVE document: the inverse restores the true
 * previous value, exactly as the surface verbs build their ops. */
function buildFork(hist: HistoryEngine, rnd: () => number): Op {
  const path = `box/${Math.floor(rnd() * 12)}`;
  const newVal = Math.floor(rnd() * 1000);
  const oldVal = hist.state()[path]?.x ?? null;
  return hashOp({
    id: '',
    name: `set:${path}.x`,
    fwd: { [path]: { x: newVal } },
    inv: { [path]: { x: oldVal } },
    from: 0,
    to: 0,
  });
}
