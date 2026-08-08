# Audit: deferred re-audit closure + F3 re-measure (spot session, 2026-08-08)

Auditor: spot session ("take a spot, continue working"). Headless only — unit
tests and programmatic gates; no browser, no GUI, no screenshots. The tree was
mid-wave (rungs 13–16 under live construction); this session touched only
settled paths and left the wave's lanes alone.

## 1. F3 CLOSED — model-contract lane re-measured (the 23:56 reds)

The parked rung-12 report recorded "model-contract lane gates red at 23:56 (12
failures, F3)". Root cause found and healed: `core/pkg` (nodejs glue) carried a
TORN bundle — 14 ESM statements and 14 CJS `exports.` lines in one file, the
documented concurrent-runner race (`exports is not defined in ES module scope`
out of `core/pkg/valoric_core.js:150`). The lane's code was never red. After the
gate's own heal (`wasm-pack build core --target nodejs --out-dir pkg` + the web
twin):

- model-contract suites re-measured 41/41 green: corpus 6, boundary 6,
  work-order 8, provider-report 7, quality 5, live-loop 9 (independently
  counted, each file's own run)
- `node tasks/check-spec-contract.mjs model-contract` → PASS (9 requirements,
  7 tasks, headless gates)
- baseline on the settled tree: cargo workspace green (relay bind law + real
  HTTP convergence 3/3), workspace suite 46/46, core TS suites 53/53,
  launch/persist/publish 30/30, relay/removal/motion/responsive 30/30,
  rungs 01/02/03/06/07 50/50, workspace timeline/view-state + rungs 06/10/11/12
  72/72, stress/factory/modes 22/22, media-factory 11/11, inventory/leg-coverage
  11/11, swarm gate PASS (102 checkpoints, disjoint ownership, cap 150000),
  rung legs 05/08/09/10/11/12 PROVED, `openspec validate --all` 36/38
  (rung-04 and text are the two known spec-only placeholders — no drift).

## 2. FINDING CLOSED red-first — rung-09 solver: non-canonical box index silently conflated

The deferred re-audit item ("rung-09 … the lane's own re-audit is due when it
settles", lane-11-robust-audit-7) found a real defect:

`ts/layout/solver.ts:93` parsed a box index with `Number.parseInt`:
`rung09/box/1abc` → index 1, silently OVERWRITING box/1 in `byIndex`. An `eq`
constraint then resolved to the impostor's width — wrong geometry, no refusal
(probe: box/2 `eq: 1` returned 300 from `1abc` instead of 200 from box/1).
`rung09/box/01` conflated the same way. Violates the spec's "refusals are named,
never guessed" and the constructive-modeling law (CLAUDE §4).

Fix (red-first, smallest): the box path's index must be canonical digits and
round-trip its own `String(parseInt)` — otherwise refused
`rung09_constraint_kind` (an existing table name; the table stays fixed).
New test: `rung09: a non-canonical box index is refused, never silently
conflated with a real box` — red before the fix (1.2ms fail), green after.

Gate: `ts/test-rung-09.ts` 10/10, `apps/rung-09/leg.sh` PROVED, REFUSALS.md
"where it fires" row updated to name the index form. `render.ts nextBoxPath`
verified clean (anchored `^box-(\d+)$` — canonical by construction); the
tree-wide `parseInt` grep found no other index parsing (shell.ts parses UI
inputs, render.ts is anchored).

## 3. Deferred re-audits completed — clean

- **rung-10 pack (pack.ts):** named refusals, guarded manifest JSON
  (`publish_invalid_manifest`), header/truncation/fingerprint/trailing-byte
  checks, escaped HTML in the host page — clean. The uncommitted diff is the
  sweep-8 audit's own landed guards; verified in-tree.
- **rung-11 review boundary (review.ts/eval.ts):** typed findings only
  (`rung11_prose_review`), mutating reviews refused, unknown rule/path refused,
  fix ops validated whole by `validateOpAgainstState` BEFORE append — and the
  core's `Op::from_json` validates `name` strictly, so a lying fix can never
  journal a malformed op. Deterministic finding order (reverse suite). Clean.
- **rung-07 io seam + shell/launch persist seams:** sweep-7 FINDING 1/2/3
  verified in-tree: `persist_failed` named at rung-07 runtime, shell.ts settle
  points, launch.ts:261; `syncLine` names `RelayError` then `Error.message`;
  `catch (err: unknown)` at ts/canvas/app.ts:714. rung-07 flaky-io test 15/15.
- **workspace statechart/timeline/view-state:** total transition function,
  refuses by null, one copy literal — clean.

## 4. Yields and boundaries respected

- apps/rung-13..16, ts/test-rung-02.ts, dist/ dirs — the wave's live files
  (25 agent processes active at baseline; rung-14 touched 01:20–21). Zero
  bytes of mine there. The cumulative `verify.sh` pnpm-check leg is red ONLY
  on the wave's in-flight rung-14 lint (5 errors, all unicorn/eslint
  mechanicals); PM-01 re-measures on a settled tree.
- `check-spec-contract.mjs` on legacy pre-delta changes flags them by design;
  the authoritative measure is `openspec validate --all` (36/38, both known).

## 5. Files touched (mine)

- `ts/layout/solver.ts` — canonical box-index check (+refusal)
- `ts/test-rung-09.ts` — red-first test (test 10)
- `apps/rung-09/REFUSALS.md` — where-it-fires row updated
- `tasks/swarm/reports/` — this report

## NOT PROVEN (unchanged)

User verdicts, rung-04 first patient (user gate), desktop E2E + dialog buttons
(user REVIEW), DECIDE items, live-model quality, margin/payment, and the
cumulative verify.sh on a settled tree (wave live all session).
