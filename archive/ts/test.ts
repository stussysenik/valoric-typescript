import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {
  foldEvents,
  coalesceEvents,
  analyzeEvents,
  HistoryEngine,
  validateOpAgainstState,
  RefusalError,
  type State,
  type Kind
} from './index.ts';
import { CanvasView } from './canvas/view.ts';
import { Gesture } from './canvas/gesture.ts';
import { renderScene, hitBox, evaluateState, getAnimTracks } from './canvas/render.ts';
import { appendReactImport, emitReactFiles, planReactImport, reactExamplePage } from './adapters/react/index.ts';
import { emitFlutterFiles } from './adapters/flutter/index.ts';

function listRsFiles(dir: URL): URL[] {
  const out: URL[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = entry.isDirectory()
      ? new URL(entry.name + '/', dir.href)
      : new URL(entry.name, dir.href);
    if (entry.isDirectory()) {
      out.push(...listRsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.rs')) {
      out.push(full);
    }
  }
  return out;
}

/** A three-event gesture over one field, as NDJSON. */
function gestureLog(path: string, x: number): string {
  return [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }),
    JSON.stringify({ seq: 1, t: 1100, w: 'human', kind: 'set', payload: { path, fields: { x } } }),
    JSON.stringify({ seq: 2, t: 1200, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }),
  ].join('\n') + '\n';
}

test('TS Binding: gesture -> op -> undo -> redo integration cycle', () => {
  // 1. Create a simulated event log (NDJSON) representing a gesture
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: "human", kind: "mark_open", payload: { path: "node/1", fields: {} } }),
    JSON.stringify({ seq: 1, t: 1100, w: "human", kind: "set", payload: { path: "node/1", fields: { x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1200, w: "human", kind: "set", payload: { path: "node/1", fields: { y: 20 } } }),
    JSON.stringify({ seq: 3, t: 1240, w: "human", kind: "mark_close", payload: { path: "node/1", fields: {} } })
  ].join('\n') + '\n';

  // 2. Fold the events and assert state
  const state = foldEvents(events);
  assert.deepEqual(state, {
    "node/1": { x: 10, y: 20 }
  });

  // 3. Coalesce the events to get the op
  const ops = coalesceEvents(events);
  assert.equal(ops.length, 1);
  const op = ops[0]!;
  assert.equal(op.name, "gesture:node/1");
  assert.deepEqual(op.fwd, {
    "node/1": { x: 10, y: 20 }
  });
  assert.deepEqual(op.inv, {
    "node/1": { x: null, y: null }
  });

  // 4. Initialize HistoryEngine
  const hist = new HistoryEngine();
  assert.equal(hist.canUndo(), false);
  assert.equal(hist.canRedo(), false);

  // 5. Commit the op
  hist.commit("step1", op);
  assert.deepEqual(hist.state(), {
    "node/1": { x: 10, y: 20 }
  });
  assert.equal(hist.canUndo(), true);
  assert.equal(hist.canRedo(), false);

  // 6. Undo
  const undoneOp = hist.undo();
  assert.ok(undoneOp);
  assert.equal(undoneOp!.name, "undo:gesture:node/1");
  assert.deepEqual(hist.state(), {});
  assert.equal(hist.canUndo(), false);
  assert.equal(hist.canRedo(), true);

  // 7. Redo
  const redoneOp = hist.redo();
  assert.ok(redoneOp);
  assert.equal(redoneOp!.name, "gesture:node/1");
  assert.deepEqual(hist.state(), {
    "node/1": { x: 10, y: 20 }
  });
  assert.equal(hist.canUndo(), true);
  assert.equal(hist.canRedo(), false);

  // 8. Analyze events
  const analysis = analyzeEvents(events);
  assert.equal(analysis.op_stats.length, 1);
  assert.equal(analysis.op_stats[0]!.duration, 240);
  assert.equal(analysis.op_stats[0]!.event_count, 4);
  assert.equal(analysis.op_stats[0]!.is_gesture, true);
  assert.equal(analysis.per_writer_breakdown.human.ops_count, 1);

  // Clean up
  hist.free();
});

test('History surface seam: branch lists commits with labels, stateAt folds a prior head without moving it', () => {
  const hist = new HistoryEngine();

  hist.commit('create box/1', coalesceEvents(gestureLog('box/1', 10))[0]!);
  hist.commit('move box/1', coalesceEvents(gestureLog('box/1', 20))[0]!);

  // The branch is oldest first, labeled, and the last entry is the head.
  const branch = hist.branch();
  assert.equal(branch.length, 2);
  assert.equal(branch[0]![1], 'create box/1');
  assert.equal(branch[1]![1], 'move box/1');
  assert.equal(branch[0]![2], 'gesture:box/1');

  // stateAt folds the earlier head; the current head stays put.
  const atHead2 = hist.stateAt(branch[1]![0]!);
  assert.deepEqual(atHead2, { 'box/1': { x: 20 } });
  const atHead1 = hist.stateAt(branch[0]![0]!);
  assert.deepEqual(atHead1, { 'box/1': { x: 10 } });

  // Undo moves the head; the stored versions still fold to the same states.
  hist.undo();
  assert.deepEqual(hist.state(), {});
  assert.deepEqual(hist.stateAt(branch[1]![0]!), { 'box/1': { x: 20 } });
  assert.deepEqual(hist.stateAt(branch[0]![0]!), { 'box/1': { x: 10 } });

  hist.free();
});

