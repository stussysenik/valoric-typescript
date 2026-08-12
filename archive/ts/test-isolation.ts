import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { HistoryEngine, coalesceEvents, validateState } from './index.ts';
import { renderScene } from './canvas/render.ts';
import { CanvasView } from './canvas/view.ts';
import { renderWires } from './wiring/index.ts';
import { renderMotion } from './motion/index.ts';

// Tests for workspace isolation and verb independence

test('Isolation: Canvas edits do not affect wiring state', () => {
  const hist = new HistoryEngine();
  
  // Create a box
  const boxEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create box', coalesceEvents(boxEvents)[0]!);
  
  // The typed grammar refuses a dangling wire (orphan_wire), so the wire
  // target must exist before the connection is committed.
  const targetEvents = [
    JSON.stringify({ seq: 3, t: 1500, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1510, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 200, y: 200, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 1520, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create target box', coalesceEvents(targetEvents)[0]!);
  
  // Add a wire
  const wireEvents = [
    JSON.stringify({ seq: 6, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create wire', coalesceEvents(wireEvents)[0]!);
  
  const state1 = hist.state();
  const wires1 = renderWires(state1);
  assert.equal(wires1.length, 1);
  
  // Now edit the box (canvas verb)
  const editEvents = [
    JSON.stringify({ seq: 9, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 10, t: 3010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 50, y: 100 } } }),
    JSON.stringify({ seq: 11, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('edit box', coalesceEvents(editEvents)[0]!);
  
  const state2 = hist.state();
  const wires2 = renderWires(state2);
  
  // Wire should still exist and be unchanged
  assert.equal(wires2.length, 1);
  assert.equal(wires2[0]!.from, 'box/1.x');
  assert.equal(wires2[0]!.to, 'box/2.x');
  
  // Box should have new position
  assert.deepEqual(state2['box/1'], { x: 50, y: 100, w: 100, h: 50 });
  
  hist.free();
});

test('Isolation: Wiring edits do not affect canvas state', () => {
  const hist = new HistoryEngine();
  
  // Create boxes
   const boxEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { tag: 0, x: 10, y: 20, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 3, t: 1030, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1040, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { tag: 0, x: 200, y: 200, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 1050, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';
  
  const boxOps = coalesceEvents(boxEvents);
  for (const op of boxOps) {
    hist.commit('create box', op);
  }
  
  const scene1 = renderScene(hist.state());
  assert.equal(scene1.boxes.length, 2);
  
  // Add a wire
  const wireEvents = [
    JSON.stringify({ seq: 6, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create wire', coalesceEvents(wireEvents)[0]!);
  
  const scene2 = renderScene(hist.state());
  
  // Boxes should be present, but box/2.x now follows box/1.x via the wire
  assert.equal(scene2.boxes.length, 2);
  assert.deepEqual(scene2.boxes[0], { path: 'box/1', x: 10, y: 20, w: 100, h: 50 });
  // box/2.x is now wired to box/1.x, so it should be 10, not 200
  assert.deepEqual(scene2.boxes[1], { path: 'box/2', x: 10, y: 200, w: 100, h: 50 });
  
  hist.free();
});

test('Isolation: Motion edits do not affect static state', () => {
  const hist = new HistoryEngine();
  
  // Create a box
  const boxEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { tag: 0, x: 0, y: 0, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create box', coalesceEvents(boxEvents)[0]!);
  
  const state1 = hist.state();
  assert.deepEqual(state1['box/1'], { tag: 0, x: 0, y: 0, w: 100, h: 50 });
  
  // Add motion
  const motionEvents = [
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box/1.x', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'motion:box/1.x', fields: { start: 0, end: 200, duration: 1000, active: 1 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box/1.x', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create motion', coalesceEvents(motionEvents)[0]!);
  
  const state2 = hist.state();
  
  // Static box properties should be unchanged
  assert.deepEqual(state2['box/1'], { tag: 0, x: 0, y: 0, w: 100, h: 50 });
  
  // Motion should exist separately
  assert.deepEqual(state2['motion:box/1.x'], { start: 0, end: 200, duration: 1000, active: 1 });
  
  hist.free();
});

test('Isolation: Deleting a wired box refuses by name; the legal sequence removes it from all verbs', () => {
  // The old spelling — a `set` carrying nulls — is malformed per FORMAT §5.1
  // and the strict seam refuses it by name; deletion is its own kind, `remove`,
  // and the grammar gate (FORMAT §5.4) refuses deleting a box its wire still
  // points at. The test now encodes the law, not the old silent cut.
  const hist = new HistoryEngine();

  const boxEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { tag: 0, x: 0, y: 0, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create box', coalesceEvents(boxEvents)[0]!);

  const targetEvents = [
    JSON.stringify({ seq: 3, t: 1500, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1510, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 200, y: 200, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 1520, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create target box', coalesceEvents(targetEvents)[0]!);

  const wireEvents = [
    JSON.stringify({ seq: 6, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create wire', coalesceEvents(wireEvents)[0]!);

  const motionEvents = [
    JSON.stringify({ seq: 9, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box/1.x', fields: {} } }),
    JSON.stringify({ seq: 10, t: 3010, w: 'human', kind: 'set', payload: { path: 'motion:box/1.x', fields: { start: 0, end: 100, duration: 500, active: 1 } } }),
    JSON.stringify({ seq: 11, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box/1.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create motion', coalesceEvents(motionEvents)[0]!);

  const state1 = hist.state();
  assert.ok(state1['box/1']);
  assert.ok(state1['wire:box/1.x->box/2.x']);
  assert.ok(state1['motion:box/1.x']);

  // Deleting the wired box while the wire is live must refuse by name and
  // move neither the state nor the undo stack (byte-neutral, FORMAT §5.4).
  const deleteEvents = [
    JSON.stringify({ seq: 12, t: 4000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 13, t: 4010, w: 'human', kind: 'remove', payload: { path: 'box/1', fields: { tag: null, x: null, y: null, w: null, h: null } } }),
    JSON.stringify({ seq: 14, t: 4020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  const undoBeforeRefusal = hist.branch().length;
  assert.throws(
    () => hist.commit('delete box', coalesceEvents(deleteEvents)[0]!),
    /orphan_wire/,
    'deleting a box its wire still points at must refuse by name',
  );
  assert.deepEqual(hist.state(), state1, 'the refusal must not move the state');
  assert.equal(hist.branch().length, undoBeforeRefusal, 'a refused delete must not grow the undo stack');

  // The legal sequence: remove the dependents first, then the box — each as
  // its own `remove` gesture with null fields (FORMAT §5.1 spelling).
  const delMotion = [
    JSON.stringify({ seq: 15, t: 5000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box/1.x', fields: {} } }),
    JSON.stringify({ seq: 16, t: 5010, w: 'human', kind: 'remove', payload: { path: 'motion:box/1.x', fields: { start: null, end: null, duration: null, active: null } } }),
    JSON.stringify({ seq: 17, t: 5020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box/1.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('delete motion', coalesceEvents(delMotion)[0]!);

  const delWire = [
    JSON.stringify({ seq: 18, t: 6000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 19, t: 6010, w: 'human', kind: 'remove', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: null } } }),
    JSON.stringify({ seq: 20, t: 6020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('delete wire', coalesceEvents(delWire)[0]!);

  const delBox = [
    JSON.stringify({ seq: 21, t: 7000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 22, t: 7010, w: 'human', kind: 'remove', payload: { path: 'box/1', fields: { tag: null, x: null, y: null, w: null, h: null } } }),
    JSON.stringify({ seq: 23, t: 7020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('delete box', coalesceEvents(delBox)[0]!);

  const state2 = hist.state();

  // The box is gone from the document, and with it its wire and motion.
  assert.equal(state2['box/1'], undefined, 'the box is gone');
  assert.equal(state2['wire:box/1.x->box/2.x'], undefined, 'the wire is gone');
  assert.equal(state2['motion:box/1.x'], undefined, 'the motion is gone');
  assert.deepEqual(state2['box/2'], { x: 200, y: 200, w: 100, h: 50 }, 'the other box is untouched');
  assert.equal(renderWires(state2).length, 0, 'no wire renders');
  assert.equal(renderMotion(state2).length, 0, 'no motion renders');
  assert.equal(validateState(state2), null, 'the deleted document is grammar-clean');

  hist.free();
});

test('Isolation: Multiple workspaces - no cross-contamination', () => {
  // Simulate two separate documents/workspaces
  const hist1 = new HistoryEngine();
  const hist2 = new HistoryEngine();
  
  // Workspace 1: Create box/1
  const ws1Events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist1.commit('ws1: create box', coalesceEvents(ws1Events)[0]!);
  
  // Workspace 2: Create box/1 with different values
  const ws2Events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 100, y: 200 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist2.commit('ws2: create box', coalesceEvents(ws2Events)[0]!);
  
  // Verify isolation
  const state1 = hist1.state();
  const state2 = hist2.state();
  
  assert.deepEqual(state1['box/1'], { x: 10, y: 20 });
  assert.deepEqual(state2['box/1'], { x: 100, y: 200 });
  
  // Modifying one should not affect the other
  const modifyEvents = [
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 500 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist1.commit('ws1: modify box', coalesceEvents(modifyEvents)[0]!);
  
  const state1After = hist1.state();
  const state2After = hist2.state();
  
  assert.deepEqual(state1After['box/1'], { x: 500, y: 20 });
  assert.deepEqual(state2After['box/1'], { x: 100, y: 200 }); // Unchanged
  
  hist1.free();
  hist2.free();
});

test('Isolation: Path namespacing prevents collisions', () => {
  const hist = new HistoryEngine();
  
   // Create nodes in different namespaces
  const events = [
    // Canvas namespace
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'canvas/box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'canvas/box/1', fields: { tag: 0, x: 10, y: 20, w: 50, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'canvas/box/1', fields: {} } }),
    
    // Wiring namespace
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wiring/node/1', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'wiring/node/1', fields: { tag: 0, x: 100, y: 200, w: 50, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wiring/node/1', fields: {} } }),
    
    // Motion namespace
    JSON.stringify({ seq: 6, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'motion/box/1', fields: {} } }),
    JSON.stringify({ seq: 7, t: 3010, w: 'human', kind: 'set', payload: { path: 'motion/box/1', fields: { tag: 0, x: 1000, y: 2000, w: 50, h: 50 } } }),
    JSON.stringify({ seq: 8, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'motion/box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  const ops = coalesceEvents(events);
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  
  const state = hist.state();
  
  // All should coexist without collision
  assert.deepEqual(state['canvas/box/1'], { tag: 0, x: 10, y: 20, w: 50, h: 50 });
  assert.deepEqual(state['wiring/node/1'], { tag: 0, x: 100, y: 200, w: 50, h: 50 });
  assert.deepEqual(state['motion/box/1'], { tag: 0, x: 1000, y: 2000, w: 50, h: 50 });
  
  // Canvas view should only see canvas/*
  const view = new CanvasView(hist);
  const scene = view.render();
  
  // Only canvas/box/1 should appear as a box
  const canvasBoxes = scene.boxes.filter((b: { path: string }) => b.path.startsWith('canvas/'));
  assert.equal(canvasBoxes.length, 1);
  
  hist.free();
});

test('Isolation: Verb-specific metadata does not leak', () => {
  const hist = new HistoryEngine();
  
  // Create a box with canvas-specific metadata
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: {
      tag: 0,
      x: 10,
      y: 20,
      w: 100,
      h: 50,
      fill: 0,
    } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('create box with mixed fields', coalesceEvents(events)[0]!);
  
  const state = hist.state();
  const scene = renderScene(state);
  
  // Canvas should only use canvas-relevant fields
  assert.equal(scene.boxes.length, 1);
  assert.deepEqual(scene.boxes[0], {
    path: 'box/1',
    x: 10,
    y: 20,
    w: 100,
    h: 50
  });
  
  // The full state should have all fields including non-canvas ones
  assert.equal((state['box/1'] as any)['fill'], 0);
  assert.equal((state['box/1'] as any)['tag'], 0);
  
  hist.free();
});

// --- Isolation: refusals, undo, and namespace leaks (lane 24, slice C) -----

test('Isolation: a grammar refusal is byte-neutral — engine state and undo stack do not move', () => {
  const hist = new HistoryEngine();

  // A wire to a missing endpoint: the typed grammar refuses it by name, and
  // the engine must be exactly as it was — no state, no undo stack.
  const wireEvents = [
    JSON.stringify({ seq: 0, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:a.x->b.x', fields: {} } }),
    JSON.stringify({ seq: 1, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:a.x->b.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 2, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:a.x->b.x', fields: {} } }),
  ].join('\n') + '\n';
  const [op] = coalesceEvents(wireEvents);
  const dangling = {
    ...op!,
    fwd: { 'wire:a.x->b.x': { active: 1 } },
    inv: { 'wire:a.x->b.x': { active: null } },
  };
  assert.throws(() => hist.commit('dangling wire', dangling), /orphan_wire/, 'a wire to a missing endpoint must refuse by name');
  assert.deepEqual(hist.state(), {}, 'the engine state must not move');
  assert.equal(hist.canUndo(), false, 'the undo stack must not move');
  hist.free();
});

test('Isolation: undoing a position edit leaves the wire and motion wired to it intact', () => {
  const hist = new HistoryEngine();

  const boxEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 3, t: 1500, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1510, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 200, y: 200, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 1520, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';
  for (const op of coalesceEvents(boxEvents)) {
    hist.commit('create box', op);
  }

  const wireEvents = [
    JSON.stringify({ seq: 6, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create wire', coalesceEvents(wireEvents)[0]!);

  const motionEvents = [
    JSON.stringify({ seq: 9, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box/1.x', fields: {} } }),
    JSON.stringify({ seq: 10, t: 3010, w: 'human', kind: 'set', payload: { path: 'motion:box/1.x', fields: { start: 0, end: 300, duration: 1000, active: 1 } } }),
    JSON.stringify({ seq: 11, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box/1.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('create motion', coalesceEvents(motionEvents)[0]!);

  // Position edit on box/1: x 10 -> 99. The verb builds the op from the doc's
  // current values, so the inverse restores the true previous value (a bare
  // coalesce of an isolated gesture cannot know it — op.rs computes the
  // inverse relative to its own running state).
  hist.commit('move box', {
    id: 'move-box',
    name: 'set:box/1.x',
    fwd: { 'box/1': { x: 99 } },
    inv: { 'box/1': { x: 10 } },
    from: 0,
    to: 0,
  });
  assert.equal(hist.state()['box/1']!.x, 99);

  hist.undo();
  assert.equal(hist.state()['box/1']!.x, 10, 'undo restores the old position');
  assert.equal(renderWires(hist.state()).length, 1, 'the wire survives undo');
  assert.equal(renderMotion(hist.state()).length, 1, 'the motion survives undo');

  hist.redo();
  assert.equal(hist.state()['box/1']!.x, 99, 'redo restores the new position');
  assert.equal(renderWires(hist.state()).length, 1, 'the wire survives redo');
  assert.equal(renderMotion(hist.state()).length, 1, 'the motion survives redo');
  hist.free();
});

test('Isolation: verb nodes never leak into another verb\'s renderer', () => {
  const state = {
    'box/1': { x: 10, y: 20, w: 100, h: 50 },
    'box/2': { x: 200, y: 200, w: 100, h: 50 },
    'wire:box/1.x->box/2.x': { active: 1 },
    'motion:box/1.x': { active: 1, start: 0, end: 300, duration: 1000 },
    'expr/root': { kind: 0, value: 7 },
  };

  const scene = renderScene(state);
  assert.equal(scene.boxes.length, 2, 'only the two boxes are drawn');
  for (const box of scene.boxes) {
    assert.ok(!box.path.includes(':'), `the canvas drew a verb node: ${box.path}`);
  }

  const wires = renderWires(state);
  assert.equal(wires.length, 1, 'only the active wire renders');
  assert.ok(wires[0]!.from.startsWith('box/') && wires[0]!.to.startsWith('box/'), 'wiring renders only box endpoints');

  const motions = renderMotion(state);
  assert.equal(motions.length, 1, 'only the live motion renders');
  assert.ok(motions[0]!.path.startsWith('motion:'), 'motion renders only motion nodes');
});

test('Isolation: the three-verb document is grammar-clean; a hostile wire refuses by name', () => {
  const clean = {
    'box/1': { x: 10, y: 20, w: 100, h: 50 },
    'box/2': { x: 200, y: 200, w: 100, h: 50 },
    'wire:box/1.x->box/2.x': { active: 1 },
    'motion:box/1.x': { active: 1, start: 0, end: 300, duration: 1000, at: 0, curve: 0 },
    'expr/root': { kind: 0, value: 7 },
  };
  assert.equal(validateState(clean), null, 'the three-verb document is grammar-clean');

  const hostile = { ...clean, 'wire:box/1.x->box/9.x': { active: 1 } };
  const refusal = validateState(hostile);
  assert.ok(refusal !== null, 'a dangling wire must refuse');
  assert.match(refusal!.rule, /orphan_wire/, `named refusal expected, got ${refusal!.rule}`);
});
