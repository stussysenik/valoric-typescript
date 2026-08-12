//! ts/workspace/test-edit-timeline.ts — the timeline editor (edit wave lane 6,
//! openspec/changes/edit/specs/edit-timeline). Red-first: a keyframe placement
//! journals ONE explicit-time op (`t_key` — never the injected clock `t`, T5);
//! the ruler extends to cover it (the `rulerEnd` law); a track adds and
//! removes as one undoable gesture. A keyframe without an explicit time
//! refuses `edit_timeline_missing_time`, a keyframe off the open time axis or
//! on a track with no axis refuses `edit_timeline_bad_time`, and removing a
//! track that still carries keyframes refuses `edit_timeline_has_keyframes` —
//! zero bytes each.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from '../canvas/binding.ts';
import { validateState } from '../index.ts';
import { settleLastOperation } from '../settle.ts';
import { journalOp } from '../journal.ts';
import type { State } from '../index.ts';
import { addTrackOp, keyframeOp, removeTrackOp, timelineEndMs, TIMELINE_REFUSALS, trackKeyframes } from './edit-timeline.ts';
import { renderMotion } from '../motion/index.ts';

/** One live track: motion:box-0.x, duration 500 (the spec's motion at
 * `motion:0` spelling, shell's motion path convention). */
function docWithTrack(): { log: LogEngine; hist: HistoryEngine } {
  const log = new LogEngine();
  const hist = new HistoryEngine();
  log.append(0, 'human', 'mark_open', 'box-0', {});
  log.append(1, 'human', 'set', 'box-0', { x: 0, y: 0, w: 100, h: 50 });
  log.append(2, 'human', 'mark_close', 'box-0', {});
  settleLastOperation(log, hist);
  log.append(3, 'human', 'mark_open', 'motion:box-0.x', {});
  log.append(4, 'human', 'set', 'motion:box-0.x', { active: 1, start: 0, end: 100, duration: 500, at: 0, curve: 0 });
  log.append(5, 'human', 'mark_close', 'motion:box-0.x', {});
  settleLastOperation(log, hist);
  return { log, hist };
}

const TRACK = 'motion:box-0.x';

test('edit-timeline: a keyframe placement journals one explicit-time op; the fold holds it; undo removes it', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();

  const result = keyframeOp(state, TRACK, 250, 90);
  assert.equal(result.kind, 'op', 'a keyframe on a live track is legal');
  if (result.kind !== 'op') return;
  assert.deepEqual(result.op.fwd[TRACK], { t_key: 250, value: 90 }, 'the op carries t_key — never the injected t');
  assert.equal(validateState(state), null, 'the doc is grammar-valid');

  journalOp(log, 'human', result.op);
  settleLastOperation(log, hist);
  const folded = foldEvents(log.events());
  assert.equal(folded[TRACK]?.['t_key'], 250, 'the fold holds the keyframe time');
  assert.equal(folded[TRACK]?.['value'], 90, 'the fold holds the keyframe value');
  assert.deepEqual(trackKeyframes(folded[TRACK] ?? {}), [{ t_key: 250, value: 90 }], 'the motion seam reads the keyframe');

  const undone = hist.undo();
  assert.ok(undone !== null, 'one op, one undo');
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.equal(afterUndo[TRACK]?.['t_key'], undefined, 'undo removes the keyframe');
  log.free();
  hist.free();
});

test('edit-timeline: a keyframe beyond the ruler extends it — the rulerEnd law', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();
  const longTrack: State = { ...state, [TRACK]: { ...state[TRACK]!, duration: 6000 } };
  assert.equal(timelineEndMs(longTrack), 6000, 'the ruler ends at the longest track duration');

  const result = keyframeOp(longTrack, TRACK, 7000, 90);
  assert.equal(result.kind, 'op', 'a keyframe at 7000ms is legal');
  if (result.kind !== 'op') return;
  journalOp(log, 'human', result.op);
  settleLastOperation(log, hist);

  const folded = foldEvents(log.events());
  assert.equal(timelineEndMs(folded), 7000, 'the ruler end becomes 7000ms — a keyframe beyond the ruler extends it');
  log.free();
  hist.free();
});

