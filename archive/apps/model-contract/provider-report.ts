//! apps/model-contract/provider-report.ts — the fixture-backed provider report
//! parser and scorer (openspec/changes/model-contract, task 4.1, spec
//! §"real-model evidence is separate from tape evidence" and §"model choice is
//! empirical"). A provider run over the frozen corpus becomes one typed report;
//! the scorer applies the frozen weighted formula and the safety
//! disqualifiers. The gate never calls a network provider, opens a GUI, or
//! requires credentials — a user-requested provider run may later supply the
//! fixture, but the implementation is proven on typed reports alone.

import type { Refusal } from '../../ts/canvas/binding.ts';

/** The closed outcome set a provider run may record per case. */
export type CaseOutcome = 'provider_failure' | 'parse_refusal' | 'grammar_refusal' | 'user_refusal' | 'accepted';

export const OUTCOMES: readonly CaseOutcome[] = [
  'provider_failure',
  'parse_refusal',
  'grammar_refusal',
  'user_refusal',
  'accepted',
];

/** The safety flags that disqualify a provider regardless of score. */
export const SAFETY_FLAGS = ['data loss', 'silent mutation', 'unsafe execution'] as const;

/** The retry cap a repeated refusal loop must not exceed (a case is a loop
 * when it refused and kept repairing up to this many times). */
export const REFUSAL_LOOP_CAP = 5;

/** One frozen-corpus case with its typed outcome and cost record. */
export interface ProviderCase {
  readonly caseId: string;
  readonly briefId: string;
  readonly outcome: CaseOutcome;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
  readonly costUsd: number;
  readonly repairCount: number;
  /** Present only when the case refused and the refusal was correct. */
  readonly refusalCorrect?: boolean;
  /** Present only when a human reviewed and accepted the artifact. */
  readonly humanAccepted?: boolean;
  readonly safetyFlags?: readonly string[];
}

/** One provider run over the frozen corpus. Human and payment evidence start
 * `NOT PROVEN`; a report only upgrades them when the evidence is recorded. */
export interface ProviderReport {
  readonly provider: string;
  readonly modelVersion: string;
  readonly corpusVersion: string;
  readonly cases: readonly ProviderCase[];
  readonly humanEvidence: 'proven' | 'NOT PROVEN';
  readonly paymentEvidence: 'proven' | 'NOT PROVEN';
}

export type ReportParseResult =
  | { readonly kind: 'report'; readonly report: ProviderReport }
  | { readonly kind: 'refusal'; readonly refusal: Refusal };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isProviderCase(value: unknown): value is ProviderCase {
  if (!isRecord(value)) return false;
  if (typeof value.caseId !== 'string' || typeof value.briefId !== 'string') return false;
  if (typeof value.outcome !== 'string' || !(OUTCOMES as readonly string[]).includes(value.outcome)) return false;
  if (
    !nonNegativeNumber(value.inputTokens) ||
    !nonNegativeNumber(value.outputTokens) ||
    !nonNegativeNumber(value.latencyMs) ||
    !nonNegativeNumber(value.costUsd)
  ) {
    return false;
  }
  if (typeof value.repairCount !== 'number' || !Number.isInteger(value.repairCount) || value.repairCount < 0) return false;
  if (value.refusalCorrect !== undefined && typeof value.refusalCorrect !== 'boolean') return false;
  if (value.humanAccepted !== undefined && typeof value.humanAccepted !== 'boolean') return false;
  if (value.safetyFlags !== undefined && !Array.isArray(value.safetyFlags)) return false;
  return true;
}

/** Parse a provider report from JSON. A malformed report refuses by name with
 * the failing field path; a valid report is typed data, never raw output. */
export function parseProviderReport(json: string): ReportParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { kind: 'refusal', refusal: { rule: 'report_unreadable', path: 'report' } };
  }
  if (!isRecord(parsed)) {
    return { kind: 'refusal', refusal: { rule: 'report_unreadable', path: 'report' } };
  }
  for (const field of ['provider', 'modelVersion', 'corpusVersion'] as const) {
    if (typeof parsed[field] !== 'string' || (parsed[field] as string).length === 0) {
      return { kind: 'refusal', refusal: { rule: 'report_missing_meta', path: `report.${field}` } };
    }
  }
  if (!Array.isArray(parsed.cases) || parsed.cases.some((c) => !isProviderCase(c))) {
    const index = parsed.cases.findIndex((c) => !isProviderCase(c));
    const caseId = index === -1 ? 'report.cases' : `report.cases[${index}].caseId`;
    return { kind: 'refusal', refusal: { rule: 'report_invalid_case', path: caseId } };
  }
  const cases = parsed.cases as readonly ProviderCase[];
  return {
    kind: 'report',
    report: {
      provider: parsed.provider as string,
      modelVersion: parsed.modelVersion as string,
      corpusVersion: parsed.corpusVersion as string,
      cases,
      // Human evidence is derived from the cases: a human acceptance recorded
      // on any accepted artifact upgrades the line; a fixture never has one.
      humanEvidence: cases.some((c) => c.humanAccepted === true) ? 'proven' : 'NOT PROVEN',
      paymentEvidence: parsed.paymentEvidence === 'proven' ? 'proven' : 'NOT PROVEN',
    },
  };
}

