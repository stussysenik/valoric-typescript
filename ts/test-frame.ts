//! The hot-reload frame gate (state.json next[6]; FIGMA-VS-VALORIC §4's
//! first falsifier, mechanical leg): the device frame is a pure projection
//! of the log at 320/768/1440px, the live event/op counts are one fact read
//! from the same bytes, and a boundary refusal is named, never clipped. The
//! runner prints HOT GATE OK per criterion plus its NOT PROVEN lines — a
//! green run here never implies a real browser or a visual verdict; those
//! stay the user's serve and judge (CLAUDE.md §9, workspace 9.2 precedent).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { canonicalizeLog, coalesceEvents, foldEvents, initWasm, LogEngine } from './canvas/binding.ts';
import { renderScene } from './canvas/render.ts';
import { liveCounts, projectFrame, projectFrames, VIEWPORTS } from './layout/frame.ts';
import { resolveResponsiveScene, type ResponsiveResult } from './layout/responsive.ts';

/** Two boxes + one constraint record, journaled as three gestures:
 * 9 events, 3 ops. The constraint is the same record at every width. */
function settleBoxes(): { log: LogEngine; canonical: string } {
  const log = new LogEngine();
  log.append(0, 'human', 'mark_open', 'box/card', {});
  log.append(1, 'human', 'set', 'box/card', { x: 700, y: 24, w: 420, h: 240 });
  log.append(2, 'human', 'mark_close', 'box/card', {});
  log.append(3, 'human', 'mark_open', 'box/plain', {});
  log.append(4, 'human', 'set', 'box/plain', { x: 0, y: 0, w: 50, h: 50 });
  log.append(5, 'human', 'mark_close', 'box/plain', {});
  log.append(6, 'human', 'mark_open', 'layout:box/card', {});
  log.append(7, 'human', 'set', 'layout:box/card', { min_w: 280, max_w: 720, inset_l: 16, inset_r: 16 });
  log.append(8, 'human', 'mark_close', 'layout:box/card', {});
  return { log, canonical: log.events() };
}

/** A committed drag: one more gesture on the same document (12 events, 4 ops). */
function dragCard(log: LogEngine): void {
  log.append(9, 'human', 'mark_open', 'box/card', {});
  log.append(10, 'human', 'set', 'box/card', { x: 200 });
  log.append(11, 'human', 'mark_close', 'box/card', {});
}

const boxes = (frame: ResponsiveResult): unknown => (frame.kind === 'ok' ? frame.scene.boxes : frame);

test('HOT GATE: the frame is a pure projection — same log, same bytes, every call', async () => {
  await initWasm();
  const { log, canonical } = settleBoxes();
  const a = projectFrames(canonical);
  const b = projectFrames(canonical);
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  log.free();
  console.log('HOT GATE OK  pure projection (one log, byte-deterministic at 320/768/1440)');
});

test('HOT GATE: settle = append — a committed drag re-folds and re-renders in the same breath at all three widths', async () => {
  await initWasm();
  const { log, canonical } = settleBoxes();
  assert.deepEqual(projectFrames(canonical).counts, { events: 9, ops: 3 });
  dragCard(log);
  const after = projectFrames(log.events());
  assert.deepEqual(after.counts, { events: 12, ops: 4 });
  // One log, three projections: at 320 the constraint dominates (the drag is
  // clamped to the 288px content width), at 768 and 1440 the drag lands.
  assert.deepEqual(boxes(after.frames[0]!), [
    { path: 'box/card', x: 16, y: 24, w: 288, h: 240 },
    { path: 'box/plain', x: 0, y: 0, w: 50, h: 50 },
  ]);
  assert.deepEqual(boxes(after.frames[1]!), [
    { path: 'box/card', x: 200, y: 24, w: 420, h: 240 },
    { path: 'box/plain', x: 0, y: 0, w: 50, h: 50 },
  ]);
  assert.deepEqual(boxes(after.frames[2]!), [
    { path: 'box/card', x: 200, y: 24, w: 420, h: 240 },
    { path: 'box/plain', x: 0, y: 0, w: 50, h: 50 },
  ]);
  log.free();
  console.log(`HOT GATE OK  settle = append (live readout: ${after.counts.events} events · ${after.counts.ops} ops)`);
});

test('HOT GATE: the live readout is one fact — the counts derive from the log bytes, the face\'s own spellings', async () => {
  await initWasm();
  const { log, canonical } = settleBoxes();
  assert.deepEqual(liveCounts(canonical), {
    events: log.len(),
    ops: coalesceEvents(log.events()).length,
  });
  log.free();
  console.log('HOT GATE OK  live counts are one fact (log.len() events · coalesced ops)');
});

test('HOT GATE: the frame composes the existing pure reads — no second render or fit model', async () => {
  await initWasm();
  const { log, canonical } = settleBoxes();
  const state = foldEvents(canonical);
  for (const width of VIEWPORTS) {
    assert.deepEqual(
      projectFrame(canonical, width),
      resolveResponsiveScene(renderScene(state), state, width),
    );
  }
  log.free();
  console.log('HOT GATE OK  no second model (fold -> render -> resolve composed, never re-implemented)');
});

test('HOT GATE: an unsatisfiable constraint refuses by name at the boundary — never clipped', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(0, 'human', 'mark_open', 'box/card', {});
  log.append(1, 'human', 'set', 'box/card', { x: 0, y: 0, w: 100, h: 100 });
  log.append(2, 'human', 'mark_close', 'box/card', {});
  log.append(3, 'human', 'mark_open', 'layout:box/card', {});
  log.append(4, 'human', 'set', 'layout:box/card', { min_w: 300, inset_l: 20, inset_r: 20 });
  log.append(5, 'human', 'mark_close', 'layout:box/card', {});
  const frames = projectFrames(log.events()).frames;
  assert.deepEqual(frames[0], {
    kind: 'refusal',
    refusal: { rule: 'layout_constraint_unsatisfiable', path: 'layout:box/card' },
  });
  assert.equal(frames[1]!.kind, 'ok');
  assert.equal(frames[2]!.kind, 'ok');
  log.free();
  console.log('HOT GATE OK  refusal named at the boundary (320 refuses, 768/1440 hold)');
});

test('HOT GATE: a malformed constraint refuses with the same name at every width', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(0, 'human', 'mark_open', 'layout:box/card', {});
  log.append(1, 'human', 'set', 'layout:box/card', { min_w: 400, max_w: 300 });
  log.append(2, 'human', 'mark_close', 'layout:box/card', {});
  const frames = projectFrames(log.events()).frames;
  for (const frame of frames) {
    assert.deepEqual(frame, {
      kind: 'refusal',
      refusal: { rule: 'layout_constraint_malformed', path: 'layout:box/card' },
    });
  }
  log.free();
  console.log('HOT GATE OK  malformed constraint refused by name at every width');
});

test('HOT GATE: a reload replays the same bytes to the same frame — canonicalization is idempotent', async () => {
  await initWasm();
  const { log, canonical } = settleBoxes();
  const reloaded = canonicalizeLog(canonical);
  assert.equal(reloaded, canonical);
  assert.deepEqual(projectFrames(reloaded), projectFrames(canonical));
  log.free();
  console.log('HOT GATE OK  reopen replays byte-identically (canonicalize(canonical) === canonical)');
});

test('the gate prints what it did not prove — the browser measure and the visual verdict', () => {
  console.log('NOT PROVEN: a real browser at 320/768/1440px with live event counts — the user serves and judges (FIGMA-VS-VALORIC §4)');
  console.log('NOT PROVEN: visual quality at any width — the user\'s live review is the gate (CLAUDE.md §9)');
});
