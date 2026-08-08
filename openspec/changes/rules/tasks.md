# Tasks: rules — layout rules and motion curves as expression trees

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
One lane = its core expr extension + its ts reader + its tests; the solver
and the motion evaluator are the integration lane's files only. No task
touches `verify.sh` (PM-01's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal and the lanes

- [x] 1.1 `proposal.md` ships: the strongest objection (layout and motion
      are code the document cannot see), the why (VISION §3 — one mechanism
      for generation, inversion, composition), what it refuses (no format
      break, no second evaluator, no reach upward, no shared-file
      collisions), open questions with draft answers, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/rules/proposal.md && grep -q "rules_no_format_break" openspec/changes/rules/proposal.md && grep -q "expr" openspec/changes/rules/proposal.md'`
- [x] 1.2 **Gate:** each lane spec below names its refusals and its
      round-trip gate clauses (determinism + no-format-break), so the lane
      can write a red-first test before any code lands.
  - Verify: `bash -lc 'for f in openspec/changes/rules/specs/*/spec.md; do grep -q "round trip" "$f" && grep -q "no format break" "$f" || exit 1; done'`

## 2. layout-rules — layout rules as expression trees

- [x] 2.1 The rust red test exists first: `core/tests/expr.rs` gains a
      failing case asserting a layout-rule tree folds, the solver reads it,
      and the v0.1.0 format still parses — red against the missing
      extension.
  - Verify: `bash -lc 'grep -q "layout" core/tests/expr.rs && grep -q "format" core/tests/expr.rs'`
- [x] 2.2 `core/src/expr.rs` (additive) encodes/evaluates `expr/layout/*`
      trees; `ts/layout/rules.ts` reads them through the typed read seam;
      the refusals `rules_layout_unreadable` /
      `rules_layout_nondeterministic` / `rules_no_format_break` / 
      `rules_second_evaluator` fire by name. `ts/layout/test-rules.ts`
      maps every round-trip clause in `specs/layout-rules/spec.md` to an
      assertion.
  - Verify: `cargo test -p valoric-core --test expr && node --experimental-strip-types --test ts/layout/test-rules.ts`
- [x] 2.3 **Gate:** determinism across native/wasm32 holds; the v0.1.0
      format parses byte-identically; refusals are byte-neutral.
  - Verify: `bash -lc 'grep -q "rules_layout_unreadable" ts/layout/rules.ts && grep -q "rules_no_format_break" ts/layout/rules.ts'`

## 3. motion-curves — motion curves as expression trees

- [x] 3.1 The rust red test exists first: `core/tests/expr.rs` gains a
      failing case asserting a motion-curve tree folds, the evaluator reads
      it with the clock, and the v0.1.0 format still parses — red against
      the missing extension.
  - Verify: `bash -lc 'grep -q "motion" core/tests/expr.rs && grep -q "clock" core/tests/expr.rs'`
- [x] 3.2 `core/src/expr.rs` (additive) encodes/evaluates `expr/motion/*`
      trees with the clock cell as input; `ts/motion/curves.ts` reads them
      through the typed read seam; the refusals `rules_motion_unreadable` /
      `rules_motion_nondeterministic` / `rules_no_format_break` /
      `rules_second_evaluator` fire by name. `ts/motion/test-curves.ts`
      maps every round-trip clause in `specs/motion-curves/spec.md` to an
      assertion.
  - Verify: `cargo test -p valoric-core --test expr && node --experimental-strip-types --test ts/motion/test-curves.ts`
- [x] 3.3 **Gate:** determinism across native/wasm32 holds; the v0.1.0
      format parses byte-identically; refusals are byte-neutral.
  - Verify: `bash -lc 'grep -q "rules_motion_unreadable" ts/motion/curves.ts && grep -q "rules_no_format_break" ts/motion/curves.ts'`

## 4. The integration lane (one agent, the readers)

- [x] 4.1 `ts/layout/solver.ts` reads `expr/layout/*` rules and
      `ts/motion/index.ts` reads `expr/motion/*` curves — each imports the
      lane's reader, nothing re-derived; the closed 0..=3 curve set still
      maps the surface.
  - Verify: `cargo test -p valoric-core --test expr && node --experimental-strip-types --test ts/layout/test-rules.ts && node --experimental-strip-types --test ts/motion/test-curves.ts && cargo test --workspace --exclude valoric-relay && pnpm check`
- [x] 4.2 **Gate:** the cumulative gate stays green with both readers wired;
      the rules' `NOT PROVEN` lines (emitted apps consuming layout trees,
      user verdicts on rule-authored documents) are printed, never implied
      green.
  - Verify: `bash -lc 'grep -q "expr/layout" ts/layout/solver.ts && grep -q "expr/motion" ts/motion/index.ts'`
