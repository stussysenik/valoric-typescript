//! The thinking stack (T49): decision frameworks as pure, deterministic,
//! positive-space functions — the mechanical half of the
//! thinking-frameworks skill. No wall-clock: every date-sensitive function
//! takes `today` explicitly. The gate is this file: red-first, deterministic,
//! no network.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  parseDecision,
  inversion,
  secondOrder,
  premortem,
  expectedValue,
  regretMinimization,
  opportunityCost,
  calibrate,
  firstPrinciples,
  recencyCheck,
  type Decision,
  type FactEntry,
} from './decide.ts';

const DOOR: Decision = {
  statement: 'ship the day pass on Vercel by Aug 31',
  reversibility: 'one-way',
  stakes: 'high',
  confidence: 60,
  deadline: '2026-08-31',
  assumptions: ['the four loops fold', 'the face is judged'],
  alternatives: ['ship the face on a rung app only'],
};

test('parseDecision: accepts a well-formed decision at the boundary', () => {
  const parsed = parseDecision({ ...DOOR });
  assert.ok(!('refusal' in parsed));
  assert.equal(parsed.statement, DOOR.statement);
  assert.equal(parsed.reversibility, 'one-way');
  assert.equal(parsed.confidence, 60);
});

test('parseDecision: refuses malformed shapes with a named refusal', () => {
  const outOfRange = parseDecision({ ...DOOR, confidence: 101 });
  assert.ok('refusal' in outOfRange);
  assert.equal(outOfRange.refusal, 'thinking_confidence_out_of_range');
  const negative = parseDecision({ ...DOOR, confidence: -1 });
  assert.ok('refusal' in negative);
  assert.equal(negative.refusal, 'thinking_confidence_out_of_range');
  const empty = parseDecision({ ...DOOR, statement: '' });
  assert.ok('refusal' in empty);
  assert.equal(empty.refusal, 'thinking_empty_statement');
  const reversibility = parseDecision({ ...DOOR, reversibility: 'maybe' });
  assert.ok('refusal' in reversibility);
  assert.equal(reversibility.refusal, 'thinking_bad_reversibility');
});

test('inversion: names failure modes and a safeguard for each', () => {
  const out = inversion(DOOR);
  assert.ok(out.failureModes.length >= 2, 'a high-stakes one-way door has failure modes');
  for (const mode of out.failureModes) {
    assert.ok(mode.name.length > 0);
    assert.ok(mode.safeguard.length > 0, 'every failure mode carries a safeguard');
  }
});

test('secondOrder: immediate and downstream consequences stay distinct', () => {
  const out = secondOrder(DOOR);
  assert.ok(out.immediate.length >= 1);
  assert.ok(out.downstream.length >= 1);
  assert.ok(out.surprise.length > 0, 'the surprise line is never empty');
});

test('premortem: the obituary embeds the statement; causes are named', () => {
  const out = premortem(DOOR);
  assert.ok(out.obituary.includes('day pass'));
  assert.ok(out.causes.length >= 2);
});

test('expectedValue: integer math, deterministic verdict by sign', () => {
  const pursue = expectedValue([
    { outcome: 'day pass lives', probability: 80, value: 10 },
    { outcome: 'day pass dies', probability: 20, value: -30 },
  ]);
  assert.ok('ev' in pursue);
  assert.equal(pursue.ev, 2);
  assert.equal(pursue.verdict, 'pursue');

  const skip = expectedValue([
    { outcome: 'lives', probability: 10, value: 10 },
    { outcome: 'dies', probability: 90, value: -30 },
  ]);
  assert.ok('ev' in skip);
  assert.equal(skip.ev, -26);
  assert.equal(skip.verdict, 'skip');

  const evTest = expectedValue([
    { outcome: 'lives', probability: 50, value: 10 },
    { outcome: 'dies', probability: 50, value: -10 },
  ]);
  assert.ok('ev' in evTest);
  assert.equal(evTest.ev, 0);
  assert.equal(evTest.verdict, 'test');
});

test('expectedValue: refuses rows whose probabilities do not sum to 100', () => {
  const out = expectedValue([{ outcome: 'lives', probability: 50, value: 10 }]);
  assert.ok('refusal' in out, 'a refused row names the refusal');
  assert.equal(out.refusal, 'thinking_ev_probability_sum');
});

test('regretMinimization: verdict names the act that minimizes regret at eighty', () => {
  const out = regretMinimization(DOOR);
  assert.ok(out.verdict.includes('ship') || out.verdict.includes('skip'));
  assert.ok(out.atEighty.length > 0);
});

test('opportunityCost: names the sacrifice and the velocity days', () => {
  const out = opportunityCost(DOOR, 'the time-read panel', 14);
  assert.equal(out.velocityDays, 14);
  assert.ok(out.verdict.includes('time-read panel'));
});

test('calibrate: clamps probability and keeps evidence and updates separate', () => {
  const out = calibrate(DOOR, 'the day pass ships', 130);
  assert.equal(out.probability, 100);
  assert.ok(out.evidence.length >= 1);
  assert.equal(out.updates.length, DOOR.assumptions.length);
});

test('firstPrinciples: decomposition returns the fundamentals plus a rebuilt claim', () => {
  const out = firstPrinciples(DOOR, ['one log', 'one face', 'one publish']);
  assert.deepEqual(out.decomposition, ['one log', 'one face', 'one publish']);
  assert.ok(out.rebuilt.includes('one log'));
});

test('recencyCheck: rules never decay, information has a half-life', () => {
  const entries: readonly FactEntry[] = [
    { text: 'D1: TS and Rust only', kind: 'rule', source: 'CLAUDE.md §2', recordedAt: '2026-08-02', halfLifeDays: null },
    { text: 'flutter toolchain absent', kind: 'information', source: 'verify.sh leg', recordedAt: '2026-08-08', halfLifeDays: 7 },
    { text: 'day pass target Aug 31', kind: 'information', source: 'LAUNCH-01', recordedAt: '2026-08-01', halfLifeDays: 10 },
  ];
  const out = recencyCheck(entries, '2026-09-15');
  assert.equal(out.rules.length, 1, 'rules never go stale');
  assert.equal(out.stale.length, 2, 'both pieces of information are past their half-life');
  assert.equal(out.fresh.length, 0);
});

test('recencyCheck: fresh information stays fresh inside its half-life', () => {
  const entries: readonly FactEntry[] = [
    { text: 'verify green', kind: 'information', source: 'run', recordedAt: '2026-09-15', halfLifeDays: 7 },
  ];
  const out = recencyCheck(entries, '2026-09-15');
  assert.equal(out.fresh.length, 1);
  assert.equal(out.stale.length, 0);
});
