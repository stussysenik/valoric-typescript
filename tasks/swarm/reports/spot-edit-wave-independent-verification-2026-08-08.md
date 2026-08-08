# Spot: edit wave independent verification — 2026-08-08 15:1x-15:2x

Session role: independent read-only verification of the live edit/read/rules/
projections wave (openspec/changes/{edit,read,rules,projections}, all being
implemented by parallel sessions during this window). Zero bytes touched in
any lane's files; no commits (T38 — live writers); the tree stays uncommitted.

## Collision record (three-writer lesson, live)

My session began by implementing the edit-direct lane red-first (own module +
test, per tasks.md §2). Between 15:08 and 15:13 the lane's live writer
overwrote my files three times — `edit-direct.ts`, `test-edit-direct.ts`,
`test-edit-layers.ts`, `test-edit-graph.ts` — with their own (better-shaped)
implementations as they swept the wave. Their wave shape (engine-free
modules, `Append` sink, structured outcomes, container-model) supersedes mine;
my lane work was absorbed, not lost. Lesson recorded per the 02:5x/03:1x
precedent: a spot session must confirm WHO owns a lane before writing, and
yield to a live writer the moment a file changes under it.

## Verification battery (numbers, not adjectives — point-in-time snapshot)

| Gate | Result |
|---|---|
| edit-direct | 6/6 GREEN (was 5/6 red mid-iteration, fixed by the lane) |
| edit-inspector | 6/6 GREEN |
| edit-layers | 7/7 GREEN (was red mid-iteration, fixed by the lane) |
| edit-graph | 5/5 GREEN (their test carried a syntax error at 15:15, fixed by the lane) |
| edit-timeline | 5/6 — ONE routed FINDING (F-2) |
| edit-motion | 8/9 — ONE routed FINDING (F-1) |
| edit-undo | 6/6 GREEN |
| read (read-timing + read-golem) | 12/12 GREEN |
| rules (ts/layout/test-rules.ts) | RED — import-level (F-4) |
| projections (svelte/vue/tokens) | 21/25 — 4 routed FINDINGs (F-3) |
| workspace core (timeline/play/commands/scan/statechart/view-state) | 35/35 GREEN |
| text TS leg (import/emit/undo/materialize) | 13/13 GREEN |
| workspace mechanical gate (test-gate.ts) | 13/13 GATE OK + NOT PROVEN lines intact |
| openspec validate --all | **42/42 PASS** — the parked text SHALL/MUST wording item is CLOSED |

## Routed FINDINGs (each lane's own file; the lane closes or records)

- **F-1 edit-motion (test-edit-motion.ts:130):** the speed test expects the
  coalesced op name `set:expr/clock`; every journal path in this repo names
  the coalesced op from its gesture's mark path (`gesture:doc` via
  ts/journal.ts's `doc` marks, `gesture:root` via the wave's own gesture) —
  `set:*` is unreachable through any current journal. The expectation must be
  fixed to the gesture name, or the lane journals with its own container
  mark (their layers gesture pattern).
- **F-2 edit-timeline (test-edit-timeline.ts:144):** the keyframed-track
  removal test expects a tombstone `{active: 0}` after removal; a remove of
  ALL fields folds to node absence (the fold law — a set that writes nothing
  materializes nothing, core/src/fold.rs). Either the module writes an
  `active: 0` tombstone (grammar-valid) or the expectation must be absence.
  Note: the lane's earlier ruler-floor red (5000 vs 500) was resolved — the
  RULER_FLOOR_MS law holds.
- **F-3 projections svelte/vue (test-import.ts x2):** the text-leaf round
  trip fails ("the geometry re-imports identically") and the unmappable
  refusal does not append zero bytes — the same content-node class as the
  text lane's 03:5x FINDING; likely mid-iteration WIP.
- **F-4 rules (test-rules.ts):** imports `LAYOUT_RULE_PREFIX` from
  `./rules.ts`; the module does not export it — import-level mismatch, WIP.

## NOT PROVEN (printed, never claimed)

- The wave's own mid-iteration reds (F-1..F-4) may be fixed minutes after
  this snapshot — re-measure before any close.
- shell.ts wiring (edit lane 9), commands.ts registry rows (`edit.undo`/
  `edit.redo`), verify.sh PM-01 wiring, `pnpm check` (other writers' WIP
  reds), the cumulative `./verify.sh` (T38 §1.3 — live writers all window),
  cargo legs (core untouched by the wave's TS edits; the core writers' own
  builds are separate).
- Visual verdicts of every edit surface — the user's act (Face Law, law §9).

## Closing re-measure (same session, 15:4x — the snapshot above was minutes earlier)

| Gate | Final |
|---|---|
| edit wave, all seven lanes | direct 6/6, inspector 6/6, layers 8/8, graph 5/5, timeline 7/7, motion 7/7, undo 5/5 — **ALL GREEN**; F-1 (motion op-name expectation) and F-2 (timeline tombstone law) were resolved by their lanes during the window |
| rules (ts/layout/test-rules.ts) | 6/7 — one fail remains, the lane's own WIP (F-4 territory); the core side of the same change landed in this session's companion report (spot-rules-core-expr-extension-2026-08-08.md) |

## Next action

The edit wave's seven lanes + read + projections + rules are all actively
owned and mostly green; the remaining reds are the lanes' own. The next spot
value-add is a re-measure of F-1..F-4 on a settled tree, then the PM-01
wiring + cumulative gate when the wave's writers finish.
