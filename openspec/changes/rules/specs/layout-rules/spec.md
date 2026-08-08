# Spec: layout-rules — layout rules as expression trees

The falsifiable claim (VISION §3, ROADMAP v0.4.0): **a layout rule is
document data — a pure expression tree at an `expr/layout/*` path, evaluated
by the core expr engine, that the layout solver reads; and the v0.1.0
format still parses byte-identically (the new nodes are additive).** The
solver is a reader of document data, never a second model.

## ADDED Requirements

### Requirement: a layout rule is an expr/layout tree

A layout rule SHALL be a document node at an `expr/layout/*` path whose
body is an encoded expression tree (the core's existing encoding) — a
`Call` over `Ref`s to the document's fields and `Lit`s. The solver SHALL
read the rule through the core's typed read seam and solve the same layout
the tree evaluates; a rule the solver cannot read SHALL refuse by name
(`rules_layout_unreadable`).

#### Scenario: a rule tree folds and solves

- GIVEN a document with a layout rule `expr/layout/0` encoding
  `(= w (mul (ref root/0.w) 2))`
- WHEN the lane imports/folds it and the solver reads it
- THEN the fold is grammar-valid
- AND the solver's solved width equals the tree's evaluated value

### Requirement: deterministic evaluation across native and wasm32

The same rule tree SHALL evaluate to the same value on native and wasm32
(the core's determinism gate); a run that disagrees SHALL refuse by name
(`rules_layout_nondeterministic`).

#### Scenario: determinism across targets

- GIVEN a rule tree
- WHEN it evaluates on native and on wasm32
- THEN both values are identical
- AND no refusal fires

### Requirement: no format break

A log written before this lane SHALL parse byte-identically after it (the
v0.1.0 format gate); a change that alters existing bytes SHALL refuse by
name (`rules_no_format_break`).

#### Scenario: the old format still parses

- GIVEN a pre-existing v0.1.0 log
- WHEN the new evaluator parses it
- THEN the bytes parse identically
- AND the no-format-break refusal never fires

## The refusals

| Construct | Refusal |
|---|---|
| A rule the solver cannot read | `rules_layout_unreadable` |
| A run that disagrees across native/wasm32 | `rules_layout_nondeterministic` |
| A change that alters existing format bytes | `rules_no_format_break` |
| A second evaluator outside the core expr engine | `rules_second_evaluator` |

## The round trip (the gate)

1. A rule tree folds grammar-valid; the solver reads it.
2. The same tree evaluates identically on native and wasm32.
3. A v0.1.0 log still parses byte-identically.
4. Each refusal is enforced by name and byte-neutral.
5. A reload replays byte-identically (T23).

## Precondition

The expr change and the layout solver are green. This lane owns the core
expr extension (`core/src/expr.rs` — additive), `ts/layout/rules.ts` +
`ts/layout/test-rules.ts`, and the rust test `core/tests/expr.rs` (additive
cases) — never `ts/layout/solver.ts` (the integration lane's file) or the
format.
