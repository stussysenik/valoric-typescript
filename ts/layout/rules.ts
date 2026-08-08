//! ts/layout/rules.ts — the rules lane's typed read (openspec/changes/rules,
//! task 2, specs/layout-rules/spec.md): a layout rule is document data — a
//! pure expression tree at an expr/layout/* path, evaluated by the core expr
//! engine (eval_at), read here through the typed seam. The solver is the
//! integration lane's reader of this same seam; nothing in this module
//! re-implements the evaluator (rules_second_evaluator — by construction).
//!
//! The refusals, named and byte-neutral (a read changes no log):
//!   rules_layout_unreadable       — the tree at the path does not evaluate
//!   rules_layout_nondeterministic — the tree reads the clock; a layout rule
//!                                   must be a pure function of the document
//!   rules_no_format_break         — the encoded tree round-trips through the
//!                                   canonical serializer (gate-asserted)
//! A malformed tree is never guessed: the refusal is shown, not a value.

import { evalAt } from '../canvas/binding.ts';
import type { State } from '../index.ts';

export const LAYOUT_PREFIX = 'expr/layout/';

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

export interface LayoutRuleRead {
  readonly path: string;
  readonly value: number;
}

export type LayoutRuleResult = { readonly kind: 'value'; readonly value: number } | { readonly kind: 'refusal'; readonly refusal: Refusal };

/** The derivation: every expr/layout/* RULE in the folded state, in path
 *  order — one document, one rule set, no parallel model. A rule is the
 *  tree ROOT at `expr/layout/<id>` (spec: "a layout rule is a document node
 *  at an expr/layout/* path whose body is an encoded expression tree"); the
 *  tree's internal nodes (`expr/layout/<id>/<n>`) are the body, never
 *  standalone rules — the lane's own gate pins one rule per tree. */
export function layoutRules(state: State): readonly { readonly path: string }[] {
  const paths: { path: string }[] = [];
  for (const path of Object.keys(state)) {
    if (!path.startsWith(LAYOUT_PREFIX)) continue;
    const rest = path.slice(LAYOUT_PREFIX.length);
    if (rest === '' || rest.includes('/')) continue;
    paths.push({ path });
  }
  return paths;
}

/** One rule, read through the core: the value, or the named refusal. A
 *  clock-reading tree is refused as nondeterministic — the same rule must
 *  solve the same layout on every clock. */
export function readLayoutRule(state: State, path: string, _clock: number): LayoutRuleResult {
  if (!path.startsWith(LAYOUT_PREFIX)) {
    return { kind: 'refusal', refusal: { rule: 'rules_layout_unreadable', path } };
  }
  const atZero = readEval(state, path, 0);
  if (atZero.kind === 'refusal') return atZero;
  const atOne = readEval(state, path, 1);
  if (atOne.kind === 'refusal') return atOne;
  if (atOne.value !== atZero.value) {
    return { kind: 'refusal', refusal: { rule: 'rules_layout_nondeterministic', path } };
  }
  return { kind: 'value', value: atZero.value };
}

function readEval(state: State, path: string, clock: number): LayoutRuleResult {
  try {
    return { kind: 'value', value: evalAt(state, path, clock) };
  } catch {
    return { kind: 'refusal', refusal: { rule: 'rules_layout_unreadable', path } };
  }
}
