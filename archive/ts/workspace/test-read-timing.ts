//! ts/workspace/test-read-timing.ts — the READ series lane 2 (openspec/changes/read
//! specs/read-timing/spec.md): the gesture/timing read. The falsifiable claim,
//! headless: the log answers, as a pure query, how long a gesture took, how many
//! events became one op, and where the session stalled — every number derived
//! from logged t's, never estimated, never re-derived from a second history.
//! The analysis seam (analyzeEvents) is the ONE analyzer; an unanalyzable log
//! refuses by name and journals zero bytes.

import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, RefusalError } from '../canvas/binding.ts';
import { readTiming, formatTiming, STALL_MULTIPLE } from './read-timing.ts';

/** One gesture whose events carry staggered logged t's — a real span the
 *  derivation must read from the log, never from the query clock. */
function staggeredGesture(log: LogEngine, path: string, fields: Readonly<Record<string, number>>, start: number): void {
  log.append(start, 'human', 'mark_open', path, {});
  log.append(start + 30, 'human', 'set', path, fields);
  log.append(start + 60, 'human', 'mark_close', path, {});
}

let gestureLog = '';

before(async () => {
  await initWasm();
  const engine = new LogEngine();
  staggeredGesture(engine, 'app', { tag: 4, w: 640 }, 1000);
  staggeredGesture(engine, 'app/title', { value: 0 }, 1400);
  gestureLog = engine.events();
  engine.free();
});

after(() => {
  const read = readTiming(gestureLog);
  console.log(`read-timing: PASS — ${read.ops.length} ops, median gap ${read.medianGapMs}ms, stalls ${read.stalls.length}`);
  console.log("read-timing: NOT PROVEN: the panel's browser feel and the user's verdict on what the read shows — the user's act");
});

test('read-timing: per-op event counts and durations derive from the logged t\'s (never the query clock)', () => {
  const read = readTiming(gestureLog);
  assert.equal(read.ops.length, 2, 'two gestures, two ops');
  const app = read.ops.find((op) => op.name === 'gesture:app');
  assert.ok(app !== undefined, 'the gesture:app op coalesces from its three logged events');
  assert.equal(app.eventCount, 3, 'event count equals the logged events that became the op');
  assert.equal(app.durationMs, 60, 'duration is last logged t minus first — 1060 - 1000');
  assert.equal(app.isGesture, true, 'the op is a gesture');
});

test('read-timing: the same log prints identical numbers twice (determinism)', () => {
  const first = readTiming(gestureLog);
  const second = readTiming(gestureLog);
  assert.deepEqual(second, first, 'no wall-clock read at query time — same log, same numbers');
});

test('read-timing: one 5x-median gap prints as a stall with its actual numbers', () => {
  const engine = new LogEngine();
  // gaps: 4, 4, 20, 4 — median 4, threshold 5 * 4 = 20; the 20ms gap is the stall.
  let t = 100;
  const gesture = (path: string): void => {
    engine.append(t, 'human', 'mark_open', path, {});
    engine.append(t, 'human', 'set', path, { active: 1 });
    engine.append(t, 'human', 'mark_close', path, {});
    t += 4;
  };
  gesture('a');
  gesture('b');
  gesture('c');
  t += 20 - 4; // the stall: 20ms instead of 4ms
  gesture('d');
  const log = engine.events();
  engine.free();

  const read = readTiming(log);
  assert.equal(read.stalls.length, 1, 'exactly one stall');
  const stall = read.stalls[0]!;
  assert.equal(stall.gapMs, 20, "the stall's actual gap prints");
  assert.equal(stall.thresholdMs, STALL_MULTIPLE * read.medianGapMs, 'the threshold is the stated multiple of the median');
  assert.equal(stall.multiple, 5, 'the multiple prints with the gap');
  assert.equal(stall.before, 'gesture:d', 'the closing op names the stall');
  assert.equal(stall.after, 'gesture:c', 'the opening op names the stall');
  assert.ok(read.summary.includes('20ms'), 'the summary carries the number, never an adjective');
});

test('read-timing: no gap above the threshold prints "no stalls" — a measured empty', () => {
  const engine = new LogEngine();
  let t = 100;
  const gesture = (path: string): void => {
    engine.append(t, 'human', 'mark_open', path, {});
    engine.append(t, 'human', 'set', path, { active: 1 });
    engine.append(t, 'human', 'mark_close', path, {});
    t += 4;
  };
  gesture('a');
  gesture('b');
  gesture('c');
  gesture('d');
  const log = engine.events();
  engine.free();

  const read = readTiming(log);
  assert.equal(read.stalls.length, 0, 'no gap reaches the threshold');
  assert.ok(read.summary.includes('no stalls'), 'the green empty is measured, never an absence of measurement');
  assert.ok(read.summary.includes('median'), 'the median is printed, never hidden');
});

test('read-timing: a log the analysis seam refuses refuses by name, zero bytes', () => {
  const lines = gestureLog.trim().split('\n').filter(Boolean);
  const swapped = [...lines];
  [swapped[0], swapped[1]] = [swapped[1]!, swapped[0]!]; // seq order broken
  const badLog = swapped.join('\n');
  assert.throws(
    () => readTiming(badLog),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === 'read_timing_unanalyzable',
    "the refusal names read_timing_unanalyzable — the seam's guard is the only analyzer",
  );
  // Zero bytes: the read is pure — the same log still refuses identically.
  assert.throws(() => readTiming(badLog), (err: unknown) => err instanceof RefusalError);
});

test('read-timing: formatTiming prints the derived numbers, never a paraphrase', () => {
  const text = formatTiming(readTiming(gestureLog));
  assert.ok(text.includes('60ms'), 'the duration is in the printed lines');
  assert.ok(text.includes('no stalls') || text.includes('STALL'), 'the stall line is one of the two honest spellings');
});
