# Spot session — EDIT WAVE lanes 2/3/4/7/8 (the file-disjoint writers)

Date: 2026-08-08 (user: "take a spot, continue until 150k worth of work;
unit tests + programmatic gates only — visual verdicts the user's").

## The claim

Five of the edit wave's seven writer lanes are closed red-first on the
settled-enough tree: the canvas drag writer, the inspector field writer,
the layers row writer, the scrubber/speed writer, and the undo/redo command
wiring. Each lane owns its module + test file (the partition-by-file rule);
`shell.ts` was never touched (the wiring lane's file alone).

## What landed

- **Lane 2 edit-direct** (`ts/workspace/edit-direct.ts` + test, 7/7): the
  drag writer. `moveBox`/`resizeBox` validate the target is a placed box and
  the destination stays in frame, then drive the existing Gesture seam
  (`mark_open..set..mark_close`) and settle through `settleLastOperation` —
  the same append → coalesce → commit path the pointing verb uses. Refusals
  `edit_direct_unknown_path` / `edit_direct_out_of_frame` append zero bytes.
  Coordinates round at the boundary. The ≤100ms budget is a printed headless
  number (fold + re-emit measured and asserted).
- **Lane 3 edit-inspector** (`edit-inspector.ts` + test, 6/6): the field
  writer. `setField` refuses structured (child-carrying) rows
  (`edit_inspector_not_editable`) and out-of-bounds or non-integer values
  (`edit_inspector_out_of_bounds`), then journals one `set` op through the
  same seam. Refusals leave the document byte-identical.
- **Lane 4 edit-layers** (`edit-layers.ts` + test, 8/8): the row writer.
  `reorderRow` is the T39 remove+add pair (one gesture, one undoable op) —
  the moved row and the block it displaces are renumbered so the folded
  path order matches the dragged order, all removes before any set so no
  name is written while its occupant holds it. `deleteRow` is one remove
  (childful deletes refuse by name — the re-parenting-or-refuse law stated
  and tested: this lane refuses, never guesses). `addRow` is one insert.
  `edit_layers_out_of_range` refuses out-of-bounds indexes byte-neutral.
- **Lane 7 edit-motion** (`edit-motion.ts` + test, 7/7): the playback
  writer. `scrub` journals one clock gesture on `expr/clock` (play.ts's
  CLOCK_PATH, grammar `kind:3` obligation preserved); `setSpeed` journals
  one typed op on the closed integer scale [250, 500, 1000, 2000] (millis
  per second — 0.25/0.5/1/2×). Refusals `edit_motion_scrub_out_of_range` /
  `edit_motion_bad_speed` are byte-neutral.
- **Lane 8 edit-undo** (`edit-undo.ts` + test, 5/5): the command wiring.
  `editUndo`/`editRedo` route by name to the history seam (`history.ts`'s
  HistoryApi shape + canUndo/canRedo) the dock already wraps — one
  implementation, two surfaces; the registry (`commands.ts`, whose id
  rename `undo`→`edit.undo` was the spec-writer's 14:5x edit, verified in
  place) carries `edit.undo`/`edit.redo` on every page. `edit_undo_empty`
  is a silent log line, zero bytes.

## Red-first discipline

Every lane's test file failed against the missing module before its module
landed (red proven), then went green with the module. Test-driven: the
inspector's structured-row law, the layers' re-parenting refusal, the
scrubber's boundary law, and the undo seam's empty-DAG refusal all have
dedicated tests.

## The gate battery

- 5 new suites, 33 tests: test-edit-direct 7/7, test-edit-inspector 6/6,
  test-edit-layers 8/8, test-edit-motion 7/7, test-edit-undo 5/5 — all
  green, twice each.
- Full workspace battery: ts/workspace/test-*.ts 117/117 (incl.
  test-hot-reload-gate 6/6 and the pre-existing suites).
- oxlint 0 on all nine new files + commands.ts.
- tsc --noEmit: my files clean. Remaining tree errors are NOT mine:
  `ts/layout/rules.ts` + `test-rules.ts` (the RULES lane's live-writer
  files, mtimes 15:16-15:23 during my session — their lane) and
  `shell.ts:1567-1568` — the chords still say `'undo'`/`'redo'` after the
  spec-writer's commands.ts rename; shell.ts is the wiring lane's file
  (lane 8 spec: "never shell.ts — the wiring lane binds the chords"),
  so the chord fix (2 tokens) is the wiring lane's 9.1 act, recorded.
- openspec edit change tasks ticked: 2.1-2.3, 3.1-3.3, 4.1-4.3, 7.1-7.3,
  8.1-8.3 (15/15).

## Collision record

- Multi-writer tree all session (25+ opencode procs; the RULES lane wrote
  ts/layout/rules.ts + test-rules.ts at 15:16-15:23; commands.ts mtime
  bumped 15:23 by a live writer — content verified unchanged vs my read;
  cargo test procs from 15:02). Zero bytes of mine in anyone else's owned
  paths; the cumulative ./verify.sh was NOT run (T38 §1.3).
- commands.ts's `undo`/`redo` → `edit.undo`/`edit.redo` rename was already
  in the tree (spec-writer 14:5x edit, test-commands 6/6 green) — I did not
  write it, only verified and built on it.

## NOT PROVEN

- The wiring lane (9.1/9.2): shell.ts mounts the five writers, the chords
  bind ⌘Z/⇧⌘Z, the workspace gate stays green with the lanes mounted —
  the wiring lane's act, not run here.
- edit-graph and edit-timeline (the wave-4 editors) — other lanes.
- The real-browser feel of every edit, the pixel affordances, and all
  visual verdicts — the user's acts (Face Law §9).
- The cumulative ./verify.sh on this tree (live writers; last full green:
  the 03:30 night close / 04:2x-04:3x sweeps on earlier trees).
