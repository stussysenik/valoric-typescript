//! test-edit-motion.ts — edit wave lane 7 (edit-motion): the scrubber and
//! speed control. The falsifiable claim (specs/edit-motion/spec.md): the
//! Motion page's toolbar carries a scrubber and a speed control; scrubbing
//! journals one `mark_open..set{t}..mark_close` gesture on the clock cell,
//! and the speed control journals one typed op — both undoable, both
//! refusals by name. The playback state is a projection of the clock cell,
//! never a second timer the fold cannot see.

import { test, before } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from '../canvas/binding.ts';
import { settleLastOperation } from '../settle.ts';
import { CLOCK_PATH, scrub, setSpeed, SPEEDS, REFUSAL_SCRUB_OUT_OF_RANGE, REFUSAL_BAD_SPEED } from './edit-motion.ts';


function clock(log: LogEngine, value: number, speed = 1000): void {
  log.append(0, 'human', 'mark_open', CLOCK_PATH, {});
  log.append(1, 'human', 'set', CLOCK_PATH, { kind: 3, value, speed });
  log.append(2, 'human', 'mark_close', CLOCK_PATH, {});
}

function buildDoc(log: LogEngine, hist: HistoryEngine): void {
  clock(log, 100);
  settleLastOperation(log, hist);
}

function seam(log: LogEngine, hist: HistoryEngine): Parameters<typeof scrub>[1] {
  return {
    append: (kind, path, fields) => log.append(Date.now(), 'human', kind, path, fields),
    settle: () => settleLastOperation(log, hist),
  };
}

function eventsOf(log: LogEngine): string {
  return log.events();
}

let log: LogEngine;
let hist: HistoryEngine;

before(async () => {
  await initWasm();
});

test('edit-motion: a scrub journals one clock gesture — the fold moves the playhead, undo restores', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const refusal = scrub(hist.state(), seam(log, hist), 500, 320);
  assert.equal(refusal, null, 'the scrub lands');
  assert.equal(hist.state()['expr/clock']?.['value'], 320, 'the fold holds the scrubbed time');
  assert.equal(hist.branch().length, 2, 'the scrub is one committed op');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'undo restores the prior clock byte-for-byte');
});

test('edit-motion: a scrub past the timeline end refuses by name, zero bytes', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const logBefore = eventsOf(log);

  const refusal = scrub(hist.state(), seam(log, hist), 500, 600);
  assert.equal(refusal, REFUSAL_SCRUB_OUT_OF_RANGE, 'the refusal names edit_motion_scrub_out_of_range');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');

  const refusal2 = scrub(hist.state(), seam(log, hist), 500, -10);
  assert.equal(refusal2, REFUSAL_SCRUB_OUT_OF_RANGE, 'a scrub before zero refuses too');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');
});

test('edit-motion: a scrub at the end boundary lands', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);

  const refusal = scrub(hist.state(), seam(log, hist), 500, 500);
  assert.equal(refusal, null, 't = the ruler end lands');
  assert.equal(hist.state()['expr/clock']?.['value'], 500, 'the fold holds t=500');
});

test('edit-motion: speed is one typed op on the closed set — undo restores', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const docBefore = JSON.stringify(hist.state());

  const refusal = setSpeed(hist.state(), seam(log, hist), 2000);
  assert.equal(refusal, null, 'the speed lands');
  assert.equal(hist.state()['expr/clock']?.['speed'], 2000, 'the fold holds the speed op');
  assert.equal(hist.branch().length, 2, 'the speed is one committed op');

  hist.undo();
  assert.equal(JSON.stringify(hist.state()), docBefore, 'undo restores the prior speed byte-for-byte');
});

test('edit-motion: a speed outside the closed set refuses by name, zero bytes', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  const logBefore = eventsOf(log);
  const docBefore = JSON.stringify(hist.state());

  const refusal = setSpeed(hist.state(), seam(log, hist), 1500);
  assert.equal(refusal, REFUSAL_BAD_SPEED, 'the refusal names edit_motion_bad_speed');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');
  assert.equal(JSON.stringify(hist.state()), docBefore, 'the document is byte-identical');

  const refusal2 = setSpeed(hist.state(), seam(log, hist), 3);
  assert.equal(refusal2, REFUSAL_BAD_SPEED, 'an off-set integer refuses');
  assert.equal(eventsOf(log), logBefore, 'zero bytes appended');
});

test('edit-motion: the closed speed set is the documented integer scale', () => {
  assert.deepEqual(SPEEDS, [250, 500, 1000, 2000], 'one spelling: integer millis per second (0.25/0.5/1/2x)');
});

test('edit-motion: reload replays byte-identically — scrub and speed are pure folds', () => {
  log = new LogEngine();
  hist = new HistoryEngine();
  buildDoc(log, hist);
  scrub(hist.state(), seam(log, hist), 500, 320);
  setSpeed(hist.state(), seam(log, hist), 2000);

  const logStr = log.events();
  const replay = foldEvents(logStr);
  assert.deepEqual(replay, hist.state(), 'a fresh fold of the log equals the live state');
  const again = foldEvents(logStr);
  assert.equal(JSON.stringify(again), JSON.stringify(replay), 'replay is deterministic');
});