test('edit-timeline: a keyframe without an explicit time refuses edit_timeline_missing_time — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = keyframeOp(state, TRACK, Number.NaN, 90);
  assert.equal(result.kind, 'refusal', 'a NaN time is not an explicit time');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, TIMELINE_REFUSALS.missingTime, 'edit_timeline_missing_time by name');
  assert.equal(log.len(), eventsBefore, 'a refused keyframe appends zero bytes');
  log.free();
  hist.free();
});

test('edit-timeline: a keyframe off the open time axis refuses edit_timeline_bad_time', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const negative = keyframeOp(state, TRACK, -10, 90);
  assert.equal(negative.kind, 'refusal', 'negative time is off the open axis');
  if (negative.kind !== 'refusal') return;
  assert.equal(negative.refusal.rule, TIMELINE_REFUSALS.badTime, 'edit_timeline_bad_time by name');

  const noTrack = keyframeOp(state, 'motion:box-0.ghost', 100, 90);
  assert.equal(noTrack.kind, 'refusal', 'a track with no time axis refuses');
  if (noTrack.kind !== 'refusal') return;
  assert.equal(noTrack.refusal.rule, TIMELINE_REFUSALS.badTime, 'edit_timeline_bad_time by name');
  assert.equal(log.len(), eventsBefore, 'refused keyframes append zero bytes');
  log.free();
  hist.free();
});

test('edit-timeline: removing a track that still carries keyframes refuses edit_timeline_has_keyframes — zero bytes', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();
  const eventsBefore = log.len();

  const result = keyframeOp(state, TRACK, 250, 90);
  assert.equal(result.kind, 'op');
  if (result.kind !== 'op') return;
  journalOp(log, 'human', result.op);
  settleLastOperation(log, hist);
  const keyframed = foldEvents(log.events());

  const refusal = removeTrackOp(keyframed, TRACK);
  assert.equal(refusal.kind, 'refusal', 'a keyframed track refuses removal');
  if (refusal.kind !== 'refusal') return;
  assert.equal(refusal.refusal.rule, TIMELINE_REFUSALS.hasKeyframes, 'edit_timeline_has_keyframes by name');
  assert.equal(log.len(), eventsBefore + 3, 'the refusal itself appends zero bytes');
  log.free();
  hist.free();
});

test('edit-timeline: an empty track removes; the fold holds no half-node', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();

  const removed = removeTrackOp(state, TRACK);
  assert.equal(removed.kind, 'op', 'an empty track removes');
  if (removed.kind !== 'op') return;
  journalOp(log, 'human', removed.op);
  settleLastOperation(log, hist);

  const afterRemove = foldEvents(log.events());
  assert.equal(afterRemove[TRACK], undefined, 'the removed track folds away — every token removed, no half-node');
  assert.equal(renderMotion(afterRemove).length, 0, 'the motion seam reads no live track');

  const undone = hist.undo();
  assert.ok(undone !== null);
  if (undone) journalOp(log, 'human', undone);
  const afterUndo = foldEvents(log.events());
  assert.equal(renderMotion(afterUndo).length, 1, 'undo restores the track');
  log.free();
  hist.free();
});

test('edit-timeline: adding a track is one insert op the fold materializes', async () => {
  await initWasm();
  const { log, hist } = docWithTrack();
  const state: State = hist.state();

  const op = addTrackOp(state, 'box-0.y', 0, 100, 400, 0, 1);
  journalOp(log, 'human', op);
  settleLastOperation(log, hist);

  const folded = foldEvents(log.events());
  const tracks = renderMotion(folded);
  assert.equal(tracks.length, 2, 'the second track materializes');
  assert.ok(tracks.some((t) => t.path === 'motion:box-0.y'), 'the fold holds the new track');
  log.free();
  hist.free();
});
