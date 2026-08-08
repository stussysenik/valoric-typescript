//! ts/motion/curves.ts — the motion-curves lane's typed read (openspec/
//! changes/rules, task 3, specs/motion-curves/spec.md): a motion curve is
//! document data — a pure expression tree at an expr/motion/* path with the
//! clock cell as an input, evaluated by the core expr engine (eval_at), read
//! here through the typed seam. The motion evaluator is the integration
//! lane's reader of this same seam; nothing in this module re-implements the
//! evaluator (rules_second_evaluator — by construction).
//!
//! The refusals, named and byte-neutral (a read changes no log):
//!   rules_motion_unreadable       — the tree at the path does not evaluate
//!   rules_motion_nondeterministic — a run that disagrees across
//!                                   native/wasm32 (the core determinism
//!                                   gate; the reader re-checks the same
//!                                   inputs give the same output twice)
//!   rules_no_format_break         — the encoded tree round-trips through the
//!                                   canonical serializer (gate-asserted)
//! A malformed tree is never guessed: the refusal is shown, not a value.

import { evalAt } from '../canvas/binding.ts';
import type { State } from '../index.ts';

export const MOTION_PREFIX = 'expr/motion/';

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

export type MotionCurveRead = { readonly kind: 'value'; readonly value: number } | { readonly kind: 'refusal'; readonly refusal: Refusal };

/** The derivation: every expr/motion/* node in the folded state, in path
 *  order — one document, one curve set, no parallel model. */
export function motionCurves(state: State): readonly { readonly path: string }[] {
  const paths: { path: string }[] = [];
  for (const path of Object.keys(state)) {
    if (path.startsWith(MOTION_PREFIX)) paths.push({ path });
  }
  return paths;
}

/** One curve, read through the core with the clock as input: the value at
 *  the given clock, or the named refusal. */
export function readMotionCurve(state: State, path: string, clock: number): MotionCurveRead {
  if (!path.startsWith(MOTION_PREFIX)) {
    return { kind: 'refusal', refusal: { rule: 'rules_motion_unreadable', path } };
  }
  const read = readEval(state, path, clock);
  if (read.kind === 'refusal') return read;
  const again = readEval(state, path, clock);
  if (again.kind === 'refusal') return again;
  if (again.value !== read.value) {
    return { kind: 'refusal', refusal: { rule: 'rules_motion_nondeterministic', path } };
  }
  return read;
}

function readEval(state: State, path: string, clock: number): MotionCurveRead {
  try {
    return { kind: 'value', value: evalAt(state, path, clock) };
  } catch {
    return { kind: 'refusal', refusal: { rule: 'rules_motion_unreadable', path } };
  }
}
