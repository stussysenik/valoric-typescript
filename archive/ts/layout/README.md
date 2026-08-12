# ts/layout/ — layout rules + cold solver + responsive frame (car-part: studio)

OWNS:
The layout integration lane. `rules.ts` owns the layout-rules read lane
(`layoutRules`, `readLayoutRule`, `LAYOUT_PREFIX='expr/layout/'`, `LayoutRuleRead`,
`LayoutRuleResult`, `Refusal`) — reads the rule tree through the core `evalAt`
seam, never re-implements the evaluator, named refusals `rules_layout_unreadable`,
`rules_layout_nondeterministic`, `rules_no_format_break`. `solver.ts` owns the
rung-09 cold solver (`solveLayout(state, width)`, `SolvedBox`, `LayoutResult`,
`LayoutRefusal`, `DEFAULT_HEIGHT=48`, `RUNG09`) — reads constraint document data
through the typed seam and returns solved integer geometry, deterministically;
closed constraint set `eq`/`prop`/`min`/`max` with refusals
`rung09_constraint_kind`, `rung09_physics`, `rung09_layout_unsolvable`,
`rung09_underdetermined`, `rung09_orphan_constraint`,
`rung09_constraint_on_constraint`, `rung09_solved_geometry`. `responsive.ts` owns
the responsive resolve (`resolveResponsiveScene`, `renderResponsiveScene`,
`ResponsiveResult`, `LayoutRefusal`) — fits boxes to `layout:` constraints at a
width, refusals `layout_constraint_unsatisfiable` / `layout_constraint_malformed`.
`frame.ts` owns the hot-reload frame gate read (`projectFrame`, `projectFrames`,
`liveCounts`, `HotFrame`, `LiveCounts`, `VIEWPORTS=[320,768,1440]`) — composes
fold/render/resolve, re-implements none.

REFUSES:
- Will not guess an unreadable/nondeterministic layout rule — named refusals,
  byte-neutral.
- Will not re-implement the evaluator (`rules_second_evaluator` — by construction
  calls `evalAt`).
- Will not store solved geometry in the log (the log carries constraint events
  only; solved geometry is derived, never stored — T30).
- Will not journal or mutate in the solver (cold: reads and returns, holds no
  parallel document).
- Will not accept a constraint outside the closed set, an orphan `eq` target, a
  constraint cycle, or declared geometry beside a constraint.
- Will not silently produce a non-integer/float in the document model — everything
  is i64-only integers.

INTERFACE:
From `ts/layout/rules.ts`: `layoutRules`, `readLayoutRule`, `LAYOUT_PREFIX`,
`LayoutRuleRead`, `LayoutRuleResult`, `Refusal`. From `ts/layout/solver.ts`:
`solveLayout`, `SolvedBox`, `LayoutResult`, `LayoutRefusal`, `DEFAULT_HEIGHT`,
`RUNG09` (also re-exported from `apps/rung-09/document.ts`). From
`ts/layout/responsive.ts`: `resolveResponsiveScene`, `renderResponsiveScene`,
`ResponsiveResult`, `LayoutRefusal`. From `ts/layout/frame.ts`: `projectFrame`,
`projectFrames`, `liveCounts`, `HotFrame`, `LiveCounts`, `VIEWPORTS`. The solver
is the integration lane's reader of the rules lane's seam; `frame.ts` consumes
`ts/canvas/render.ts` + `ts/layout/responsive.ts`.

DONE-LIST:
Mechanically proven, with gates:
- `node --experimental-strip-types --test ts/layout/test-rules.ts` — rule tree
  folds grammar-valid and the reader solves `expr/layout/*` through the seam (one
  rule root, tree body not a rule set); determinism (identical twice + reload
  replays byte-identically); clock-is-input-never-read; `rules_no_format_break`
  never fires; unreadable rule refuses by name byte-neutral; no second evaluator
  (seam parity on a live `LogEngine`). Prints the PASS line.
- The cold solver (`solveLayout`) is exercised by the rung suite:
  `node --experimental-strip-types --test ts/test-rung-09.ts` (and `test-rung-01`
  .. `test-rung-11` as applicable).