test('Canvas shell: pure scene rendering & teardown identity', () => {
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: "human", kind: "mark_open", payload: { path: "box/1", fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: "human", kind: "set", payload: { path: "box/1", fields: { x: 100, y: 200, w: 50, h: 50, z: 99 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: "human", kind: "set", payload: { path: "metadata/title", fields: { id: 1 } } }),
    JSON.stringify({ seq: 3, t: 1030, w: "human", kind: "mark_close", payload: { path: "box/1", fields: {} } })
  ].join('\n') + '\n';

  const ops = coalesceEvents(events);
  assert.equal(ops.length, 1);

  // 1. Initial shell session
  const core1 = new HistoryEngine();
  core1.commit("drag1", ops[0]!);
  const view1 = new CanvasView(core1);
  const scene1 = view1.render();

  assert.equal(scene1.boxes.length, 1);
  assert.deepEqual(scene1.boxes[0], {
    path: "box/1",
    x: 100,
    y: 200,
    w: 50,
    h: 50
  });

  // 2. Teardown shell completely and re-create from core state
  core1.free();

  const core2 = new HistoryEngine();
  core2.commit("drag1", ops[0]!);
  const view2 = new CanvasView(core2);
  const scene2 = view2.render();

  // 3. Assert exact scene identity across shell recreations
  assert.deepEqual(scene1, scene2);

  core2.free();
});

test('Canvas router: active screen filtering and hit test isolation', () => {
  // Setup a two-screen app with a router
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'root', fields: { tag: 7, at: 0 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'root/0', fields: { tag: 0, x: 0, y: 0, w: 100, h: 100 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'import', kind: 'set', payload: { path: 'root/1', fields: { tag: 0, x: 200, y: 200, w: 100, h: 100 } } }),
    JSON.stringify({ seq: 4, t: 1004, w: 'import', kind: 'mark_close', payload: { path: 'root', fields: {} } }),
   ].join('\n') + '\n';

  const core = new HistoryEngine();
  const ops = coalesceEvents(events);
  for (const op of ops) {
    core.commit('import', op);
  }
  const view = new CanvasView(core);
  const scene = view.render();

  // Only screen 0 should be rendered (at: 0)
  assert.equal(scene.boxes.length, 1);
  assert.deepEqual(scene.boxes[0], {
    path: 'root/0',
    x: 0,
    y: 0,
    w: 100,
    h: 100
  });

  // Hit test on screen 1 coordinates should return null
  assert.equal(hitBox(scene, 250, 250), null);

  // Navigate to screen 1
  const navOp = {
    id: 'nav',
    name: 'nav:root.at',
    fwd: { root: { at: 1 } } as const,
    inv: { root: { at: 0 } } as const,
    from: 0,
    to: 0,
  };
  core.commit('navigate', navOp);
  const scene2 = view.render();

  // Now only screen 1 should be rendered
  assert.equal(scene2.boxes.length, 1);
  assert.deepEqual(scene2.boxes[0], {
    path: 'root/1',
    x: 200,
    y: 200,
    w: 100,
    h: 100
  });

  // Hit test on screen 1 coordinates should now work
  assert.deepEqual(hitBox(scene2, 250, 250), {
    path: 'root/1',
    x: 200,
    y: 200,
    w: 100,
    h: 100
  });

  // Hit test on screen 0 coordinates should return null
  assert.equal(hitBox(scene2, 50, 50), null);

  // Undo should go back to screen 0
  const undone = core.undo();
  assert.ok(undone);
  const scene3 = view.render();
  assert.equal(scene3.boxes.length, 1);
  assert.deepEqual(scene3.boxes[0], {
    path: 'root/0',
    x: 0,
    y: 0,
    w: 100,
    h: 100
  });
  
  // Hit test on screen 0 should work again
  assert.deepEqual(hitBox(scene3, 50, 50), {
    path: 'root/0',
    x: 0,
    y: 0,
    w: 100,
    h: 100
  });

  core.free();
});

