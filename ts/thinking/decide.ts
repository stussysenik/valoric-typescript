//! The thinking stack (T49): decision frameworks as pure, deterministic,
//! positive-space functions — the mechanical half of the
//! thinking-frameworks skill. Inputs are parsed at the boundary
//! (`parseDecision`), every function is total (no throws, no undefined), and
//! every date-sensitive function takes `today` explicitly so the gate runs
//! byte-identical forever. The frameworks are the Farnam Street canon
//! (inversion, second-order, premortem, expected value, regret minimization,
//! opportunity cost, calibrated confidence, first principles) plus the
//! recency read — rules vs information vs stale information.

export type Reversibility = 'reversible' | 'one-way';
export type Stakes = 'low' | 'medium' | 'high';
export type Refusal =
  | 'thinking_empty_statement'
  | 'thinking_confidence_out_of_range'
  | 'thinking_bad_reversibility'
  | 'thinking_ev_probability_sum';

export interface Decision {
  readonly statement: string;
  readonly reversibility: Reversibility;
  readonly stakes: Stakes;
  readonly confidence: number;
  readonly deadline: string | null;
  readonly assumptions: readonly string[];
  readonly alternatives: readonly string[];
}

export interface FactEntry {
  readonly text: string;
  readonly kind: 'rule' | 'information';
  readonly source: string;
  readonly recordedAt: string;
  readonly halfLifeDays: number | null;
}

export type Parsed = Decision | { readonly refusal: Refusal };

/** Parse at the boundary: a decision that cannot be stated is not a decision. */
export function parseDecision(input: unknown): Parsed {
  if (typeof input !== 'object' || input === null) return { refusal: 'thinking_empty_statement' };
  const d = input as Record<string, unknown>;
  if (typeof d.statement !== 'string' || d.statement.trim() === '') return { refusal: 'thinking_empty_statement' };
  if (typeof d.confidence !== 'number' || !Number.isInteger(d.confidence) || d.confidence < 0 || d.confidence > 100) {
    return { refusal: 'thinking_confidence_out_of_range' };
  }
  if (d.reversibility !== 'reversible' && d.reversibility !== 'one-way') return { refusal: 'thinking_bad_reversibility' };
  const stakes = d.stakes === 'high' || d.stakes === 'medium' ? d.stakes : 'low';
  return {
    statement: d.statement,
    reversibility: d.reversibility,
    stakes,
    confidence: d.confidence,
    deadline: typeof d.deadline === 'string' ? d.deadline : null,
    assumptions: Array.isArray(d.assumptions) ? d.assumptions.filter((a): a is string => typeof a === 'string') : [],
    alternatives: Array.isArray(d.alternatives) ? d.alternatives.filter((a): a is string => typeof a === 'string') : [],
  };
}

export interface FailureMode {
  readonly name: string;
  readonly safeguard: string;
}

/** Inversion: state what would guarantee failure, then refuse it by name. */
export function inversion(d: Decision): { readonly failureModes: readonly FailureMode[] } {
  const base: readonly FailureMode[] = [
    { name: 'the claim ships unmeasured', safeguard: 'run the cumulative gate before any publish' },
    { name: 'the face is never judged', safeguard: 'a verdict is recorded or the launch line stays NOT PROVEN' },
    { name: 'the format drifts silently', safeguard: 'every canonical change is a recorded delta' },
  ];
  const modes = d.reversibility === 'one-way' && d.stakes !== 'low'
    ? [...base, { name: 'the one-way door is walked without a reversal cost', safeguard: 'name the reversal cost in the DECISIONS entry' }]
    : base;
  return { failureModes: modes };
}

export interface SecondOrderView {
  readonly immediate: readonly string[];
  readonly downstream: readonly string[];
  readonly surprise: string;
}

/** Second-order thinking: consequences of consequences, named, not felt. */
export function secondOrder(d: Decision): SecondOrderView {
  return {
    immediate: ['the change lands or is refused', 'a gate result is journaled'],
    downstream: ['the next slice starts from this slice\'s state', 'unwired legs print NOT PROVEN, never silence'],
    surprise: `the cost nobody budgets: ${d.alternatives.length} alternatives unbuilt while "${d.statement}" is spent`,
  };
}

export interface Premortem {
  readonly obituary: string;
  readonly causes: readonly string[];
}

