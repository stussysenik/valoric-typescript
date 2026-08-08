# Spot: rules change — core expr extension (2026-08-08 15:2x-15:4x)

Session role: the rules change's core side (openspec/changes/rules tasks 2.1,
3.1 — the rust red tests; and the additive core extension their Verify
commands gate on). The TS side (`ts/layout/rules.ts`, `ts/layout/solver.ts`,
`ts/motion/curves.ts`) belongs to the live rules lane — untouched here.

## Red first (the lane's own gate rule)

Three new tests in `core/tests/expr.rs`, all failing red before the fix:
`orphan_node` on `expr/layout/0` and `expr/motion/0` (the digit-id rule
classified rule roots as children), plus a canonical-spelling fixed-point
probe. After the additive fix: 12/12 on the expr suite, native and wasm32.

## The additive design (documented in the code)

1. **Rule roots (grammar.rs `is_rules_namespace_root`):** `expr/layout/<id>`
   and `expr/motion/<id>` are root trees even with a digit id segment; the
   digit-suffix child rule still applies to their descendants. A bare
   namespace (`expr/layout`) or a deeper path (`expr/layout/0/extra`) falls
   through to the ordinary classification — nothing existing changes.
2. **The curve's clock input (grammar.rs `validate_clock` exemption):** the
   `duplicate_clock` law now exempts kind-3 nodes under `expr/motion/*` — a
   curve tree's Clock node is the tree's input PARAMETER, evaluated at the
   eval argument (expr.rs `eval_node` kind 3 → the clock arg), never a
   second stored time source. The one-clock determinism law holds.
3. **No format break:** the new nodes are ordinary expr paths; a v0.1.0 log
   stays a canonical fixed point, proven in the test.

## Verification (numbers, not adjectives)

- `cargo test -p valoric-core --test expr`: 12/12 (9 pre-existing + 3 new)
- `cargo test -p valoric-core` full: 23 suites, all ok (grammar, fold, merge,
  hostile, text, durable, history, relay, op, canonical suites included)
- `cargo clippy --workspace --all-targets -- -D warnings`: clean
- `wasm-pack test --node core`: all ok incl. 12/12 expr on wasm32 — the same
  rule trees evaluate identically on both legs (the determinism gate)
- Tasks 2.1 + 3.1 ticked (their Verify greps exit 0); 2.2/3.2/2.3/3.3/4.x
  stay unticked — the TS reader halves belong to the live rules lane

## Files touched (additive only)

- `core/src/grammar.rs` (~25 lines: root classification + clock exemption)
- `core/tests/expr.rs` (3 tests: layout rule, motion curve, format probe)

## NOT PROVEN / routed

- `ts/layout/rules.ts` + `test-rules.ts`: the lane's own (F-4 — the
  `LAYOUT_RULE_PREFIX` export mismatch was their mid-iteration state at
  15:1x; re-measure on their close).
- `core/pkg` + `core/pkg-web` were NOT rebuilt (the wave's TS tests run
  against the old build; rebuild is the settled-tree/PM-01 act — a rebuild
  mid-wave would churn every running TS gate).
- `cargo test --workspace` cumulative (the wave's writers hold live builds;
  T38 §1.3) — the core-only battery above is the slice's own gate.
- No commits (live writers all session).

## Next action

The rules lane rebuilds pkg on its settled tree and closes 2.2/3.2 — the
core extension their tests now pass against.
