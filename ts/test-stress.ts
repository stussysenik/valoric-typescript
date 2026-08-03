import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { HistoryEngine, foldEvents, coalesceEvents } from './index.ts';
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
