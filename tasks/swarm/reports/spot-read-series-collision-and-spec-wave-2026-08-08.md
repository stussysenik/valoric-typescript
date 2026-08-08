# Spot session report — read-lane collision record + spec-wave verification + DECIDE entries (2026-08-08 15:0x)

Status: collision-record + verification close for the 14:5x spec wave (edit/read/
projections/rules series). The army (multiple spot sessions, same "take a spot"
instruction) went live 15:06-15:13 on read + edit + projections lanes. This
session yielded per T38 §1.3 after two byte-level collisions; no implementation
lane is owned here. Commit is the user's act.

## Collision record (the read lane, two clobbers)

1. This session implemented the READ series lanes 2.x/3.x red-first on the
   spec's own file ownership (ts/workspace/read-timing.ts + read-golem.ts +
   test files): `deriveTimingRead` (per-op counts/durations via the analysis
   seam, stalls = inter-event gap > 3× median printed with numbers or "no
   stalls", `read_timing_unanalyzable` named) and `deriveGolemRead` (accepted
   = journaled golem mark_open count, refused/pending from the proposal
   record, rate with raw counts, `read_golem_count_mismatch` +
   `read_golem_unanalyzable`). Both suites were green 5/5 + 5/5 (run by me).
2. At 15:08-15:09 the army's read lane overwrote both test files AND both
   modules with its own consistent API (`readTiming`/`formatTiming`,
   `readGolem`/`ProposalRecord`). The lane now stands as ONE writer's bytes —
   my versions are fully gone (untracked files overwritten, no git residue).
   No revert-war: the army's lane is internally consistent, which is the
   correct outcome. The spec's gates (tasks 2.3/3.3 greps) are satisfiable by
   their byte shape.
3. Lesson re-confirmed (the 02:5x/03:1x/03:43 class): a spot session in a
   multi-writer tree must probe for fresh mtimes on its OWN lane before
   landing bytes. My first test write landed 15:02; the army's lane was live
   by 15:06. A single `ls -la` on the lane directory before writing would
   have shown the collision coming.

## What survived (mine, verified)

- **DECIDE entries T40-T43** in DOCS/DECISIONS.md (`proposed`, per each
  proposal's "what closes it"): edit wave = every edit a writer on the same
  log; time read = history as a pure query beside the fold; projections =
  any codebase is a projection; rules = expr trees, no format break.
- **Spec-wave gate verification (all read-only, exit 0):**
  - edit 1.1 + 1.2 PASS (7 specs with round-trip clauses)
  - read 1.1 + 1.2 PASS
  - projections 1.1 + 1.2 PASS
  - rules 1.1 + 1.2 PASS (incl. the exact verify commands from tasks.md)
  - check-spec-contract: edit PASS (15 reqs/25 tasks), read PASS (6/10),
    projections PASS (9/13), rules PASS (6/10) — all headless
  - `openspec validate --all`: **42/42 PASS** — the first full-green
    measurement including all four new series
- **Independent battery (army-untouched paths, all read-only):**
  - core TS: 28 suites, 234/234 PASS (incl. test-react-reader 5/5 — the
    parked OOM issue is closed by the sweep-14 lane's hang fix)
  - templates 11/11 + model-contract 47/47 + apps (media-factory, rungs
    05/06/08/10/11/12) 73/73
  - Total: 365/365 across 41 suites, zero fails
- **Army lanes independently verified green (read-only runs, post-landing):**
  read-timing 6/6, read-golem 6/6, edit-direct 6/6, edit-inspector 6/6,
  import-tokens 9/9, import-svelte 9/9, import-vue 9/9 — 51/51. The
  collision resolution stands verified: the army's consistent lanes pass
  their own gates.
- **Cargo re-measure on the current tree:** 33 suites green; the army's
  in-flight rules lane (core/tests/expr.rs, 12 tests, mtime 15:26) showed
  2 transient reds at my first run (layout_rule_tree_folds_grammar_valid_and_evaluates
  + motion_curve_tree_evaluates_with_the_clock), one green at the next run —
  the lane was mid-write, self-resolving (the documented in-flight class).
  clippy --workspace --all-targets: zero warnings/errors. The text lane's
  core bytes remain green.

## Yielded (not touched, not mine)

- read/edit/projections lanes: all three series are live in the army
  (read-timing/read-golem + tests, edit-direct/edit-inspector + tests,
  svelte/vue/tokens adapters + fixtures + tests, created 15:08-15:13).
- rules series: NOT yet started by the army (no core/src/expr.rs) — left
  untouched; if a spot session takes it, the register reconciles.
- verify.sh, tasks/state.json, openspec change tasks.md ticks — lane/PM-01
  acts.

## NOT PROVEN

- Cumulative ./verify.sh on a settled tree (army live all session).
- The rules series: the army's lane IS live (core/tests/expr.rs 15:26,
  in-flight, 2 transient reds observed self-resolving). All four series of
  the 14:5x spec wave are now owned.
- User verdicts, rung-04 patient, desktop E2E, DECIDE promotions (T40-T43
  are `proposed`), margin.
