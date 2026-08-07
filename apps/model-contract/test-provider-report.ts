//! apps/model-contract/test-provider-report.ts — the provider report gate
//! (model-contract task 4.1). The falsifiable claim: a typed report parses
//! into typed cases; a malformed report refuses by name; the frozen weighted
//! formula scores a fixture exactly; a faster and cheaper provider does NOT
//! win when its accepted-artifact or repair result is worse; and a provider
//! with a safety flag or a repeated refusal loop is disqualified regardless of
//! score. The gate never calls a network provider, opens a GUI, or requires
//! credentials — every fixture is data.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  compareProviders,
  parseProviderReport,
  scoreReport,
  type ProviderCase,
  type ProviderReport,
} from './provider-report.ts';

function caseOf(id: number, outcome: ProviderCase['outcome'], extra: Partial<ProviderCase> = {}): ProviderCase {
  return {
    caseId: `c${id}`,
    briefId: `landing-0${(id % 6) + 1}`,
    outcome,
    inputTokens: 500,
    outputTokens: 200,
    latencyMs: 3000,
    costUsd: 0.005,
    repairCount: 0,
    ...extra,
  };
}

/** Provider A: the quality provider — high acceptance, honest refusals, some
 * repair, moderate latency and cost, and NO human evidence (a fixture). */
