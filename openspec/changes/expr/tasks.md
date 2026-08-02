# Tasks: expr

One commit per task. One `tasks/session.log` line per commit.

Release: **v0.4.0**, target 2026-11-22 (`DOCS/ROADMAP.md`).

## 1. The node set

- [x] 1.1 `core/src/expr.rs` — `Lit | Ref | Call | Clock`, closed. Operators
      `add sub mul div min max lerp`, closed. Stored as paths and fields; no new event
      `Kind`.
- [x] 1.2 **Gate:** a nested tree round-trips through the `ledger` §7 serializer
      byte-identically, and a v0.1.0 log folds to the same bytes it folded to before.

## 2. The evaluator

- [x] 2.1 `eval(state, expr, clock) -> Result<i64, EvalError>`. Pure, total, no panic on
      any input. Depth bound returns a named cycle error.
- [x] 2.2 **Gate:** a cycle terminates with a named error; an unknown node kind names
      the offending path; `div(-7, 2) == -3` and `DOCS/FORMAT.md` says so.

## 3. Both legs agree

- [x] 3.1 The evaluation tests run on native and wasm32 from one file, the way
      `core/tests/fold.rs` already does.
- [x] 3.2 **Gate:** a pinned hash over every evaluation result, asserted by both legs —
      so they prove the *same* numbers, not each its own stability.

## 4. Wires and motion, re-read

- [x] 4.1 A v0.3.0 wire evaluates as `Ref`. A v0.3.0 motion description evaluates as
      `lerp` over `Clock`. **No migration, no rewrite of stored bytes.**
- [x] 4.2 **Gate:** a document authored at v0.3.0 now propagates through its wire, and
      its serialized bytes are unchanged from v0.3.0.

## 5. The clock is an input

- [x] 5.1 `Clock` reads the value passed to `eval`. Nothing in `core/src/` calls a
      system clock.
- [x] 5.2 **Gate:** the surface test greps `core/src/` for system-time calls and fails
      if it finds one; the same document at clock `0` and `1000` differs, and
      re-evaluating at `0` reproduces the first result exactly.

## 6. The capacity bound survives

- [x] 6.1 `eval` is a second pass beside `fold`, not inside it.
- [x] 6.2 **Gate:** the 36,000-event synthetic log still folds inside the `ledger` §9
      bound, and the gate prints the fold time and the evaluation time separately.

## Parked (user sittings)

All three were already resolved **in the spec text** the user approved, so the spec was
implemented as written; recorded in `DOCS/DECISIONS.md` T10 for promotion:

- `DECIDE` — depth bound at 64, named cycle error (spec §"A cycle terminates with a
  named error"; proposal recommendation, confidence 0.8). Implemented.
- `DECIDE` — `eval` beside `fold`, a second pass (spec §"Evaluation does not slow the
  fold"; confidence 0.75). Implemented.
- `DECIDE` — `div` truncates toward zero, `div(-7, 2) == -3`, stated in
  `DOCS/FORMAT.md` §4.2 (spec §"Division truncates toward zero"; confidence 0.85).
  Implemented. One refinement recorded: `lerp` takes four arguments
  `(start, end, clock, duration)` — the proposal's three-argument sketch
  `Call(lerp, [start, end, Clock])` cannot know the duration, which the motion re-read
  supplies from its own `duration` field.
