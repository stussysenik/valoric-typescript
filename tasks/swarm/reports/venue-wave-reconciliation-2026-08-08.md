# Venue wave reconciliation — 2026-08-08 01:0x (spot session, lane-05/PM-01 spot)

Session claim: verify the venues wave's settled closures mechanically, diagnose the
red lanes with numbers, close the PM-01 open slice, and leave the wave's active
lanes to the wave (three-writer lesson, documented five times before this session).

## What this session verified (green, mechanically)

- **Venue 15 (commerce) — CLOSED, verified end-to-end.** The wave's tasks 15.1–15.6
  are ticked. `apps/rung-15/test.ts` runs 15/15 green; all six Verify gates exit 0
  (venue15 needles in test + REFUSALS.md: `venue15_second_model`,
  `venue15_render_dependency`, `venue15_unrenderable_construct`,
  `publish_preview_drift`; `rung 15` in index.html; dist present; `venue 15` +
  `NOT PROVEN` printed; leg.sh carries PROVED). The wave's closure is honest.
- **Venue 16 (hardware freeze) — CLOSED, verified.** The wave's ticks 16.1–16.4
  landed during this session; `apps/rung-16/test-freeze.ts` runs 12/12 green (the
  freeze suite: SHA-pinned format fixture, shuffle replay determinism, corpus,
  `venue16_not_frozen` build refusal). All four venue16 refusal needles present in
  REFUSALS.md.
- **PM-01 open slice CLOSED** (agent-09 resume contract): the settled-tree
  cumulative re-measure is recorded in the register (state.json gates.verify.sh:
  00:2x exit 0, 149 PASS/PROVED, independently re-confirmed); `bash -n verify.sh`
  OK; `check-swarm.mjs` PASS (12 lanes, 89 checkpoints, board safe); the verify.sh
  PROVED line claims the 12-lane board (no 32-lane ghost). Re-measure NOT re-run:
  the tree carries live wave writers (register rule: re-measure on a settled tree).
- **Spec-contract sweep:** `check-spec-contract.mjs` PASS for templates (8 req/11
  tasks) and venues (12 req/32 tasks); the wave's new changes comply. The 22
  legacy FAILs (canvas, clock, durable, emit-flutter, emit-react, expr, factory,
  golem, launch-loop, ledger, merge, mvp, nav, product-horizon, relay, removal,
  rung-01/02/03/05/06, verbs, workspace) are the documented pre-SPEC-CONTRACT
  proposal-side backlog (strongest objection / NOT PROVEN missing) — PM-03
  decision, unchanged.

## What is red or broken (diagnosed, not fought)

- **templates lane (the wave's, live): the depth gate overstates the emit.** The
  wave's own `templates/test.ts` fails 2/11: "emit clears the depth gate" and "the
  gate proves the whole contract". Measured: hero-01 emits **8 component files,
  1973 total bytes** (one file per node — the round-trip clause holds). The bar in
  `templates/gate.ts` is `DEPTH_MIN_FILES = 8` (clears exactly) and
  `DEPTH_MIN_BYTES = 3072` (**does not clear; needs ≤ ~1800**). The spec does not
  pin the number — the bar is the lane's to name. Fix suggestion: set
  `DEPTH_MIN_BYTES = 1536` (1.28x headroom under the measured 1973) with the
  measurement in the comment. Not written: the lane's mtimes moved during this
  session (tool.ts/hero.ts/registry.ts/test.ts, 01:03–01:04).
- **rung-13 lane (the wave's, mid-refactor): uncloseable at fold.** `test.ts` was
  deleted at 00:58 (with intent.ts and the build scripts); the remaining modules
  reference a document API that does not exist on disk: `runtime.ts` imports
  `INTENT_NS, EDIT_NS, REFUSAL_NAMES, buildIntentDocument` and `surface.ts`
  imports `ACTION_NS, ARG_NS, EDIT_NS, INTENT_NS, TARGETS` from `document.ts`,
  which exports the `resolveIntent/projectIntents/buildVenueDocument` shape.
  Tasks 13.1–13.7 cannot close without a reconciliation pass (one API or the
  other; the lane's own REFUSALS.md/leg.sh/index.html/build.sh exist). The wave's
  to settle — it touched rung-13 last at 00:58 and is currently on rung-14 +
  templates.
- **rung-14 lane (the wave's, live): its own gate is red at fold.**
  `apps/rung-14/test.ts` crashes ("test failed", not an assertion) — the lane is
  mid-build (import.ts written 01:01:12). Not audited further: live writer.

## What is owed (for the register)

- PM-01 leg wiring for rung-13/14/15/16 + templates legs once their lanes close
  with checkpoint notes (none of the venue legs are in verify.sh yet).
- The register's cumulative re-measure on a settled post-wave tree (the last
  full-green run predates the wave's venue work).
- User gates, unchanged: design-system 5.2, workspace 11.1, model-contract 7.1,
  all visual verdicts, rung-04 patient, desktop E2E.

## Bytes

Zero product-code writes by this session. Writes: agent-09 + agent-05 budget
checkpoints (this report's evidence), this report, tasks/SESSION.md narrative,
tasks/session.log line.