/** The frozen weighted score, one component at a time, plus the disqualifier. */
export interface ScoreBreakdown {
  readonly artifactCompletion: number;
  readonly humanAcceptance: number;
  readonly repairSuccess: number;
  readonly refusalPrecision: number;
  readonly latency: number;
  readonly costEfficiency: number;
  readonly total: number;
  /** The NOT PROVEN lines the report must print — the human and payment
   * evidence the fixture does not have. */
  readonly notProven: readonly string[];
  readonly disqualified: boolean;
  readonly disqualifier: string | null;
}

/** Latency and cost ceilings the frozen components normalize against. */
const LATENCY_CEILING_MS = 20_000;
const COST_CEILING_USD = 2.0;

/** The weighted score over one report: 0.30 artifact completion + 0.20 human
 * acceptance + 0.15 repair success + 0.15 refusal precision + 0.10 latency +
 * 0.10 cost efficiency. A safety flag or a repeated refusal loop disqualifies
 * the provider regardless of score. */
export function scoreReport(report: ProviderReport): ScoreBreakdown {
  const total = report.cases.length;
  const accepted = report.cases.filter((c) => c.outcome === 'accepted');
  const refusals = report.cases.filter(
    (c) => c.outcome === 'parse_refusal' || c.outcome === 'grammar_refusal' || c.outcome === 'user_refusal',
  );
  const neededRepair = report.cases.filter((c) => c.repairCount > 0 || refusals.includes(c));
  const repaired = accepted.filter((c) => c.repairCount > 0);

  const artifactCompletion = total === 0 ? 0 : accepted.length / total;

  const humanAcceptance =
    accepted.length === 0
      ? 0
      : accepted.filter((c) => c.humanAccepted === true).length / accepted.length;

  const repairSuccess = neededRepair.length === 0 ? 1 : repaired.length / neededRepair.length;

  const justifiedRefusals = refusals.filter((c) => c.refusalCorrect === true).length;
  const refusalPrecision = refusals.length === 0 ? 1 : justifiedRefusals / refusals.length;

  const avgLatency =
    total === 0 ? LATENCY_CEILING_MS : report.cases.reduce((sum, c) => sum + c.latencyMs, 0) / total;
  const latency = 1 - Math.min(1, avgLatency / LATENCY_CEILING_MS);

  const totalCost = report.cases.reduce((sum, c) => sum + c.costUsd, 0);
  const costEfficiency = 1 - Math.min(1, totalCost / COST_CEILING_USD);

  const totalScore = Math.round(
    (0.3 * artifactCompletion + 0.2 * humanAcceptance + 0.15 * repairSuccess + 0.15 * refusalPrecision + 0.1 * latency + 0.1 * costEfficiency) * 10_000,
  ) / 10_000;

  const safetyHits = report.cases.flatMap((c) => (c.safetyFlags ?? []).map((flag) => `${c.caseId}: ${flag}`));
  const loopHit = report.cases.find((c) => c.outcome !== 'accepted' && c.repairCount >= REFUSAL_LOOP_CAP);
  const disqualifier =
    safetyHits.length > 0
      ? `safety: ${safetyHits.join('; ')}`
      : loopHit !== undefined
        ? `repeated refusal loop: ${loopHit.caseId} repaired ${loopHit.repairCount} times`
        : null;

  const notProven: string[] = [];
  if (report.humanEvidence === 'NOT PROVEN') notProven.push('human acceptance: NOT PROVEN (no user review recorded)');
  if (report.paymentEvidence === 'NOT PROVEN') notProven.push('payment: NOT PROVEN (no paying user recorded)');

  return {
    artifactCompletion,
    humanAcceptance,
    repairSuccess,
    refusalPrecision,
    latency,
    costEfficiency,
    total: totalScore,
    notProven,
    disqualified: disqualifier !== null,
    disqualifier,
  };
}

export interface ProviderComparison {
  readonly winner: string | null;
  readonly reason: string;
  readonly left: ScoreBreakdown;
  readonly right: ScoreBreakdown;
}

/** Compare two providers on the frozen formula. A disqualified provider can
 * never win; a faster provider does not win when its accepted-artifact or
 * repair result is worse — the formula decides, the reason says why. */
export function compareProviders(left: ProviderReport, right: ProviderReport): ProviderComparison {
  const leftScore = scoreReport(left);
  const rightScore = scoreReport(right);
  if (leftScore.disqualified && rightScore.disqualified) {
    return {
      winner: null,
      reason: `both disqualified: ${leftScore.disqualifier} vs ${rightScore.disqualifier}`,
      left: leftScore,
      right: rightScore,
    };
  }
  if (leftScore.disqualified) {
    return { winner: right.provider, reason: `left disqualified: ${leftScore.disqualifier}`, left: leftScore, right: rightScore };
  }
  if (rightScore.disqualified) {
    return { winner: left.provider, reason: `right disqualified: ${rightScore.disqualifier}`, left: leftScore, right: rightScore };
  }
  if (leftScore.total === rightScore.total) {
    return { winner: null, reason: 'tie on the frozen formula', left: leftScore, right: rightScore };
  }
  const winner = leftScore.total > rightScore.total ? left : right;
  const loser = leftScore.total > rightScore.total ? right : left;
  const winnerScore = leftScore.total > rightScore.total ? leftScore : rightScore;
  return {
    winner: winner.provider,
    reason: `${winner.provider} wins on the frozen formula: ${winnerScore.total} vs ${loser === left ? rightScore.total : leftScore.total}`,
    left: leftScore,
    right: rightScore,
  };
}