test('Canvas gesture: 60-move drag, fractional rounding & separated drag ops', () => {
  const events: string[] = [];
  let seq = 0;
  let time = 1000;
  const appendSink = (kind: any, path: string, fields: Readonly<Record<string, number>>) => {
    events.push(JSON.stringify({ seq: seq++, t: time, w: 'human', kind, payload: { path, fields } }));
    time += 10;
  };

  const gesture1 = new Gesture(
    appendSink,
    (x, y) => ({ x, y }),
    () => {}
  );

  gesture1.down('box/1', 10.4, 20.6);
  for (let i = 1; i < 60; i++) {
    gesture1.move(10 + i * 0.4, 20 + i * 0.6);
  }
  gesture1.up();

  const drag1Log = events.join('\n') + '\n';
  const parsedLog = events.map((l) => JSON.parse(l));
  assert.equal(parsedLog.length, 62); // 1 mark_open + 1 set + 59 moves + 1 mark_close

  // Assert fractional coordinates were rounded to integers
  const initialSetPayload = parsedLog[1].payload.fields;
  assert.equal(initialSetPayload.x, 10); // 10.4 rounded
  assert.equal(initialSetPayload.y, 21); // 20.6 rounded

  // Assert 60-move drag yields exactly ONE coalesced Op
  const ops1 = coalesceEvents(drag1Log);
  assert.equal(ops1.length, 1);
  assert.equal(ops1[0]!.name, 'gesture:box/1');

  // Verify in HistoryEngine: 1 drag = 1 commit = 1 undo
  const hist = new HistoryEngine();
  hist.commit('drag1', ops1[0]!);
  assert.equal(hist.canUndo(), true);
  const undone = hist.undo();
  assert.ok(undone);
  assert.equal(hist.canUndo(), false);

  // 2. Second drag separated by > 200ms gap yields a second Op
  events.length = 0;
  time = 3000;
  const gesture2 = new Gesture(
    appendSink,
    (x, y) => ({ x, y, w: 100, h: 100 }),
    () => {}
  );
  gesture2.down('box/2', 50.1, 50.9);
  gesture2.up();

  const drag2Log = events.join('\n') + '\n';
  const ops2 = coalesceEvents(drag2Log);
  assert.equal(ops2.length, 1);

  hist.commit('drag1', ops1[0]!);
  hist.commit('drag2', ops2[0]!);
  assert.equal(hist.canUndo(), true);
  hist.undo(); // Undoes drag2
  assert.equal(hist.canUndo(), true);
  hist.undo(); // Undoes drag1
  assert.equal(hist.canUndo(), false);

  hist.free();
});

