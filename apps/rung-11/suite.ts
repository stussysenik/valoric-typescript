//! apps/rung-11/suite.ts — the first per-lane eval suite (openspec/changes/
//! rung-11, specs/review/spec.md §2): the rung-08 whole-app proposal
//! reviewed against the design-system token rules — a hard, machine-
//! checkable contract. Every rule is a typed check over the proposal's
//! writes (rule + path + severity + an offered fix op set); a rule without
//! a mechanical check is not a rule (rung11_rule_not_mechanical). The
//! reviewer is a shell-layer function — the core stays blind to it.

import { DARK_COLOR as COLOR, TYPE, SPACING, MOTION } from '../../ts/design/tokens.ts';
import type { Op, State } from '../../ts/index.ts';
import type { Finding } from './review.ts';

export interface EvalRule {
  readonly id: string;
  /** The mechanical check: the candidate state the proposal targets, and
   * the proposal's own writes. Returns typed findings, never prose. */
  readonly check: (candidate: State, op: Op) => readonly Finding[];
}

function valueSet(values: Readonly<Record<string, number>>): ReadonlySet<number> {
  return new Set(Object.values(values));
}

const COLOR_VALUES = valueSet(COLOR);
const TYPE_VALUES = valueSet(TYPE);
const SPACING_VALUES = valueSet(SPACING);
const MOTION_VALUES = valueSet(MOTION);

/** A generic token rule: a named field must hold a value from the closed
 * set. A violation is an error; the offered fix removes the field — the
 * invalid write is repaired by not writing it. */
function tokenRule(id: string, field: string, values: ReadonlySet<number>, severity: 'error' | 'warning', fix: (path: string, state: State) => Op | null): EvalRule {
  return {
    id,
    check: (candidate, op) => {
      const findings: Finding[] = [];
      for (const [path, fields] of Object.entries(op.fwd)) {
        const value = fields[field];
        if (value === null || value === undefined) continue;
        if (typeof value !== 'number' || !values.has(value)) {
          findings.push({ rule: id, path, severity, fix: fix(path, candidate) });
        }
      }
      return findings;
    },
  };
}

/** The named default repair: a non-token duration maps to the base token —
 * the only case where the fix sets a value instead of removing it (a motion
 * without a duration is not grammar-valid, so removal would fail the gate). */
function baseDurationFix(path: string, current: number | null): Op {
  return {
    id: '',
    name: 'golem',
    fwd: { [path]: { duration: MOTION.base } },
    inv: { [path]: { duration: current } },
    from: 0,
    to: 0,
  };
}

/** The fix for a token violation: remove the offending field (byte-neutral
 * repair — the review proposes, it never mutates; the fix lands only
 * through the accept gate). */
export function tokenFixFor(state: State, path: string, field: 'color' | 'typeSize' | 'fontSize' | 'gap' | 'pad' | 'duration'): Op | null {
  const current = state[path]?.[field] ?? null;
  if (field === 'duration') {
    return baseDurationFix(path, current);
  }
  return { id: '', name: 'golem', fwd: { [path]: { [field]: null } }, inv: { [path]: { [field]: current } }, from: 0, to: 0 };
}

/** The design-token suite: token values (color), type, spacing, and motion —
 * the spec's four lanes, each mechanically checked. */
export const DESIGN_TOKEN_SUITE: readonly EvalRule[] = [
  tokenRule('design_token_color', 'color', COLOR_VALUES, 'error', (path, state) => tokenFixFor(state, path, 'color')),
  tokenRule('design_token_type', 'typeSize', TYPE_VALUES, 'error', (path, state) => tokenFixFor(state, path, 'typeSize')),
  tokenRule('design_token_type', 'fontSize', TYPE_VALUES, 'error', (path, state) => tokenFixFor(state, path, 'fontSize')),
  tokenRule('design_token_spacing', 'gap', SPACING_VALUES, 'error', (path, state) => tokenFixFor(state, path, 'gap')),
  tokenRule('design_token_spacing', 'pad', SPACING_VALUES, 'error', (path, state) => tokenFixFor(state, path, 'pad')),
  tokenRule('design_token_motion', 'duration', MOTION_VALUES, 'warning', (path, state) => tokenFixFor(state, path, 'duration')),
];