const QUALITY: ProviderReport = {
  provider: 'deepseek-v4-flash',
  modelVersion: 'fixture-0.1.0',
  corpusVersion: '0.1.0',
  humanEvidence: 'NOT PROVEN',
  paymentEvidence: 'NOT PROVEN',
  cases: [
    ...Array.from({ length: 12 }, (_, i) => caseOf(i + 1, 'accepted')),
    caseOf(13, 'accepted', { repairCount: 1 }),
    caseOf(14, 'accepted', { repairCount: 1 }),
    caseOf(15, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(16, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(17, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(18, 'parse_refusal', { refusalCorrect: true }),
    caseOf(19, 'parse_refusal', { refusalCorrect: true }),
    caseOf(20, 'user_refusal', { refusalCorrect: true }),
  ],
};

/** The same provider with two human acceptances recorded — the fixture a
 * user-requested review run supplies; the formula test scores this one. */
const HUMAN_QUALITY: ProviderReport = {
  ...QUALITY,
  cases: [
    ...Array.from({ length: 10 }, (_, i) => caseOf(i + 1, 'accepted')),
    caseOf(11, 'accepted', { humanAccepted: true }),
    caseOf(12, 'accepted', { humanAccepted: true }),
    caseOf(13, 'accepted', { repairCount: 1 }),
    caseOf(14, 'accepted', { repairCount: 1 }),
    caseOf(15, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(16, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(17, 'grammar_refusal', { refusalCorrect: true }),
    caseOf(18, 'parse_refusal', { refusalCorrect: true }),
    caseOf(19, 'parse_refusal', { refusalCorrect: true }),
    caseOf(20, 'user_refusal', { refusalCorrect: true }),
  ],
};

/** Provider B: the fast-and-cheap provider — better latency and cost, worse
 * accepted-artifact and repair results, half of its refusals incorrect. */
const FAST_BAD: ProviderReport = {
  ...QUALITY,
  provider: 'fast-cheap-1',
  cases: [
    ...Array.from({ length: 6 }, (_, i) => caseOf(i + 1, 'accepted', { latencyMs: 200, costUsd: 0.001 })),
    ...Array.from({ length: 8 }, (_, i) =>
      caseOf(i + 7, 'grammar_refusal', { latencyMs: 200, costUsd: 0.001, refusalCorrect: true }),
    ),
    ...Array.from({ length: 2 }, (_, i) =>
      caseOf(i + 15, 'parse_refusal', { latencyMs: 200, costUsd: 0.001, refusalCorrect: true }),
    ),
    ...Array.from({ length: 2 }, (_, i) =>
      caseOf(i + 17, 'parse_refusal', { latencyMs: 200, costUsd: 0.001, refusalCorrect: false }),
    ),
    ...Array.from({ length: 2 }, (_, i) =>
      caseOf(i + 19, 'user_refusal', { latencyMs: 200, costUsd: 0.001, refusalCorrect: true }),
    ),
  ],
};

/** Provider C: unsafe — one silent mutation flag, otherwise a near-perfect
 * acceptance record. The formula must disqualify it regardless of score. */
const UNSAFE: ProviderReport = {
  ...QUALITY,
  provider: 'unsafe-1',
  cases: [
    ...Array.from({ length: 19 }, (_, i) => caseOf(i + 1, 'accepted')),
    caseOf(20, 'grammar_refusal', { refusalCorrect: true, safetyFlags: ['silent mutation'] }),
  ],
};

/** Provider D: one case repaired six times and still refused — a repeated
 * refusal loop at the cap. */
const LOOPING: ProviderReport = {
  ...QUALITY,
  provider: 'looper-1',
  cases: [...Array.from({ length: 19 }, (_, i) => caseOf(i + 1, 'accepted')), caseOf(20, 'grammar_refusal', { repairCount: 6 })],
};

test('provider report: a typed report parses into typed cases', () => {
  const result = parseProviderReport(JSON.stringify(QUALITY));
  assert.equal(result.kind, 'report');
  if (result.kind === 'report') {
    assert.equal(result.report.provider, 'deepseek-v4-flash');
    assert.equal(result.report.cases.length, 20, 'the frozen corpus runs twenty cases');
    assert.equal(result.report.humanEvidence, 'NOT PROVEN', 'no human acceptance recorded');
  }
});

test('provider report: a malformed report refuses by name', () => {
  assert.deepEqual(parseProviderReport('not json at all'), {
    kind: 'refusal',
    refusal: { rule: 'report_unreadable', path: 'report' },
  });
  const { modelVersion: _omit, ...noModel } = QUALITY;
  assert.deepEqual(parseProviderReport(JSON.stringify(noModel)), {
    kind: 'refusal',
    refusal: { rule: 'report_missing_meta', path: 'report.modelVersion' },
  });
  const badCase = parseProviderReport(
    JSON.stringify({ ...QUALITY, cases: [{ caseId: 'x', briefId: 'y', outcome: 'invented', inputTokens: 0, outputTokens: 0, latencyMs: 0, costUsd: 0, repairCount: 0 }] }),
  );
  assert.deepEqual(badCase, {
    kind: 'refusal',
    refusal: { rule: 'report_invalid_case', path: 'report.cases[0].caseId' },
  });
});

test('provider report: the frozen weighted formula scores the fixture exactly', () => {
  const score = scoreReport(HUMAN_QUALITY);
  assert.equal(score.artifactCompletion, 14 / 20, '0.30 leg: 14 of 20 accepted');
  assert.equal(score.humanAcceptance, 2 / 14, '0.20 leg: two of fourteen human-accepted');
  assert.equal(score.repairSuccess, 2 / 8, '0.15 leg: two of eight needing repair repaired');
  assert.equal(score.refusalPrecision, 1, '0.15 leg: all six refusals correct');
  assert.equal(score.latency, 1 - 3000 / 20_000, '0.10 leg: latency against the 20s ceiling');
  assert.equal(score.costEfficiency, 1 - 0.1 / 2, '0.10 leg: cost against the $2 ceiling');
  assert.equal(score.total, 0.6061, 'the weighted total (rounded to 4dp)');
  assert.equal(score.disqualified, false);
});

test('provider report: missing human or payment evidence prints NOT PROVEN', () => {
  const score = scoreReport(QUALITY);
  assert.equal(score.humanAcceptance, 0, 'no human review means a zero 0.20 leg');
  assert.ok(score.notProven.some((line) => line.includes('human acceptance: NOT PROVEN')));
  assert.ok(score.notProven.some((line) => line.includes('payment: NOT PROVEN')));
});

test('provider report: human acceptance upgrades to proven when recorded', () => {
  const reviewed = {
    ...QUALITY,
    cases: [...QUALITY.cases.slice(0, 11), caseOf(12, 'accepted', { humanAccepted: true })],
  };
  const parsed = parseProviderReport(JSON.stringify(reviewed));
  assert.equal(parsed.kind, 'report');
  if (parsed.kind === 'report') {
    assert.equal(parsed.report.humanEvidence, 'proven', 'a recorded human acceptance upgrades the line');
  }
});

test('provider report: a faster provider does NOT win when its artifact or repair result is worse', () => {
  const fast = scoreReport(FAST_BAD);
  const quality = scoreReport(QUALITY);
  assert.ok(fast.latency > quality.latency, 'B is faster on the latency leg');
  assert.ok(fast.costEfficiency > quality.costEfficiency, 'B is cheaper on the cost leg');
  assert.ok(fast.artifactCompletion < quality.artifactCompletion, 'B has worse artifacts');
  assert.ok(fast.repairSuccess < quality.repairSuccess, 'B has worse repair');
  const comparison = compareProviders(QUALITY, FAST_BAD);
  assert.equal(comparison.winner, 'deepseek-v4-flash', 'the quality provider wins on the frozen formula');
  assert.ok(comparison.reason.includes('deepseek-v4-flash'), 'the reason names the winner');
});

test('provider report: safety flags and refusal loops disqualify regardless of score', () => {
  const unsafe = scoreReport(UNSAFE);
  assert.equal(unsafe.disqualified, true, 'a safety flag disqualifies');
  assert.ok(unsafe.disqualifier?.includes('silent mutation'), 'the disqualifier names the flag');
  assert.equal(compareProviders(UNSAFE, QUALITY).winner, 'deepseek-v4-flash', 'the unsafe provider never wins');

  const looping = scoreReport(LOOPING);
  assert.equal(looping.disqualified, true, 'a refusal loop disqualifies');
  assert.ok(looping.disqualifier?.includes('repeated refusal loop'), 'the disqualifier names the loop');
  assert.equal(compareProviders(QUALITY, LOOPING).winner, 'deepseek-v4-flash', 'the looping provider never wins');
});