test('Canvas shell audit: no state/stack accumulation & fork preservation', () => {
  // 1. Core fork preservation
  const hist = new HistoryEngine();
  const eventsA = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'node/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'node/1', fields: { x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'node/1', fields: {} } }),
  ].join('\n') + '\n';
  const opA = coalesceEvents(eventsA)[0]!;

  const eventsB = [
    JSON.stringify({ seq: 0, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'node/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 2010, w: 'human', kind: 'set', payload: { path: 'node/1', fields: { x: 99 } } }),
    JSON.stringify({ seq: 2, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'node/1', fields: {} } }),
  ].join('\n') + '\n';
  const opB = coalesceEvents(eventsB)[0]!;

  hist.commit('opA', opA);
  assert.deepEqual(hist.state(), { 'node/1': { x: 10 } });

  hist.undo();
  assert.deepEqual(hist.state(), {});

  // Edit after undo forks the history DAG
  hist.commit('opB', opB);
  assert.deepEqual(hist.state(), { 'node/1': { x: 99 } });
  assert.equal(hist.canRedo(), false); // Redo of opA is impossible after fork

  hist.free();

  // 2. Grep test across ts/ files enforcing shell purity
  const tsFiles = [
    new URL('./index.ts', import.meta.url),
    new URL('./canvas/render.ts', import.meta.url),
    new URL('./canvas/view.ts', import.meta.url),
    new URL('./canvas/gesture.ts', import.meta.url),
    new URL('./canvas/timing.ts', import.meta.url),
  ];
  const forbiddenPatterns = [
    /class\s+Stack/i,
    /undoStack/i,
    /redoStack/i,
    /function\s+fold\s*\(/i,
    /function\s+invert\s*\(/i,
    /function\s+coalesce\s*\(/i,
  ];

  for (const file of tsFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${file}`
      );
    }
  }
});

import { renderTimingStrip } from './canvas/timing.ts';
import { initWasm } from './canvas/binding.ts';

test('Timing strip: read-only analysis projection appends no events and preserves folded state', async () => {
  await initWasm();
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1050, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20 } } }),
    JSON.stringify({ seq: 2, t: 1200, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 3, t: 1500, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1530, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 50, y: 60 } } }),
    JSON.stringify({ seq: 5, t: 1600, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }),
  ].join('\n') + '\n';

  const stateBefore = foldEvents(events);
  const logLenBefore = events.trim().split('\n').length;

  const metrics = renderTimingStrip(events);

  assert.equal(metrics.totalOps, 2);
  assert.deepEqual(metrics.gestureDurationsMs, [200, 100]);
  assert.deepEqual(metrics.eventsPerOp, [3, 3]);
  assert.deepEqual(metrics.interOpIntervalsMs, [300]);

  const stateAfter = foldEvents(events);
  const logLenAfter = events.trim().split('\n').length;

  assert.equal(logLenAfter, logLenBefore);
  assert.deepEqual(stateAfter, stateBefore);
});

import { emitWireEvents, renderWires } from './wiring/index.ts';
import { emitMotionEvent, renderMotion } from './motion/index.ts';

import { LogEngine, invertOp, applyOpToState } from './index.ts';

test('Wiring verb: create, display, and delete a wire with 1 op, 1 undo, no new Event Kind', () => {
  const log = new LogEngine();
  const events: string[] = [];
  const appendSink = (kind: any, path: string, fields: Readonly<Record<string, number>>) => {
    log.append(Date.now(), 'human', kind, path, fields);
    events.push(JSON.stringify({ seq: events.length, t: Date.now(), w: 'human', kind, payload: { path, fields } }));
  };

  emitWireEvents(appendSink, 'box-1.x', 'box-2.x', 1);
  const logStr = events.join('\n') + '\n';

  // 1. Fold state and verify wire exists
  const state1 = foldEvents(logStr);
  const wires1 = renderWires(state1);
  assert.equal(wires1.length, 1);
  assert.equal(wires1[0]!.from, 'box-1.x');
  assert.equal(wires1[0]!.to, 'box-2.x');

  // 2. Coalesce yields 1 Op
  const ops = coalesceEvents(logStr);
  assert.equal(ops.length, 1);

  // 3. Undo yields byte-identical empty state
  const inv = invertOp(ops[0]!);
  const undoneState = applyOpToState(state1, inv);
  assert.deepEqual(undoneState, {});

  // 4. Verify no new Kind was written (only mark_open, set, mark_close)
  const parsed = events.map(e => JSON.parse(e));
  for (const ev of parsed) {
    assert.ok(['mark_open', 'set', 'mark_close'].includes(ev.kind));
  }

  log.free();
});

test('Motion verb: describe motion over path, time-independent deterministic fold', () => {
  const events: string[] = [];
  const appendSink = (kind: any, path: string, fields: Readonly<Record<string, number>>) => {
    events.push(JSON.stringify({ seq: events.length, t: Date.now(), w: 'human', kind, payload: { path, fields } }));
  };

  emitMotionEvent(appendSink, 'box-1.x', 0, 100, 500, 1);
  const logStr = events.join('\n') + '\n';

  const state1 = foldEvents(logStr);
  const motions1 = renderMotion(state1);
  assert.equal(motions1.length, 1);
  assert.equal(motions1[0]!.target, 'box-1.x');
  assert.equal(motions1[0]!.start, 0);
  assert.equal(motions1[0]!.end, 100);
  assert.equal(motions1[0]!.duration, 500);

  // Folding twice yields byte-identical result
  const state2 = foldEvents(logStr);
  assert.deepEqual(state1, state2);
});

test('One fold, three readers: wiring op is visible in canvas and motion readers with zero cross-panel calls', () => {
  const hist = new HistoryEngine();
  
  // Create box in canvas
  const canvasEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box-1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box-1', fields: { x: 10, y: 20, w: 100, h: 100 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box-1', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op1', coalesceEvents(canvasEvents)[0]!);

  // Create wire in wiring panel — from box-1.x to box-1.y, both existing
  // fields: the typed graph refuses a wire to a field that does not exist.
  const wireEvents = [
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box-1.x->box-1.y', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box-1.x->box-1.y', fields: { active: 1 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box-1.x->box-1.y', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op2', coalesceEvents(wireEvents)[0]!);

  // Create motion in motion panel
  const motionEvents = [
    JSON.stringify({ seq: 6, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box-1.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 3010, w: 'human', kind: 'set', payload: { path: 'motion:box-1.x', fields: { start: 10, end: 100, duration: 300, active: 1 } } }),
    JSON.stringify({ seq: 8, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box-1.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op3', coalesceEvents(motionEvents)[0]!);

  // All 3 readers fold from the EXACT same hist.state()
  const unifiedState = hist.state();
  const scene = renderScene(unifiedState);
  const wires = renderWires(unifiedState);
  const motions = renderMotion(unifiedState);

  assert.equal(scene.boxes.length, 1);
  assert.equal(wires.length, 1);
  assert.equal(motions.length, 1);

  hist.free();
});

test('The absence gate: absence of bridge, sync, export-to, adapter, subscribe & panel cross-imports', () => {
  const panelFiles = [
    new URL('./canvas/render.ts', import.meta.url),
    new URL('./canvas/view.ts', import.meta.url),
    new URL('./canvas/gesture.ts', import.meta.url),
    new URL('./canvas/timing.ts', import.meta.url),
    new URL('./wiring/index.ts', import.meta.url),
    new URL('./motion/index.ts', import.meta.url),
  ];

  const forbiddenNeedles = [
    'bridge',
    'sync',
    'export-to',
    'adapter',
    'subscribe',
  ];

  for (const file of panelFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    for (const needle of forbiddenNeedles) {
      assert.equal(
        content.toLowerCase().includes(needle),
        false,
        `Forbidden absence needle '${needle}' found in ${file}`
      );
    }
  }

  // The seam file is the one sanctioned exception: the relay (openspec/changes/
  // relay, the local-first seam named by spec) spells 'sync' exactly as the
  // relaySync export and nothing else. A second sync spelling in the seam is
  // the same absence violation as one in a panel.
  const indexContent = fs.readFileSync(new URL('./index.ts', import.meta.url), 'utf-8');
  const syncLines = indexContent.split('\n').filter((line) => line.toLowerCase().includes('sync'));
  assert.ok(syncLines.length > 0, 'the relaySync export is present');
  for (const line of syncLines) {
    const sanctioned = line.includes('relaySync') || line.includes('relay_sync');
    assert.ok(sanctioned, `every 'sync' spelling in ts/index.ts must be the relaySync export, got: ${line}`);
  }
  for (const needle of ['bridge', 'export-to', 'adapter', 'subscribe']) {
    assert.equal(indexContent.toLowerCase().includes(needle), false, `Forbidden absence needle '${needle}' found in ts/index.ts`);
  }

  // Cross-panel import isolation
  const canvasContent = fs.readFileSync(new URL('./canvas/render.ts', import.meta.url), 'utf-8');
  assert.equal(canvasContent.includes('wiring') || canvasContent.includes('motion'), false);

  const wiringContent = fs.readFileSync(new URL('./wiring/index.ts', import.meta.url), 'utf-8');
  assert.equal(wiringContent.includes('canvas') || wiringContent.includes('motion'), false);

  const motionContent = fs.readFileSync(new URL('./motion/index.ts', import.meta.url), 'utf-8');
  assert.equal(motionContent.includes('canvas') || motionContent.includes('wiring'), false);
});

test('Undo across verbs: drag -> wire -> motion, 3 undos yield byte-identical genesis', () => {
  const hist = new HistoryEngine();
  const initialGenesisState = hist.state();

  // Op 1: Drag
  const dragEvents = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box-1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box-1', fields: { x: 50, y: 50, w: 20, h: 20 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box-1', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op1-drag', coalesceEvents(dragEvents)[0]!);

  // Op 2: Wire — box-1.x to box-1.y, both existing fields (the typed graph
  // refuses dangling wires).
  const wireEvents = [
    JSON.stringify({ seq: 3, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'wire:box-1.x->box-1.y', fields: {} } }),
    JSON.stringify({ seq: 4, t: 2010, w: 'human', kind: 'set', payload: { path: 'wire:box-1.x->box-1.y', fields: { active: 1 } } }),
    JSON.stringify({ seq: 5, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'wire:box-1.x->box-1.y', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op2-wire', coalesceEvents(wireEvents)[0]!);

  // Op 3: Motion
  const motionEvents = [
    JSON.stringify({ seq: 6, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'motion:box-1.x', fields: {} } }),
    JSON.stringify({ seq: 7, t: 3010, w: 'human', kind: 'set', payload: { path: 'motion:box-1.x', fields: { start: 0, end: 100, duration: 400, active: 1 } } }),
    JSON.stringify({ seq: 8, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'motion:box-1.x', fields: {} } }),
  ].join('\n') + '\n';
  hist.commit('op3-motion', coalesceEvents(motionEvents)[0]!);

  assert.equal(hist.canUndo(), true);

  // Undo 1: Motion
  hist.undo();
  assert.equal(renderMotion(hist.state()).length, 0);
  assert.equal(renderWires(hist.state()).length, 1);

  // Undo 2: Wire
  hist.undo();
  assert.equal(renderWires(hist.state()).length, 0);
  assert.equal(renderScene(hist.state()).boxes.length, 1);

  // Undo 3: Drag
  hist.undo();
  assert.deepEqual(hist.state(), initialGenesisState);

  hist.free();
});

test('React adapter: import writes import ops and refuses hook-driven components', () => {
  const hist = new HistoryEngine();

  const tree = {
    type: 'div',
    props: { style: { x: 10, y: 20, w: 100, h: 60 } },
    children: [
      {
        type: 'span',
        props: { style: { x: 14, y: 24 } },
        children: [],
      },
      {
        type: { name: 'Counter', hooks: ['useState'] },
        props: { style: { x: 0, y: 0 } },
        children: [],
      },
    ],
  } as const;

  const plan = planReactImport(tree, 'react/root');
  assert.equal(plan.events.length, 2);
  assert.equal(plan.refusals.length, 1);
  assert.equal(plan.refusals[0]!.path, 'react/root/1');
  assert.equal(plan.refusals[0]!.construct, 'component:Counter');
  assert.equal(plan.refusals[0]!.reason.includes('hooks:useState'), true);

  const events: string[] = [];
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number | null>>) => {
    events.push(JSON.stringify({ seq: events.length, t: 1000 + events.length, w: 'import', kind, payload: { path, fields } }));
  };

  appendReactImport(append, plan, 'react/root');
  const logStr = events.join('\n') + '\n';
  const op = coalesceEvents(logStr)[0]!;

  hist.commit('import:react/root', op);
  assert.deepEqual(foldEvents(logStr), hist.state());
  assert.equal(hist.undo() !== null, true);
  assert.deepEqual(hist.state(), {});
  hist.free();
});

test('React adapter: canonical example imports without refusals', () => {
  const plan = planReactImport(reactExamplePage, 'react/example');
  assert.equal(plan.events.length, 4);
  assert.deepEqual(plan.refusals, []);
});

test('React emitter: deterministic source files and no interpreter terms', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'react/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'react/root', fields: { tag: 0, x: 10, y: 20, w: 100, h: 60 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'react/root/0', fields: { tag: 1, x: 14, y: 24 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'import', kind: 'mark_close', payload: { path: 'react/root', fields: {} } }),
  ].join('\n') + '\n');

  const first = emitReactFiles(state, 'react/root');
  const second = emitReactFiles(state, 'react/root');
  const replayed = foldEvents(Object.entries(state).map(([path, fields], seq) => JSON.stringify({
    seq,
    t: seq,
    w: 'import',
    kind: 'set',
    payload: { path, fields },
  })).join('\n') + '\n');
  const third = emitReactFiles(replayed, 'react/root');
  assert.deepEqual(first, second);
  assert.deepEqual(first, third);
  assert.equal(first.length, 2);
  assert.equal(first[0]!.path, 'react/root.jsx');
  assert.equal(first[1]!.path, 'react/root/0.jsx');

  const body = first.map((file) => file.body).join('\n');
  assert.equal(body.includes("position: 'relative'"), true);
  assert.equal(body.includes('left: 10'), true);
  assert.equal(body.includes('top: 20'), true);
  assert.equal(body.includes('log'), false);
  assert.equal(body.includes('fold'), false);
  assert.equal(body.includes('eval'), false);
});

test('React emitter: nested children import from the correct relative file path', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'react/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'react/root', fields: { tag: 0, x: 0, y: 0 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'react/root/0', fields: { tag: 0, x: 1, y: 1 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'import', kind: 'set', payload: { path: 'react/root/0/0', fields: { tag: 2, x: 2, y: 2 } } }),
    JSON.stringify({ seq: 4, t: 1004, w: 'import', kind: 'mark_close', payload: { path: 'react/root', fields: {} } }),
  ].join('\n') + '\n');

  const files = emitReactFiles(state, 'react/root');
  const root = files.find((file) => file.path === 'react/root.jsx')!;
  const child = files.find((file) => file.path === 'react/root/0.jsx')!;

  assert.equal(root.body.includes("from './root/0.jsx'"), true);
  assert.equal(child.body.includes("from './0/0.jsx'"), true);
});

test('React emitter: wire and motion edits remain visible in emitted DOM props', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'react/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'react/root', fields: { tag: 0, x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'react/root/0', fields: { tag: 1 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'human', kind: 'set', payload: { path: 'wire:react/root.x->react/root/0.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 4, t: 1004, w: 'human', kind: 'set', payload: { path: 'motion:react/root.x', fields: { start: 10, end: 100, duration: 500, active: 1 } } }),
    JSON.stringify({ seq: 5, t: 1005, w: 'import', kind: 'mark_close', payload: { path: 'react/root', fields: {} } }),
  ].join('\n') + '\n');

  const files = emitReactFiles(state, 'react/root');
  const root = files.find((file) => file.path === 'react/root.jsx')!;
  const child = files.find((file) => file.path === 'react/root/0.jsx')!;
  
  // Wire is attached to the target node (react/root/0) with the full wire spec
  assert.equal(child.body.includes('data-wire="react/root.x->react/root/0.x"'), true);
  // Motion is attached to the motion target node (react/root)
  assert.equal(root.body.includes('data-motion="start:10,end:100,duration:500"'), true);
});

test('Core target blindness: core never spells react, flutter, widget, or jsx', () => {
  const needles = ['react', 'flutter', 'widget', 'jsx'];
  for (const file of [...listRsFiles(new URL('../core/src/', import.meta.url)), ...listRsFiles(new URL('../core/tests/', import.meta.url))]) {
    const content = fs.readFileSync(file, 'utf-8').toLowerCase();
    for (const needle of needles) {
      assert.equal(content.includes(needle), false, `${file} contains forbidden needle '${needle}'`);
    }
  }
});

test('Flutter emitter: deterministic source files and no interpreter terms', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'flutter/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'flutter/root', fields: { tag: 0, x: 10, y: 20, w: 100, h: 60 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'flutter/root/0', fields: { tag: 1, x: 14, y: 24 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'import', kind: 'mark_close', payload: { path: 'flutter/root', fields: {} } }),
  ].join('\n') + '\n');

  const first = emitFlutterFiles(state, 'flutter/root');
  const second = emitFlutterFiles(state, 'flutter/root');
  const replayed = foldEvents(Object.entries(state).map(([path, fields], seq) => JSON.stringify({
    seq,
    t: seq,
    w: 'import',
    kind: 'set',
    payload: { path, fields },
  })).join('\n') + '\n');
  const third = emitFlutterFiles(replayed, 'flutter/root');
  
  assert.deepEqual(first, second);
  assert.deepEqual(first, third);
  assert.equal(first.length, 2);
  assert.equal(first[0]!.path, 'flutter/root.dart');
  assert.equal(first[1]!.path, 'flutter/root/0.dart');

  const body = first.map((file) => file.body).join('\n');
  assert.equal(body.includes('left: 14.0'), true);
  assert.equal(body.includes('top: 24.0'), true);
  assert.equal(body.includes('width: 100.0'), true);
  assert.equal(body.includes('height: 60.0'), true);
  assert.equal(body.includes('log'), false);
  assert.equal(body.includes('fold'), false);
  assert.equal(body.includes('eval'), false);
});

test('Flutter emitter: nested children import from the correct relative file path', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'flutter/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'flutter/root', fields: { tag: 0, x: 0, y: 0 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'flutter/root/0', fields: { tag: 0, x: 1, y: 1 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'import', kind: 'set', payload: { path: 'flutter/root/0/0', fields: { tag: 2, x: 2, y: 2 } } }),
    JSON.stringify({ seq: 4, t: 1004, w: 'import', kind: 'mark_close', payload: { path: 'flutter/root', fields: {} } }),
  ].join('\n') + '\n');

  const files = emitFlutterFiles(state, 'flutter/root');
  const root = files.find((file) => file.path === 'flutter/root.dart')!;
  const child = files.find((file) => file.path === 'flutter/root/0.dart')!;

  assert.equal(root.body.includes("import './root/0.dart';"), true);
  assert.equal(child.body.includes("import './0/0.dart';"), true);
});

test('Flutter emitter: wire and motion edits remain visible in emitted comments', () => {
  const state = foldEvents([
    JSON.stringify({ seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'flutter/root', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1001, w: 'import', kind: 'set', payload: { path: 'flutter/root', fields: { tag: 0, x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1002, w: 'import', kind: 'set', payload: { path: 'flutter/root/0', fields: { tag: 1 } } }),
    JSON.stringify({ seq: 3, t: 1003, w: 'human', kind: 'set', payload: { path: 'wire:flutter/root.x->flutter/root/0.x', fields: { active: 1 } } }),
    JSON.stringify({ seq: 4, t: 1004, w: 'human', kind: 'set', payload: { path: 'motion:flutter/root.x', fields: { start: 10, end: 100, duration: 500, active: 1 } } }),
    JSON.stringify({ seq: 5, t: 1005, w: 'import', kind: 'mark_close', payload: { path: 'flutter/root', fields: {} } }),
  ].join('\n') + '\n');

  const files = emitFlutterFiles(state, 'flutter/root');
  const root = files.find((file) => file.path === 'flutter/root.dart')!;
  const child = files.find((file) => file.path === 'flutter/root/0.dart')!;

  assert.equal(child.body.includes('// data-wire="flutter/root.x->flutter/root/0.x"'), true);
  assert.equal(root.body.includes('// data-motion="start:10,end:100,duration:500"'), true);
});

import { readFileSync } from 'node:fs';
import { roundTripPage } from './adapters/react/roundtrip.ts';
import { hasStyle as hasReactStyle, hasWire as hasReactWire, hasMotion as hasReactMotion, parseEmittedDom as parseReactDom } from './adapters/react/test-harness.ts';
import { parseEmittedFlutter, hasStyle as hasFlutterStyle, hasWire as hasFlutterWire, hasMotion as hasFlutterMotion } from './adapters/flutter/test-harness.ts';

test('Dual target round trip: one document emits React and Flutter matching edits', () => {
  const source = readFileSync(new URL('./adapters/react/fixtures/page.tsx', import.meta.url), 'utf-8');
  const result = roundTripPage(source);
  
  assert.equal(result.refusals.length, 0, 'Import should have no refusals');
  
  const state = foldEvents(result.log);
  
  const reactFiles = emitReactFiles(state, 'react/root');
  const flutterFiles = emitFlutterFiles(state, 'react/root');
  
  assert.equal(reactFiles.length > 0, true);
  assert.equal(flutterFiles.length > 0, true);
  
  const reactDom = parseReactDom(reactFiles);
  const flutterDom = parseEmittedFlutter(flutterFiles);
  const edits = result.edits;
  
  // React Assertions
  assert.ok(hasReactStyle(reactDom, edits.dragPath, { left: edits.dragX, top: edits.dragY }));
  assert.ok(hasReactWire(reactDom, edits.wireFrom, edits.wireTo));
  assert.ok(hasReactMotion(reactDom, edits.motionTarget, edits.motionStart, edits.motionEnd, edits.motionDuration));
  
  // Flutter Assertions
  assert.ok(hasFlutterStyle(flutterDom, edits.dragPath, { left: edits.dragX, top: edits.dragY }));
  assert.ok(hasFlutterWire(flutterDom, edits.wireFrom, edits.wireTo));
  assert.ok(hasFlutterMotion(flutterDom, edits.motionTarget, edits.motionStart, edits.motionEnd, edits.motionDuration));
});

test('Grammar Validation: validateOpAgainstState and RefusalError in HistoryEngine', () => {
  const state = {
    "a": { "x": 7 },
    "expr/clock": { "kind": 3 },
    "expr/call/add": { "kind": 2, "op": 0 },
    "expr/call/add/0": { "kind": 0, "value": 3 },
    "expr/call/add/1": { "kind": 1, "target:a.x": 1 }
  };

  // 1. Validate a valid op: set x=10
  const validOp = {
    id: "op-valid",
    name: "set:a",
    fwd: { "a": { "x": 10 } },
    inv: { "a": { "x": 7 } },
    from: 0,
    to: 0
  };
  const refusal1 = validateOpAgainstState(state, validOp);
  assert.equal(refusal1, null);

  // 2. Validate an invalid op: empty path
  const invalidOp = {
    id: "op-invalid",
    name: "set:empty",
    fwd: { "": { "x": 10 } },
    inv: { "": { "x": null } },
    from: 0,
    to: 0
  };
  const refusal2 = validateOpAgainstState(state, invalidOp);
  assert.ok(refusal2);
  assert.equal(refusal2!.rule, "empty_path");

  // 3. Verify HistoryEngine throws RefusalError on invalid commit
  const hist = new HistoryEngine();
  // Valid commit succeeds
  hist.commit("step1", validOp);

  // Invalid commit throws RefusalError
  assert.throws(() => {
    hist.commit("step2", invalidOp);
  }, (err: any) => {
    assert.ok(err instanceof RefusalError);
    assert.equal(err.refusal.rule, "empty_path");
    return true;
  });

  // Verify that state did not apply the invalid op (byte-neutrality)
  assert.deepEqual(hist.state(), {
    "a": { "x": 10 }
  });

  hist.free();
});

test('Golem: propose and mock tape fallback', async () => {
  const { propose, MOCK_TAPE } = await import('./golem/index.ts');

  // 1. Calling propose for "a counter with one button that adds one" returns a valid op
  const op = await propose("a counter with one button that adds one", {});
  assert.equal(op.name, "golem");
  assert.ok(op.id.length > 0);

  // 2. Validate the proposed op against empty state
  const refusal = validateOpAgainstState({}, op);
  assert.equal(refusal, null);

  // 3. Applying it reproduces the exact mock state
  const applied = applyOpToState({}, op);
  assert.deepEqual(applied, MOCK_TAPE["a counter with one button that adds one"]);
});

test('Clock: state evaluation and motion tracks filtering', () => {
  const state: State = {
    "box-1": { "x": 10, "y": 20, "w": 100, "h": 50 },
    "box-2": { "x": 50, "y": 60, "w": 100, "h": 50 },
    "expr/clock": { "kind": 3, "value": 0 },
    "motion:box-1.x": { "active": 1, "start": 10, "end": 110, "duration": 500 },
    "wire:box-1.x->box-2.x": { "active": 1 }
  };

  // 1. Verify getAnimTracks returns exactly the motion-carrying properties
  const tracks = getAnimTracks(state);
  assert.equal(tracks.length, 2);
  assert.deepEqual(tracks[0], { path: "box-1", field: "x", duration: 500 });
  assert.deepEqual(tracks[1], { path: "box-2", field: "x", duration: 500 });

  // 2. Verify evaluateState resolves properties correctly at different clock values
  const stateAt0 = evaluateState(state, 0);
  assert.equal(stateAt0["box-1"]!["x"], 10);
  assert.equal(stateAt0["box-2"]!["x"], 10);
  assert.equal(stateAt0["box-1"]!["y"], 20); // Unchanged

  const stateAt250 = evaluateState(state, 250);
  assert.equal(stateAt250["box-1"]!["x"], 60); // 10 + 100 * 250 / 500 = 60
  assert.equal(stateAt250["box-2"]!["x"], 60); // Follows box-1.x via wire

  const stateAt500 = evaluateState(state, 500);
  assert.equal(stateAt500["box-1"]!["x"], 110);
  assert.equal(stateAt500["box-2"]!["x"], 110);

  const stateAt1000 = evaluateState(state, 1000); // Clamped to duration
  assert.equal(stateAt1000["box-1"]!["x"], 110);
  assert.equal(stateAt1000["box-2"]!["x"], 110);
});




