//! apps/rung-11/eval.ts — the per-lane eval suite (spec: the first suite is
//! the design-system token rules, machine-checkable). A rule without a
//! mechanical check is not a rule — it refuses by name. Findings are typed:
//! rule, path, severity, and an offered fix op set; a finding that cannot
//! be expressed as typed ops never leaves the suite (it cannot be built:
//! every finding carries a fix or a null that means "no fix offered").

import { DARK_COLOR as COLOR, TYPE, SPACING, RADIUS, MOTION } from '../../ts/design/tokens.ts';
import type { Refusal, State } from '../../ts/index.ts';
import type { Op } from '../../ts/index.ts';

export type Severity = 'error' | 'warn';

export interface FixOps {
  readonly fwd: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  readonly inv: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
}

export interface Finding {
  readonly rule: string;
  readonly path: string;
  readonly severity: Severity | 'warning';
  /** The offered fix: a bare repair map (fwd/inv) or a full typed op;
   *  null when the review offers none. */
  readonly fix: (Op | FixOps) | null;
}

export interface EvalRule {
  readonly id: string;
  readonly severity: Severity;
  readonly check: (state: State) => readonly Finding[];
}

/** The frozen design-system token scales, as sets of allowed integers. */
const SPACING_SET = new Set(Object.values(SPACING));
const TYPE_SET = new Set(Object.values(TYPE));
const RADIUS_SET = new Set(Object.values(RADIUS));
const MOTION_SET = new Set(Object.values(MOTION));
const COLOR_SET: Set<number> = new Set(Object.values(COLOR));

/** Which fields a rule owns. A field is checked by exactly one rule; a
 *  field that no rule owns is out of the suite's reach. */
const SPACING_FIELDS = new Set(['gap', 'pad', 'inset_l', 'inset_r', 'inset_t', 'inset_b', 'margin']);
const TYPE_FIELDS = new Set(['size']);
const RADIUS_FIELDS = new Set(['radius']);
const MOTION_FIELDS = new Set(['duration']);
const COLOR_FIELDS = new Set(['color']);

function nearest(value: number, allowed: readonly number[]): number {
  return allowed.reduce((best, candidate) => (Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best));
}

function finding(rule: string, path: string, severity: Severity, field: string, value: number, allowed: readonly number[]): Finding {
  return {
    rule,
    path,
    severity,
    fix: {
      fwd: { [path]: { [field]: nearest(value, allowed) } },
      inv: { [path]: { [field]: value } },
    },
  };
}

function tokenRule(
  id: string,
  severity: Severity,
  fields: ReadonlySet<string>,
  allowed: readonly number[],
  allowedSet: ReadonlySet<number>,
): EvalRule {
  return {
    id,
    severity,
    check: (state) => {
      const findings: Finding[] = [];
      for (const [path, record] of Object.entries(state)) {
        for (const [field, value] of Object.entries(record)) {
          if (fields.has(field) && value !== null && !allowedSet.has(value)) {
            findings.push(finding(id, path, severity, field, value, allowed));
          }
        }
      }
      return findings;
    },
  };
}

/** The frozen suite, in rule-index order (the index is the log's rule id). */
export const RULES: readonly EvalRule[] = [
  tokenRule('token_spacing', 'error', SPACING_FIELDS, Object.values(SPACING), SPACING_SET),
  tokenRule('token_type', 'error', TYPE_FIELDS, Object.values(TYPE), TYPE_SET),
  tokenRule('token_radius', 'error', RADIUS_FIELDS, Object.values(RADIUS), RADIUS_SET),
  tokenRule('token_motion', 'warn', MOTION_FIELDS, Object.values(MOTION), MOTION_SET),
  tokenRule('token_color', 'error', COLOR_FIELDS, Object.values(COLOR), COLOR_SET),
];

export function ruleById(id: string): EvalRule | null {
  return RULES.find((rule) => rule.id === id) ?? null;
}

/** Runs the whole suite over a state; every rule is mechanical by
 *  construction (the registry refuses unmechanical rules). */
export function runSuite(state: State): { readonly findings: readonly Finding[] } {
  const findings: Finding[] = [];
  for (const rule of RULES) {
    findings.push(...rule.check(state));
  }
  return { findings };
}

/** The boundary parser: an untyped rule set in, a registered rule out — or
 *  a named refusal. A rule without a mechanical check is not a rule. */
export function parseRuleSet(
  raw: ReadonlyArray<{ readonly id?: unknown; readonly severity?: unknown; readonly check?: unknown }>,
): { readonly refusal: Refusal | null; readonly rules: readonly EvalRule[] } {
  const rules: EvalRule[] = [];
  for (const [index, entry] of raw.entries()) {
    if (typeof entry.id !== 'string' || entry.id === '') {
      return { refusal: { rule: 'rung11_rule_not_mechanical', path: `rules[${index}].id` }, rules: [] };
    }
    if (entry.severity !== 'error' && entry.severity !== 'warn') {
      return { refusal: { rule: 'rung11_rule_not_mechanical', path: `rules[${index}].severity` }, rules: [] };
    }
    if (typeof entry.check !== 'function') {
      return { refusal: { rule: 'rung11_rule_not_mechanical', path: `rules[${index}].check` }, rules: [] };
    }
    rules.push({ id: entry.id, severity: entry.severity, check: entry.check as EvalRule['check'] });
  }
  return { refusal: null, rules };
}

/** Registers one rule into a suite at runtime — refused unless the rule
 *  carries a mechanical check. The frozen suite is the only shipped suite;
 *  this exists so the refusal is real, not a sentence. */
export function registerRule(rule: EvalRule): void {
  if (typeof rule.check !== 'function') throw new Error('rung11_rule_not_mechanical');
}

/** Maps a finding for the log: rule id -> index, severity -> 0|1. */
export function ruleIndex(id: string): number {
  return RULES.findIndex((rule) => rule.id === id);
}

export function severityIndex(severity: Severity): number {
  return severity === 'error' ? 1 : 0;
}

export type { Op };
