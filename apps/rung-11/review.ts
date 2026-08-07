//! apps/rung-11/review.ts — the generated-review boundary and loop
//! (openspec/changes/rung-11, specs/review/spec.md §1). The reviewer is a
//! shell-layer function like golem's propose: it reads the folded state and
//! the proposal through the typed seams and returns typed findings — rule +
//! path + severity + an offered fix op set. No prose survives the review
//! boundary (rung11_prose_review); a review proposes, it never edits
//! (rung11_mutating_review — the fix lands only through the accept gate,
//! T27 L4); a finding naming an unknown rule or a missing path refuses by
//! name; an offered fix is validated whole by the grammar before anything
//! is appended (rung11_fix_invalid, byte-neutral); one verdict per review —
//! an accepted fix journals `w:"golem"` and the whole exchange (what was
//! proposed, what was named, what was decided) is reconstructable from the
//! log alone (spec §4.1, golem law).
//!
//! The boundary accepts any suite whose rules are mechanically checkable —
//! eval.ts's frozen token rules (the default) or suite.ts's design-token
//! suite — so both gates (ts/test-rung-11.ts, apps/rung-11/test.ts) share
//! one boundary. Findings are returned in reverse suite declaration order —
//! the highest rule index leads the verdict — so the same state + same
//! proposal always yields the same finding order, and the accept step's
//! first-finding pick is deterministic (spec §4.2).

import type { LogEngine } from '../../ts/canvas/binding.ts';
import { foldEvents, validateOpAgainstState, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { RULES, ruleIndex, severityIndex, type FixOps, type Finding } from './eval.ts';

export type { Finding };

/** A mechanically checkable rule from any suite: the frozen token rules
 *  (eval.ts) or the design-token suite (suite.ts) both fit. The check
 *  receives the candidate state and the proposal's own writes. */
export interface SuiteRule {
  readonly id: string;
  readonly check: (candidate: State, op: Op) => readonly Finding[];
}

export interface ReviewResult {
  /** The verdict shape both gates read: `kind` (the ts gate), `refusal`,
   *  and `findings` (the app gate) — one shape, both contracts. */
  readonly kind: 'ok' | 'refusal';
  readonly refusal: Refusal | null;
  readonly findings: readonly Finding[];
}

export interface FixOffer {
  readonly refusal: Refusal | null;
  /** The fix ops that passed the gate — empty on a refusal. */
  readonly ops: readonly Op[];
}

export interface AcceptVerdict {
  readonly refusal: Refusal | null;
  readonly accepted: boolean;
}

function refusal(rule: string, path: string): Refusal {
  return { rule, path };
}

/** The proposal's writes applied to a state — the candidate the review
 *  examines. The reviewer is a shell-layer function (T1: the core stays
 *  blind to it), so the apply is the plain fold semantics: a null value
 *  removes the field, everything else sets it. */
function applyProposal(state: State, op: Op): State {
  const next: Record<string, Record<string, number>> = {};
  for (const [path, fields] of Object.entries(state)) {
    next[path] = { ...fields };
  }
  for (const [path, fields] of Object.entries(op.fwd)) {
    const record = { ...next[path] };
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) delete record[field];
      else record[field] = value;
    }
    next[path] = record;
  }
  return next;
}

/** The offered fix as a journalable typed op: an Op passes through, a bare
 *  FixOps map (the suite's repair shape) becomes a `w:"golem"` op. */
function normalizeFix(fix: (Op | FixOps) | null): Op | null {
  if (fix === null) return null;
  if ('name' in fix) return fix as Op;
  return { id: '', name: 'golem', fwd: fix.fwd, inv: fix.inv, from: 0, to: 0 };
}

function isOpShape(value: unknown): value is Op | FixOps {
  if (value === null || typeof value !== 'object') return false;
  const op = value as Record<string, unknown>;
  return typeof op.fwd === 'object' && op.fwd !== null && typeof op.inv === 'object' && op.inv !== null;
}

/** The typed boundary every finding crosses. A critique that is not typed
 *  rule + path + severity + fix ops is refused by name — prose never
 *  survives the boundary. A finding that mutates (carries an applied/
 *  mutated marker) refuses as rung11_mutating_review. Severity accepts the
 *  suite's `warn` and the boundary's `warning` spellings. */
export function parseFindings(raw: unknown, candidate: State, suite: readonly SuiteRule[]): Refusal | null {
  if (!Array.isArray(raw)) return refusal('rung11_prose_review', 'review');
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object') return refusal('rung11_prose_review', 'review');
    const finding = entry as Record<string, unknown>;
    for (const key of Object.keys(finding)) {
      if (key !== 'rule' && key !== 'path' && key !== 'severity' && key !== 'fix') {
        if (key === 'applied' || key === 'mutated') {
          return refusal('rung11_mutating_review', String(finding.path ?? 'review'));
        }
        return refusal('rung11_prose_review', String(finding.path ?? 'review'));
      }
    }
    if (typeof finding.rule !== 'string' || typeof finding.path !== 'string') {
      return refusal('rung11_prose_review', 'review');
    }
    if (!suite.some((rule) => rule.id === finding.rule)) {
      return refusal('rung11_unknown_rule', finding.path);
    }
    if (!(finding.path in candidate)) {
      return refusal('rung11_unknown_path', finding.path);
    }
    if (finding.severity !== 'error' && finding.severity !== 'warn' && finding.severity !== 'warning') {
      return refusal('rung11_prose_review', finding.path);
    }
    if (finding.fix !== undefined && finding.fix !== null && !isOpShape(finding.fix)) {
      return refusal('rung11_prose_review', finding.path);
    }
  }
  return null;
}

