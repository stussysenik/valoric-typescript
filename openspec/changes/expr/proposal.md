# Proposal: expr — the IR is document data

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.4.0 — "the IR is document data" (`DOCS/ROADMAP.md`).
> **Depends on:** `verbs` closed and gate-green. T7 (homoiconic document instead of an
> embedded scripting runtime).

## Why

This is the release that turns `VISION.md` §3 from `NOT BUILT` into a structure, and it
is the one the rest of the roadmap stands on. Up to now a wire is a recorded relation
and a motion description is three numbers. Both are *descriptions of a computation* that
nothing computes. The temptation at this point is a scripting runtime — Lua, a small
DSL, a callback registry. `VISION.md` §7 refuses all of them for one reason: **anything
that holds state the log cannot see makes the document unreplayable**, and replay is
what everything else stands on.

So the computation goes *into* the document as data. A layout rule is an expression
tree. A motion curve is the same tree with the clock as an input. A model proposal is
the same tree arriving with a different writer tag. Once those are one kind of thing,
substitution, inversion, composition, diffing, and replay stop being five subsystems and
become one pure function from document to document.

**This is also the thing the emit targets need.** A React emitter and a Flutter emitter
cannot both be honest projections of a document that contains only rectangles. They can
both be honest projections of an expression graph. v0.5.0 and v0.6.0 are impossible
without this release and cheap after it.

## What Changes

An expression node kind stored in the log as ordinary document data, and a pure
evaluator in the core.

- **Nodes.** `Lit(i64)` · `Ref(path, field)` · `Call(op, args)` · `Clock`. A closed set.
  Adding a fifth is a decision, not a convenience.
- **Stored as document data.** A tree is paths and fields in the same generic state the
  fold already produces. No new `Kind` on the event. The format does not break.
- **`eval(state, expr) -> i64`.** Pure, total, deterministic. No I/O, no recursion into
  itself without a depth bound, no panic on a malformed tree — a malformed tree is a
  typed error the grammar can report, which is what "the type system disposes" means
  when the golem arrives at v0.7.0.
- **Wires and motion become expressions.** A v0.3.0 wire is re-read as
  `Ref(from) → target`. A v0.3.0 motion description is re-read as a `Call(lerp, [start,
  end, Clock])`. **Both re-readings are additive** — the v0.3.0 data still parses and
  still means the same thing.
- **The clock is an input, never a read.** `Clock` is a value supplied to `eval` by the
  caller. The core never reads a wall clock; T5 survives intact.

## What This Change Does Not Do

- **No user-facing formula editor.** The panels gain evaluation, not a text field for
  writing expressions. That is a later face decision.
- **No general-purpose operator set.** `Call` starts with exactly the operators wiring
  and motion need — `add`, `sub`, `mul`, `div`, `min`, `max`, `lerp`. Every addition
  after that is a named decision.
- **No emit.** v0.5.0.
- **No format break.** If this change needs one, the change is wrong, not the format.

## Success criteria

- An expression tree round-trips through canonical serialization byte-identically.
- `eval` is deterministic and byte-identical across native and wasm32.
- **A v0.1.0 log still parses and folds identically.** This is a hard gate.
- A malformed tree produces a named error, never a panic and never a wrong number.
- Wires evaluate: a wire from `a.x` to `b.x` makes `b.x` follow `a.x` through `eval`,
  with no propagation machinery and no observer.

## Open questions for the user

- **Depth bound.** An expression tree can reference a path that references it back.
  Recommendation: a fixed evaluation depth limit (start at 64) returning a named cycle
  error, rather than cycle detection — cheaper, total, and the error is more useful.
  *Confidence 0.8.*
- **Division.** Integers only, so `div` truncates. Recommendation: truncate toward zero
  and say so in `DOCS/FORMAT.md`; a fixed-point scale is a later decision with a real
  motivating case. *Confidence 0.85.*
- **Whether `eval` runs inside the fold or beside it.** Recommendation: beside it —
  `fold` stays the raw state, `eval` is a second pure pass. Keeps `fold` fast, keeps the
  36k capacity bound intact, and makes the evaluated view a projection rather than a
  rewrite. *Confidence 0.75 — the lowest in this proposal and the one worth arguing.*
