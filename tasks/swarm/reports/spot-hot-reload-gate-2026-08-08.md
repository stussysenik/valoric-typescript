# Spot: MVP hot-reload gate + shell responsive seam (2026-08-08)

Date: 2026-08-08 (03:3x-03:5x). Session: single spot, on the settled 03:30
night close plus the 03:3x interactive writer's in-flight text change. This
slice is static-reviewed only — `tsc --noEmit` and `bash -n` clean on the
touched paths. Unit, cumulative, served-surface, and visual verification are
the user's acts (CODEX.md), as are the served face's verdicts (Face Law, law §9).

## The claim

The MVP hot-reload gate (VISION §11, FIGMA-VS-VALORIC.md's first falsifier) is
now a headless gate wired into the cumulative suite, and the workspace shell
actually solves responsively: draw and hit-test share ONE solved scene, an
unsatisfiable constraint is named (never silently clipped), and the frame-fit
law is a gated number.

## Changes (mine; the wave owns core grammar/text, server, adapters, layout/frame, measure-hot-reload)

1. **`ts/workspace/test-hot-reload-gate.ts` (new, 6 tests)** — one canonical
   document (landing shape: nav/hero/title/action/footer + one rung-10 layout
   constraint + one rung-02 wire + one rung-03 motion token, fixed clock):
   - folds grammar-valid, renders a deterministic 6-box set;
   - one constraint record solves at 320/768/1440px, re-solves identical
     (deterministic), hero clamps to 288px at 320 and holds 608px at
     768/1440;
   - resize is view-only: the live counts (`N events · M ops`, the shell's
     `.live` vocabulary) are width-invariant — a resize journals nothing;
   - re-emit on change: the react artifact is byte-identical at every width —
     the view is a projection of the state alone;
   - the shell seam's device-token inner widths (371/830/1436) never refuse;
   - prints its numbered gate lines (width×height, boxes, events·ops,
     re-emit bytes) and its NOT PROVEN lines.
2. **`ts/workspace/shell.ts`** — `frameScene(state)`: when the document
   carries `layout:` constraints, the scene is solved through
   `resolveResponsiveScene` at the device frame's inner width
   (`frameSize.w - bezel.band*2`); draw (`renderCanvas`) and hit-test
   (`pointerDown`) both use it, so the pointer never disagrees with the
   picture. A refusal keeps the unsolved scene and `console.warn`s the named
   rule + path (never a silent clip). Documents without `layout:` paths are
   byte-for-byte unchanged (the default path returns `renderScene` as before).
3. **`ts/workspace/fit.ts` + `ts/workspace/test-fit.ts` (new)** — the frame-fit
   law extracted from `fitFrames` as a pure, total function
   (`min(1, availW/frameW, availH/frameH)`, 160/240 readable floor): a stage
   larger than the frame holds it at 1:1, a smaller stage shrinks to the
   tighter axis with aspect preserved, a tiny stage keeps the floor, a
   non-positive stage yields the floor (never NaN). The shell's `fitFrames`
   now reads the law instead of owning it. 5 tests.
4. **`verify.sh`** — the workspace block runs both new gates
   (`Workspace test (MVP hot-reload gate)`, `Workspace test (frame-fit
   law)`), and both workspace PROVED lines name them. `bash -n` OK.
5. **`DOCS/VISION.md` §11.1 + `DOCS/FIGMA-VS-VALORIC.md` falsifier paragraph**
   — the falsifier is split honestly: the headless half exists and is wired
   (gate file named); the real-browser half at the three widths with live
   counts stays NOT PROVEN (the user's act).
6. **`templates/leg.sh`** — the PROVED count was stale (the suite is 11 tests,
   measured 11/11): corrected 10/10 → 11/11.

## Collision record (three-writer, live)

- A 03:43-03:44 `git restore` by a parallel session wiped the first pass of
  the shell seam, verify.sh wiring, leg.sh count, doc lines, and the state
  fold — all re-applied at 03:4x-03:5x. Untracked new files survived
  throughout. A second restore loop may wipe tracked edits again; the durable
  artifacts are the untracked files + reports + session.log.
- `ts/test-registry.ts(25,16)` + `ts/test.ts(29,16)` — URL-vs-string type
  errors written by the text lane's in-flight rewrites (my first static pass
  was clean). Not my bytes; `pnpm check` reds until that lane settles.
  Recorded, not fixed.

## New harness gate: tasks/check-legs.mjs (the FINDING-2 class, mechanical)

A durable checker (new file, wired into verify.sh beside the swarm-readiness
leg, `bash -n` OK, exit 0 on the current tree):

- **Hard FAIL** on any dangling verify.sh ref: every `--test <file>` and
  `bash <leg>` path must exist on disk (currently 43 test files + 18 legs,
  zero dangling).
- **NOT PROVEN lines** (never a fail — wiring is PM-01's act or a
  user-review gate) for every tasks.md `Verify:` command naming a TS test
  file that neither verify.sh nor any wired leg runs, with leg-internal
  relative paths resolved against the leg's directory and bash braces
  expanded. Current measure: **85 wired / 12 unwired** across 39 changes.

### FINDING 4 (recorded, not fixed — PM-01's act): 12 unwired Verify gates

- **model-contract (6)**: `test-corpus/boundary/work-order/provider-report/
  live-loop/quality.ts` run standalone (their tasks.md Verify) — verify.sh
  has ZERO `apps/model-contract` refs. The spec-contract leg requires the
  CHECKER, not the suites.
- **golem (1)**: tasks.md Verify names `ts/test-gl-rate.ts` (a real suite,
  exists); the wired leg runs the drop-in `ts/gl-rate.ts` (the rate line
  script). The suite never runs under the cumulative gate.
- **rung-08 (5)**: tasks.md Verify names `apps/rung-08/test.ts` (a real
  suite, measured 8/8-9/9 by sweeps); the wired leg runs
  `ts/test-rung-08.ts` instead — a two-suite drift.
- All 12 are behavior gates the cumulative gate never runs — the FINDING-2
  class, now mechanically enumerable. Whether they get wired (house-style
  like the text gates) or ratified as standalone-by-design is PM-01's act.

## NOT RUN (the user's acts)

- Every unit suite (incl. `ts/workspace/test-hot-reload-gate.ts` and
  `ts/workspace/test-fit.ts`), `pnpm check`, `./verify.sh`, the workspace
  suite re-measure.
- Serve the workspace face (`pnpm dev` :5175, curl 200).
- The real-browser run at 320/768/1440 with live event counts, and every
  visual verdict.