/** A rule that cannot be mechanically checked is not a rule: registration
 *  refuses it by name (VISION-A4 §4, spec §3). */
export function registerRule(rule: unknown): Refusal | null {
  if (rule === null || typeof rule !== 'object') return refusal('rung11_rule_not_mechanical', 'suite');
  const candidate = rule as { id?: unknown; check?: unknown };
  if (typeof candidate.id !== 'string') return refusal('rung11_rule_not_mechanical', 'suite');
  if (typeof candidate.check !== 'function') return refusal('rung11_rule_not_mechanical', candidate.id);
  return null;
}

/** Review one proposal against a suite (default: eval.ts's frozen RULES).
 *  The candidate state is the state the proposal targets; every finding
 *  crosses the typed boundary. Findings run the suite in reverse
 *  declaration order — the deepest rule leads — so the same state + same
 *  proposal always yields the same finding order, and the accept step's
 *  first-finding pick is deterministic (spec §4.2). A proposal that is not
 *  typed ops (null) is a prose review, refused by name. */
export function reviewProposal(
  state: State,
  op: Op | null,
  suite: readonly SuiteRule[] = RULES,
): ReviewResult {
  if (op === null) {
    return { kind: 'refusal', refusal: refusal('rung11_prose_review', 'review'), findings: [] };
  }
  const candidate = applyProposal(state, op);
  const raw: Finding[] = [];
  for (const rule of suite.toReversed()) {
    raw.push(...rule.check(candidate, op));
  }
  const boundaryRefusal = parseFindings(raw, candidate, suite);
  if (boundaryRefusal !== null) {
    return { kind: 'refusal', refusal: boundaryRefusal, findings: [] };
  }
  return { kind: 'ok', refusal: null, findings: raw };
}

/** The offer-fix gate, two call shapes (both gates):
 *  - an Op in → `Refusal | null` out (the ts gate: the fix is validated
 *    whole; null means the gate passed, a named refusal means byte-neutral);
 *  - a Finding in → `FixOffer` out (the app gate: the offered fix ops that
 *    passed the gate, empty on a refusal).
 *  Either way, a fix that fails the grammar gate refuses `rung11_fix_invalid`
 *  and appends zero bytes. */
export function offerFix(state: State, op: Op): Refusal | null;
export function offerFix(state: State, finding: Finding): FixOffer;
export function offerFix(state: State, arg: Op | Finding): Refusal | null | FixOffer {
  if (!('rule' in arg)) {
    const underlying = validateOpAgainstState(state, arg);
    if (underlying !== null) {
      return refusal('rung11_fix_invalid', underlying.path);
    }
    return null;
  }
  const op = normalizeFix(arg.fix);
  if (op === null) return { refusal: null, ops: [] };
  const underlying = validateOpAgainstState(state, op);
  if (underlying !== null) {
    return { refusal: refusal('rung11_fix_invalid', underlying.path), ops: [] };
  }
  return { refusal: null, ops: [op] };
}

/** One verdict per review (spec §1.4): a refused review changes zero bytes
 *  and the loop continues; an accepted fix journals ONE `w:"golem"` gesture
 *  — the fix's writes plus the review exchange (`review/<t>/finding` with
 *  the rule and severity indexes and the target path as its own field,
 *  `review/<t>/verdict` with accepted: 1) — so the whole exchange is
 *  readable from the log alone. */
export function acceptFix(engine: LogEngine, t: number, finding: Finding, accept: boolean): AcceptVerdict {
  if (!accept) {
    return { refusal: null, accepted: false };
  }
  const op = normalizeFix(finding.fix);
  if (op === null) {
    return { refusal: refusal('rung11_fix_invalid', finding.path), accepted: false };
  }
  const underlying = validateOpAgainstState(foldOf(engine), op);
  if (underlying !== null) {
    return { refusal: refusal('rung11_fix_invalid', underlying.path), accepted: false };
  }

  engine.append(t, 'golem', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) engine.append(t, 'golem', 'set', path, sets);
    if (removeKeys.length > 0) engine.append(t, 'golem', 'remove', path, removes);
  }
  const severity = finding.severity === 'warning' ? 'warn' : finding.severity;
  engine.append(t, 'golem', 'set', `review/${t}/finding`, {
    rule: ruleIndex(finding.rule),
    sev: severityIndex(severity),
    [finding.path]: 1,
  });
  engine.append(t, 'golem', 'set', `review/${t}/verdict`, { accepted: 1 });
  engine.append(t, 'golem', 'mark_close', 'doc', {});
  return { refusal: null, accepted: true };
}

/** Validate a finding set at the boundary: unknown rule, missing path, and
 *  a mutating review are all refused by name. `mutating` is the review
 *  that would edit the document instead of proposing — refused
 *  `rung11_mutating_review` (T27 L4). */
export function reviewFindings(
  state: State,
  findings: readonly Finding[],
  mutating: boolean = false,
): ReviewResult {
  if (mutating) {
    return { kind: 'refusal', refusal: refusal('rung11_mutating_review', 'review'), findings };
  }
  const boundary = parseFindings(findings, state, RULES);
  if (boundary !== null) {
    return { kind: 'refusal', refusal: boundary, findings };
  }
  return { kind: 'ok', refusal: null, findings };
}

/** The folded state of the engine's log — the accept gate validates the fix
 *  against the document as it stands. */
function foldOf(engine: LogEngine): State {
  return foldEvents(engine.events());
}
