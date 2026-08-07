import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  HistoryEngine,
  coalesceEvents,
  LogEngine,
} from './index.ts';
import { CanvasView } from './canvas/view.ts';
import { Gesture } from './canvas/gesture.ts';
import { renderScene, evaluateState, getAnimTracks } from './canvas/render.ts';
import { emitReactFiles } from './adapters/react/index.ts';
import { emitFlutterFiles } from './adapters/flutter/index.ts';
import { emitWireEvents, renderWires } from './wiring/index.ts';
import { emitMotionEvent, renderMotion } from './motion/index.ts';

// End-to-end test: Simulates a complete user workflow
// User creates a box, drags it, adds a wire, adds motion, undoes, redos, exports

test('E2E: Complete workflow - create, edit, wire, motion, undo, export', () => {
  const log = new LogEngine();
  const hist = new HistoryEngine();
  const events: string[] = [];
  
  const appendSink = (kind: any, path: string, fields: Readonly<Record<string, number>>) => {
    log.append(Date.now(), 'human', kind, path, fields);
    events.push(JSON.stringify({ seq: events.length, t: Date.now(), w: 'human', kind, payload: { path, fields } }));
  };
  
  // Step 1: Create a box via gesture (pointing verb - Figma)
  const gesture = new Gesture(
    appendSink,
    (x, y) => ({ tag: 0, x, y, w: 100, h: 50 }),
    () => {}
  );
  gesture.down('box/hero', 100, 200);
  gesture.move(150, 250);
  gesture.up();
  
  const dragEvents = events.slice();
  const dragOp = coalesceEvents(dragEvents.join('\n') + '\n')[0]!;
  hist.commit('create hero box', dragOp);
  
  // Verify canvas sees it
  const view = new CanvasView(hist);
  let scene = view.render();
  assert.equal(scene.boxes.length, 1);
  assert.deepEqual(scene.boxes[0], { path: 'box/hero', x: 150, y: 250, w: 100, h: 50 });
  
  // Step 2: Add a wire (wiring verb - Origami). The typed grammar refuses a
  // dangling endpoint (orphan_wire), so the connection is within the box that
  // exists: box/hero.y follows box/hero.x.
  events.length = 0;
  emitWireEvents(appendSink, 'box/hero.x', 'box/hero.y', 1);
  const wireEvents = events.slice();
  const wireOp = coalesceEvents(wireEvents.join('\n') + '\n')[0]!;
  hist.commit('wire hero.x to hero.y', wireOp);
  
  // Verify wiring panel sees it
  const state1 = hist.state();
  const wires = renderWires(state1);
  assert.equal(wires.length, 1);
  assert.equal(wires[0]!.from, 'box/hero.x');
  assert.equal(wires[0]!.to, 'box/hero.y');
  
  // Step 3: Add motion (motion verb - Framer)
  events.length = 0;
  emitMotionEvent(appendSink, 'box/hero.x', 150, 300, 1000, 1);
  const motionEvents = events.slice();
  const motionOp = coalesceEvents(motionEvents.join('\n') + '\n')[0]!;
  hist.commit('animate hero.x from 150 to 300', motionOp);
  
  // Verify motion panel sees it
  const state2 = hist.state();
  const motions = renderMotion(state2);
  assert.equal(motions.length, 1);
  assert.equal(motions[0]!.target, 'box/hero.x');
  assert.equal(motions[0]!.start, 150);
  assert.equal(motions[0]!.end, 300);
  
  // Step 4: Verify all three panels see the same document
  const unifiedState = hist.state();
  const finalScene = renderScene(unifiedState);
  const finalWires = renderWires(unifiedState);
  const finalMotions = renderMotion(unifiedState);
  
  assert.equal(finalScene.boxes.length, 1);
  assert.equal(finalWires.length, 1);
  assert.equal(finalMotions.length, 1);
  
  // Step 5: Undo motion
  hist.undo();
  const stateAfterUndoMotion = hist.state();
  assert.equal(renderMotion(stateAfterUndoMotion).length, 0);
  assert.equal(renderWires(stateAfterUndoMotion).length, 1);
  assert.equal(renderScene(stateAfterUndoMotion).boxes.length, 1);
  
  // Step 6: Undo wire
  hist.undo();
  const stateAfterUndoWire = hist.state();
  assert.equal(renderWires(stateAfterUndoWire).length, 0);
  assert.equal(renderScene(stateAfterUndoWire).boxes.length, 1);
  
  // Step 7: Undo drag
  hist.undo();
  const stateAfterUndoAll = hist.state();
  assert.deepEqual(stateAfterUndoAll, {});
  
  // Step 8: Redo everything
  hist.redo();
  hist.redo();
  hist.redo();
  const stateAfterRedoAll = hist.state();
  assert.deepEqual(stateAfterRedoAll, unifiedState);
  
  // Step 9: Export to React and Flutter
  // The document has box/hero with the edits, we can export it directly
  // by creating a root that references it
  const exportEvents = [
    JSON.stringify({ seq: 12, t: 5000, w: 'import', kind: 'mark_open', payload: { path: 'react/root', fields: {} } }),
    JSON.stringify({ seq: 13, t: 5010, w: 'import', kind: 'set', payload: { path: 'react/root', fields: { tag: 0 } } }),
    JSON.stringify({ seq: 14, t: 5020, w: 'import', kind: 'mark_close', payload: { path: 'react/root', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('add react root', coalesceEvents(exportEvents)[0]!);
  
  const stateForExport = hist.state();
  
  // Export React - should generate files
  const reactFiles = emitReactFiles(stateForExport, 'react/root');
  assert.equal(reactFiles.length > 0, true);
  
  // Export Flutter - should generate files
  const flutterFiles = emitFlutterFiles(stateForExport, 'react/root');
  assert.equal(flutterFiles.length > 0, true);
  
  // Cleanup
  hist.free();
  log.free();
});

test('E2E: Concurrent multi-user editing - same document, different writers', () => {
  const hist = new HistoryEngine();
  
  // User 1 (human) creates box/1
  const user1Events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { tag: 0, x: 10, y: 20, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  // User 2 (golem) creates box/2
  const user2Events = [
    JSON.stringify({ seq: 3, t: 1500, w: 'golem', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1510, w: 'golem', kind: 'set', payload: { path: 'box/2', fields: { tag: 0, x: 100, y: 200, w: 100, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 1520, w: 'golem', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';
  
  // User 3 (import) creates a wire
  const user3Events = [
    JSON.stringify({ seq: 6, t: 2000, w: 'import', kind: 'mark_open', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 2010, w: 'import', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 2020, w: 'import', kind: 'mark_close', payload: { path: 'wire:box/1.x->box/2.x', fields: {} } }),
  ].join('\n') + '\n';
  
  // All events interleaved (simulating concurrent editing)
  const allEvents = [
    user1Events.trim(),
    user2Events.trim(),
    user3Events.trim(),
  ].join('\n') + '\n';
  
  // Commit all ops
  const allOps = coalesceEvents(allEvents);
  for (const op of allOps) {
    hist.commit(`op-${op.name}`, op);
  }
  
  // Verify all three users' edits are visible
  const state = hist.state();
  assert.deepEqual(state['box/1'], { tag: 0, x: 10, y: 20, w: 100, h: 50 });
  assert.deepEqual(state['box/2'], { tag: 0, x: 100, y: 200, w: 100, h: 50 });
  assert.deepEqual(state['wire:box/1.x->box/2.x'], { active: 1 });
  
  // Verify canvas sees all boxes
  const view = new CanvasView(hist);
  const scene = view.render();
  assert.equal(scene.boxes.length, 2);
  
  // Verify wiring sees the wire
  const wires = renderWires(state);
  assert.equal(wires.length, 1);
  
  // Undo should work correctly
  hist.undo(); // Undo wire
  assert.equal(renderWires(hist.state()).length, 0);
  assert.equal(renderScene(hist.state()).boxes.length, 2);
  
  hist.undo(); // Undo box/2
  assert.equal(renderScene(hist.state()).boxes.length, 1);
  
  hist.undo(); // Undo box/1
  assert.equal(renderScene(hist.state()).boxes.length, 0);
  
  hist.free();
});

test('E2E: Motion drives wiring - animated property propagates through wires', () => {
  const hist = new HistoryEngine();
  
  // Create two boxes
  const box1Events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/leader', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/leader', fields: { tag: 0, x: 0, y: 0, w: 50, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/leader', fields: {} } }),
  ].join('\n') + '\n';
  
  const box2Events = [
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'box/follower', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'box/follower', fields: { tag: 0, x: 100, y: 0, w: 50, h: 50 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'box/follower', fields: {} } }),
  ].join('\n') + '\n';
  
  // Wire follower.x to leader.x
  const wireEvents = [
    JSON.stringify({ seq: 6, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box/leader.x->box/follower.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 3010, w: 'human', kind: 'set', payload: { path: 'wire:box/leader.x->box/follower.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 8, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box/leader.x->box/follower.x', fields: {} } }),
  ].join('\n') + '\n';
  
  // Animate leader.x
  const motionEvents = [
    JSON.stringify({ seq: 9, t: 4000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box/leader.x', fields: {} } }),
    JSON.stringify({ seq: 10, t: 4010, w: 'human', kind: 'set', payload: { path: 'motion:box/leader.x', fields: { start: 0, end: 200, duration: 1000, active: 1 } } }),
    JSON.stringify({ seq: 11, t: 4020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box/leader.x', fields: {} } }),
  ].join('\n') + '\n';
  
  const allEvents = [box1Events, box2Events, wireEvents, motionEvents].join('\n') + '\n';
  const allOps = coalesceEvents(allEvents);
  
  for (const op of allOps) {
    hist.commit(op.name, op);
  }
  
  const state = hist.state();
  
  // At time 0, leader at start of motion (0), follower follows via wire so also 0
  const stateAt0 = evaluateState(state, 0);
  assert.equal(stateAt0['box/leader']!.x, 0);
  assert.equal(stateAt0['box/follower']!.x, 0); // Follows leader.x via wire
  
  // Let's check the animation tracks
  const tracks = getAnimTracks(state);
  assert.equal(tracks.length, 2); // leader.x and follower.x (via wire)
  
  // At time 500, leader.x = 100 (halfway through 0->200)
  const stateAt500 = evaluateState(state, 500);
  assert.equal(stateAt500['box/leader']!.x, 100);
  // follower.x should also be 100 because it's wired to leader.x
  assert.equal(stateAt500['box/follower']!.x, 100);
  
  // At time 1000, both at 200
  const stateAt1000 = evaluateState(state, 1000);
  assert.equal(stateAt1000['box/leader']!.x, 200);
  assert.equal(stateAt1000['box/follower']!.x, 200);
  
  hist.free();
});

test('E2E: Round-trip - import React, edit, export, verify edits preserved', () => {
  const hist = new HistoryEngine();
  
  // Simulate importing a React component
  const importEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'react/Button', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'import', kind: 'set', payload: { path: 'react/Button', fields: { tag: 0, x: 0, y: 0, w: 200, h: 50 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'import', kind: 'set', payload: { path: 'react/Button/0', fields: { tag: 1, x: 10, y: 15 } } }),
    JSON.stringify({ seq: 3, t: 1030, w: 'import', kind: 'mark_close', payload: { path: 'react/Button', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('import React component', coalesceEvents(importEvents)[0]!);
  
  // User drags the button
  const dragEvents = [
    JSON.stringify({ seq: 4, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'react/Button', fields: {} } }),
    JSON.stringify({ seq: 5, t: 2010, w: 'human', kind: 'set', payload: { path: 'react/Button', fields: { x: 100, y: 200 } } }),
    JSON.stringify({ seq: 6, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'react/Button', fields: {} } }),
  ].join('\n') + '\n';
  
  hist.commit('drag button', coalesceEvents(dragEvents)[0]!);
  
  // Export and verify the drag is preserved
  const state = hist.state();
  const reactFiles = emitReactFiles(state, 'react/Button');
  
  assert.equal(reactFiles.length, 2); // Button.jsx and Button/0.jsx
  
  const buttonFile = reactFiles.find(f => f.path === 'react/Button.jsx')!;
  assert.equal(buttonFile.body.includes('left: 100'), true);
  assert.equal(buttonFile.body.includes('top: 200'), true);
  
  // Verify child is still at relative position
  const childFile = reactFiles.find(f => f.path === 'react/Button/0.jsx')!;
  assert.equal(childFile.body.includes('left: 10'), true);
  assert.equal(childFile.body.includes('top: 15'), true);
  
  hist.free();
});
