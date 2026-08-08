# Proposal: rules — layout rules and motion curves as expression trees (VISION §3)

> **Status:** proposed 2026-08-08.
> **Named by:** VISION.md §3 ("Lisp-out — the document is data, all the way
> down" — a layout rule is data, a motion curve is data, "Layout rules and
> motion curves are later refinements of the same tree; they must not
> require a format break"), ROADMAP v0.4.0 ("the IR is document data").
> **Depends on:** the expr change (expression trees are document data —
> `core/src/expr.rs`), the responsive layout solver (`ts/layout/solver.ts`),
> the motion seam (`ts/motion/index.ts`). Nothing else.

## Strongest objection

The layout solver and the motion evaluator exist as *code*: a constraint is
a function call, a motion curve is a switch over `CURVE_CODE`. The vision
says they must be *data* — a pure expression tree over the document, stored
in the document, evaluated by the core — so that the same mechanism that
generates, inverts, and composes also owns layout and motion. Until they
are data, a layout rule cannot be proposed by the model, cannot be undone
as an edit, cannot be remixed — it is code the document cannot see. This
change is the specification for making them expression trees, without a
format break (the v0.1.0 format still parses).

## Why

VISION §3's claim: "Once those are the same kind of thing, macros,
generation, transformation, diffing, and replay are all one mechanism: a
pure function from document to document." The expr change proved the tree;
the rung-09 matrices and the rung-03 motion curves are the two remaining
refinements the vision names. Each is one node kind (or one path family)
over the existing expr evaluator — layout rules as `expr/layout/*` trees the
solver reads, motion curves as `expr/motion/*` trees the evaluator reads —
with the format, the wasm boundary, and every emitter intact.

## What this refuses

- **No format break.** The v0.1.0 log still parses byte-identically; the
  new nodes are additive (`rules_no_format_break`).
- **No second evaluator.** Layout and motion trees evaluate through the core
  expr engine; a parallel JS evaluator is refused (`rules_second_evaluator`).
- **No reach upward.** The core knows expressions, not layout or motion
  panels — the tree is document data, the solver/evaluator are readers
  (the layer law, VISION §2).
- **No shared-file collisions.** Each lane owns its core expr extension +
  its ts reader + its test files; the solver/evaluator wiring is the
  integration lane's.

## Evidence today

- **FACT:** `core/src/expr.rs` encodes/decodes/evaluates expression trees
  (`Lit|Ref|Call|Clock`), with `MAX_DEPTH` and the refusal set — the tree
  mechanism the vision's refinements reuse.
- **FACT:** `ts/layout/solver.ts` + `ts/layout/responsive.ts` solve
  constraints as code today; `ts/motion/index.ts` evaluates curves from
  `CURVE_CODE` as code today.
- **FACT:** ROADMAP v0.4.0's gate: "an expression tree round-trips through
  canonical serialization; evaluation is deterministic across native and
  wasm32; and the v0.1.0 format still parses."
- **FACT:** the existing motion seam pins `evaluateMotion` against the
  core's `motion_value` — the code/data split is already half-proved.
- **INFERENCE:** two additive node families + two readers land the vision's
  §3 refinements without touching the format.
- **HYPOTHESIS:** a layout rule proposed as an `expr/layout/*` op is
  grammar-gated, undoable, and remixable exactly like any other document
  edit — the generative loop gains layout and motion for free.

## Open questions

1. Node shape: one `expr/layout/` tree per rule (a `Call` over refs to the
   document's fields) vs a packed matrix node? Draft: one tree per rule —
   the smallest extension of the existing evaluator (0.85).
2. Curve identity: does `expr/motion/*` replace `CURVE_CODE` or sit beside
   it? Draft: beside it — the closed 0..=3 set stays the surface's mapping,
   the tree is the document's own curve (0.75).
3. Emitter behavior: do the react/flutter emitters consume layout trees at
   wave 1 or refuse them? Draft: refuse them by name — emit of a layout
   tree is a later lane (`rules_emit_not_ready`) (0.7).

## What closes it

The decision lands in `DOCS/DECISIONS.md` as a proposed T-number (promotion
is the user's act), the two lane specs ship with red-first gates in
`tasks.md` (each with the no-format-break and deterministic-evaluation
clauses), and the solver/evaluator read the trees headlessly. `NOT PROVEN`
until then: emitted apps consuming layout trees, the user's verdict on
rule-authored documents.
