# Spot session — army wave-1 independent verification (2026-08-08 15:0x-15:4x)

User: "take a spot, continue until 150k worth of work; unit tests + programmatic
gates only — visual/browser verification is the user's act; hard barrier
150k-200k session."

The 14:5x spec-writer session shipped the EDIT/READ/PROJECTIONS/RULES series and
the user dispatched the army (32 agents). This session ran BESIDE the live army:
every lane claimed and written within minutes of session start (read-timing.ts
15:06, read-golem 15:08, edit-direct 15:07, svelte/vue/tokens importers
15:11-15:14, edit lanes 15:09-15:24, rules lanes 15:16-15:36, shell wiring
15:36). **Zero product bytes in any army lane.** Role: independent verifier —
gates re-run read-only, FINDINGs recorded, honest NOT PROVEN, one mechanical
doc fix.

## What was verified (read-only re-runs, all green)

| Surface | Result |
|---|---|
| read-timing lane | 6/6 + 2.3 gate (read_timing_unanalyzable + median) |
| read-golem lane | 6/6 + 3.3 gate (read_golem_count_mismatch + accepted) |
| import-svelte lane | 7/8 + 2.3 gate (import_unmappable + projection_too_large) |
| import-vue lane | 7/8 + 3.3 gate |
| import-tokens lane | 9/9 + 4.3 gate (import_token_unpackable + non_integer) |
| edit-direct / inspector / layers / graph / timeline / undo | 6/6, 6/6, 8/8, 5/5, 7/7, 5/5 |
| edit-motion (post self-resolution) | 6/6 |
| rules layout-rules | 6/7 (their-lane red, below) |
| workspace suite | 138/138 at 15:20 snapshot |
| core TS battery (test.ts, frame, hot-reload, responsive, svelte-vue, registry, publish, projects, text-emit/materialize/undo, react-reader) | 86/86 |
| markup + adapters battery | 25/23 (the 2 reds below) |
| workspace fit/gate/persist-seam/hot-reload-gate | 16/16 |
| openspec validate --all | 42/42 |
| check-spec-contract read/edit/projections/rules | PASS / PASS / PASS (after fix) / PASS |
| projections 5.2 registry wiring | landed 15:31, gate OK, registry suite 9/9 |

All four series' task-1.x and per-lane 2.x/3.x grep gates run green (file
existence, refusal names, round-trip clauses). The army ticked edit tasks
19/25 by fold time; read/projections/rules still 0 — their closing act.

## FINDING 1 — CLOSED (mine, one-word doc fix)

`openspec/changes/projections/proposal.md` broke `NOT\nPROVEN` across a line,
so `check-spec-contract.mjs` (regex `NOT PROVEN`) reported FAIL:
"proposal must state NOT PROVEN claims". Red first (FAIL), then PASS. The
spec-writer's file, not an army lane; disjoint from all code lanes. No other
proposal carries the split.

## FINDING 2 — recorded (their lanes, stale test expectation)

import-svelte + import-vue "a text leaf round-trips" tests assert the
re-imported plan equals ONLY the geometry event, but the text lane's own
materializer law (sweep-13 P1: content nodes carry `{active:1}`) makes the
re-import carry the `content:<root>/Hello%20World` node — which the tests'
own names require ("content re-imports to the same path-carried node"). The
implementation is law-correct; the expected list omits the content node.
Red at 15:17-15:18, untouched since. The svelte/vue lanes' close or PM-01.

## FINDING 3 — recorded (their lane, rule-root enumeration)

ts/layout/test-rules.ts (15:36:25) asserts `layoutRules(state).length === 1`
"one rule root enumerated — the tree body is not a rule set", but
ts/layout/rules.ts `layoutRules` enumerates every `expr/layout/*` path —
the tree's internal nodes (expr/layout/0/0, expr/layout/0/1) count as rules.
Test is spec-right; the enumerator is the defect. tsc also reds in the lane:
rules.ts:46 unused `clock` param, test-rules.ts:121 impossible comparison.
All their files — recorded, not touched.

## FINDING 4 — recorded (wiring lane, in-flight churn)

shell.ts at 15:36 mid-wiring: duplicate `CLOCK_PATH` import (edit-motion +
play), unused edit-* imports, `motionSeam` unresolved, `rulerEnd` unresolved.
Live writer all fold; pnpm check will red until their close. Observed
mid-flight reds in edit-motion (op-name assertion, self-resolved by the lane
9→6 tests) and the rules lane (LAYOUT_RULE_PREFIX import, self-resolved).
All self-resolutions confirmed green at fold.

## FINDING 5 — recorded (reconciliation item, wiring/PM-03)

import-tokens writes `theme/<kind>/<name>` nodes with a `value` field
(theme/color/bg = {value: 0x0e0e10}); the design-system seam
(core/src/theme.rs ACTIVE_PATH "theme:active", TOKENS names as FIELDS of a
single `theme` node; the golem tape's spelling) is a different node family.
Nothing reads the document theme node today, so no red; but the import-tokens
spec's clause "the design-system's own token reads SHALL resolve from it"
cannot hold across the two shapes. One family must win — the projections
wiring lane's or PM-03's decision, recorded, not resolved.

## NOT PROVEN (printed, never implied green)

- Cumulative ./verify.sh — NOT run (T38 §1.3: army live all session; the
  user's 14:54/14:58 snapshot runs were also live).
- pnpm check / tsc — red at fold on the wiring lane's in-flight shell.ts +
  rules lane (FINDINGs 3-4); not my lanes, not my fix.
- read 4.1/4.2 shell docks — not mounted at fold (shell.ts wiring in
  flight); the "read 4.2" grep gate is a false positive (`readonly`).
- rules motion-curves lane — ts/motion/curves.ts + test-curves.ts not
  landed by fold.
- cargo test/clippy — army's builds live (cargo test --workspace 15:26).
- Every visual/browser verdict — the user's act.

## Yields

- core/src/grammar.rs (text %-escape guard being re-applied 15:28 — the
  sweep-13 FINDING-2 law, army's text lane bytes)
- ts/workspace/shell.ts (wiring lane), ts/adapters/registry.ts (wiring lane)
- all edit-*/read-*/rules/adapters lane files

Not committed — the commit is the user's act. state.json/session.log folded
by this session's register append (army's register may supersede).