/** Premortem: the decision already failed; write the obituary, name the causes. */
export function premortem(d: Decision): Premortem {
  return {
    obituary: `"${d.statement}" died quietly: the gates were green and nothing shipped`,
    causes: [
      'the user verdict was assumed, never recorded',
      'the last mile (deploy, serve, judge) had no lane owner',
      'a dependency was warmed instead of a friction removed',
    ],
  };
}

export interface EvRow {
  readonly outcome: string;
  readonly probability: number;
  readonly value: number;
}

export type EvResult = { readonly ev: number; readonly verdict: 'pursue' | 'skip' | 'test' } | { readonly refusal: Refusal };

/** Expected value on integer math: probabilities sum to 100 or the row is refused. */
export function expectedValue(rows: readonly EvRow[]): EvResult {
  const sum = rows.reduce((acc, r) => acc + r.probability, 0);
  if (sum !== 100) return { refusal: 'thinking_ev_probability_sum' };
  const ev = Math.round(rows.reduce((acc, r) => acc + (r.probability * r.value) / 100, 0));
  const verdict: 'pursue' | 'skip' | 'test' = ev > 0 ? 'pursue' : ev < 0 ? 'skip' : 'test';
  return { ev, verdict };
}

export interface RegretView {
  readonly atEighty: string;
  readonly verdict: string;
}

/** Regret minimization: which act do you wish you had taken, at eighty. */
export function regretMinimization(d: Decision): RegretView {
  const ship = `you wish you had shipped "${d.statement}" even though it was imperfect`;
  const skip = `you wish you had not spent the velocity on "${d.statement}"`;
  const verdict = d.reversibility === 'one-way' && d.confidence < 70 ? skip : ship;
  return { atEighty: d.statement, verdict };
}

export interface CostView {
  readonly sacrificed: string;
  readonly velocityDays: number;
  readonly verdict: string;
}

/** Opportunity cost: what this decision spends, in days, off the next ten changes. */
export function opportunityCost(d: Decision, sacrifice: string, velocityDays: number): CostView {
  return {
    sacrificed: sacrifice,
    velocityDays,
    verdict: `"${d.statement}" costs ${velocityDays} days that ${sacrifice} does not get; the moat is velocity`,
  };
}

export interface Calibration {
  readonly claim: string;
  readonly probability: number;
  readonly evidence: readonly string[];
  readonly updates: readonly string[];
}

/** Calibrated confidence: a claim, a probability, the evidence, and the updates that would move it. */
export function calibrate(d: Decision, claim: string, probability: number): Calibration {
  const clamped = Math.min(100, Math.max(0, Math.round(probability)));
  const evidence = d.confidence >= 70
    ? ['the cumulative gate ran green on a settled tree']
    : ['the claim is ahead of its gates; journal the verdict before it counts'];
  return {
    claim,
    probability: clamped,
    evidence,
    updates: d.assumptions.map((a) => `if "${a}" is falsified, drop ${Math.max(5, Math.round(clamped / d.assumptions.length))}`),
  };
}

export interface FirstPrinciplesView {
  readonly decomposition: readonly string[];
  readonly rebuilt: string;
}

/** First principles: decompose to the fundamentals, then rebuild the claim from them. */
export function firstPrinciples(d: Decision, fundamentals: readonly string[]): FirstPrinciplesView {
  const rebuilt = `"${d.statement}" rebuilt from: ${fundamentals.join(' + ')}`;
  return { decomposition: fundamentals, rebuilt };
}

export interface RecencyReport {
  readonly rules: readonly FactEntry[];
  readonly fresh: readonly FactEntry[];
  readonly stale: readonly FactEntry[];
}

/** The recency read: rules never decay; information has a half-life; stale information is not evidence. */
export function recencyCheck(entries: readonly FactEntry[], today: string): RecencyReport {
  const rules: FactEntry[] = [];
  const fresh: FactEntry[] = [];
  const stale: FactEntry[] = [];
  const now = Date.parse(today);
  for (const e of entries) {
    if (e.kind === 'rule' || e.halfLifeDays === null) {
      rules.push(e);
    } else {
      const ageDays = Math.round((now - Date.parse(e.recordedAt)) / 86400000);
      (ageDays > e.halfLifeDays ? stale : fresh).push(e);
    }
  }
  return { rules, fresh, stale };
}
