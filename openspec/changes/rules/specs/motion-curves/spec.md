# Spec: motion-curves — motion curves as expression trees

The falsifiable claim (VISION §3, ROADMAP v0.4.0): **a motion curve is
document data — a pure expression tree at an `expr/motion/*` path with the
clock cell as an input, evaluated by the core expr engine, that the motion
evaluator reads; and the v0.1.0 format still parses byte-identically.** The
closed 0..=3 curve set stays the surface's mapping; the tree is the
document's own curve beside it.

## ADDED Requirements

### Requirement: a motion curve is an expr/motion tree with the clock as input

A motion curve SHALL be a document node at an `expr/motion/*` path whose
body is an encoded expression tree over the document with the clock cell as
an input (the core's existing `Clock` node). The motion evaluator SHALL
read the curve through the core's typed read seam; a curve the evaluator
cannot read SHALL refuse by name (`rules_motion_unreadable`).

#### Scenario: a curve tree folds and evaluates with the clock

- GIVEN a document with a curve `expr/motion/0` encoding a ramp over the
  clock cell
- WHEN the lane folds it and the evaluator reads it at two clock times
- THEN the fold is grammar-valid
- AND the evaluated values differ by the clock's motion, exactly as the
  tree says

### Requirement: deterministic evaluation across native and wasm32

The same curve tree SHALL evaluate to the same value at the same clock time
on native and wasm32; a run that disagrees SHALL refuse by name
(`rules_motion_nondeterministic`).

#### Scenario: determinism across targets

- GIVEN a curve tree at a fixed clock time
- WHEN it evaluates on native and on wasm32
- THEN both values are identical
- AND no refusal fires

### Requirement: no format break

A log written before this lane SHALL parse byte-identically after it;
a change that alters existing bytes SHALL refuse by name
(`rules_no_format_break`).

#### Scenario: the old format still parses

- GIVEN a pre-existing v0.1.0 log
- WHEN the new evaluator parses it
- THEN the bytes parse identically
- AND the no-format-break refusal never fires

## The refusals

| Construct | Refusal |
|---|---|
| A curve the evaluator cannot read | `rules_motion_unreadable` |
| A run that disagrees across native/wasm32 | `rules_motion_nondeterministic` |
| A change that alters existing format bytes | `rules_no_format_break` |
| A second evaluator outside the core expr engine | `rules_second_evaluator` |

## The round trip (the gate)

1. A curve tree folds grammar-valid; the evaluator reads it with the clock.
2. The same tree evaluates identically on native and wasm32.
3. A v0.1.0 log still parses byte-identically.
4. Each refusal is enforced by name and byte-neutral.
5. A reload replays byte-identically (T23).

## Precondition

The expr change and the motion seam are green. This lane owns the core expr
extension (`core/src/expr.rs` — additive), `ts/motion/curves.ts` +
`ts/motion/test-curves.ts`, and the rust test `core/tests/expr.rs`
(additive cases) — never `ts/motion/index.ts` (the integration lane's
file) or the format.
