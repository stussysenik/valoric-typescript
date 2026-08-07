//! apps/launch-demo/compare.ts — the workbench's one comparison vocabulary
//! (lane 25 sweep 6, FINDING 3). Two states are compared two ways, and the
//! choice is a law, not an accident:
//!
//! - `statesEqual` is ORDER-SENSITIVE: two folds of the same canonical log
//!   produced by the same fold engine (state_at vs fold, head vs fold) must
//!   compare byte-exact — key order is deterministic within one engine, and
//!   a key-order divergence there would be a fold bug worth surfacing.
//! - `statesEqualOrderInsensitive` is the fixture comparison: a folded state
//!   against an independently authored contract (a tape entry, a frozen
//!   fixture) whose key order is not guaranteed to match the fold's.
//!
//! Both live here so no caller re-implements either; `prefixThrough` (the log
//! prefix read ending at an event seq) lives here too — the history proofs in
//! the checkpoint and the round trip read the log the same way.

import type { State } from '../../ts/canvas/binding.ts';

/** Order-sensitive state equality — two folds of one canonical log. */
export function statesEqual(a: State | null, b: State | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sortKeys(value: unknown): unknown {
  return typeof value !== 'object' || value === null
    ? value
    : Array.isArray(value)
      ? value.map(sortKeys)
      : Object.fromEntries(Object.keys(value as Record<string, unknown>).toSorted().map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]));
}

/** Order-insensitive state equality — a fold against an authored contract. */
export function statesEqualOrderInsensitive(a: State | null, b: State | null): boolean {
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

/** The log prefix ending at (and including) event `seq`. */
export function prefixThrough(log: string, seq: number): string {
  return log
    .trimEnd()
    .split('\n')
    .filter((line) => line !== '' && JSON.parse(line)['seq'] <= seq)
    .join('\n');
}
