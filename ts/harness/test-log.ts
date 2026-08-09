import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { appendEntry, foldLog, nextSeq, type ProcessLogEntry } from './log.ts';

const base: ProcessLogEntry = {
  seq: 1,
  mode: 'build',
  intent: 'status',
  inputs: ['status'],
  outputs: ['phase: 2026-08-09'],
  outcome: { kind: 'gate', exitCode: 0, proof: 'status folded' },
};

test('appends in seq order and leaves the caller log untouched', () => {
  const log: ProcessLogEntry[] = [];
  const r1 = appendEntry(log, base);
  assert.equal(r1.kind, 'appended');
  const r2 = appendEntry(r1.log, {
    ...base,
    seq: 2,
    intent: 'verify',
    inputs: ['verify', 'true'],
    outcome: { kind: 'gate', exitCode: 0, proof: 'true' },
  });
  assert.equal(r2.kind, 'appended');
  assert.equal(log.length, 0);
  assert.equal(r1.log.length, 1);
  assert.equal(r2.log.length, 2);
  assert.deepEqual(
    r2.log.map((e) => e.seq),
    [1, 2],
  );
});

test('a seq collision or rewind refuses with log_readonly and appends nothing', () => {
  const r1 = appendEntry([], base);
  assert.equal(r1.kind, 'appended');
  const rewrite = appendEntry(r1.log, { ...base });
  assert.equal(rewrite.kind, 'refused');
  if (rewrite.kind === 'refused') {
    assert.equal(rewrite.refusal.name, 'log_readonly');
    assert.match(rewrite.refusal.reason, /seq 1/);
  }
  const rewind = appendEntry(r1.log, { ...base, seq: 0 });
  assert.equal(rewind.kind, 'refused');
  if (rewind.kind === 'refused') assert.equal(rewind.refusal.name, 'log_readonly');
  assert.equal(r1.log.length, 1);
});

test('fold is deterministic: the same log folds to the same state', () => {
  const r1 = appendEntry([], base);
  assert.equal(r1.kind, 'appended');
  const r2 = appendEntry(r1.log, {
    ...base,
    seq: 2,
    intent: 'verify',
    inputs: ['verify', 'true'],
    outcome: { kind: 'gate', exitCode: 0, proof: 'true' },
  });
  assert.equal(r2.kind, 'appended');
  const r3 = appendEntry(r2.log, {
    ...base,
    seq: 3,
    intent: 'make it purple',
    outcome: { kind: 'refusal', name: 'intents_unknown', reason: 'not a verb' },
  });
  assert.equal(r3.kind, 'appended');
  const a = foldLog(r3.log);
  const b = foldLog(r3.log);
  assert.deepEqual(a, b);
  assert.equal(a.entries, 3);
  assert.deepEqual(a.gates, { exitZero: 2, nonZero: 0 });
  assert.equal(a.refusals.intents_unknown, 1);
  assert.equal(a.lastIntent, 'make it purple');
});

test('an empty log folds to zeroes', () => {
  const s = foldLog([]);
  assert.equal(s.entries, 0);
  assert.deepEqual(s.gates, { exitZero: 0, nonZero: 0 });
  assert.deepEqual(s.refusals, {
    intents_unknown: 0,
    intents_ambiguous: 0,
    log_readonly: 0,
    mode_unknown: 0,
  });
  assert.equal(s.lastIntent, null);
});

test('nextSeq continues from the last appended seq', () => {
  assert.equal(nextSeq([]), 1);
  const r = appendEntry([], base);
  assert.equal(r.kind, 'appended');
  assert.equal(nextSeq(r.log), 2);
});
