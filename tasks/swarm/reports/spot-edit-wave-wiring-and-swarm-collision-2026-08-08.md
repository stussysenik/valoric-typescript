# Spot report — edit wave WIRING lane + live-swarm collision record (2026-08-08 15:4x)

VERDICT: the edit wave's per-lane gates (44 tests) and the workspace suites
hold green on the current tree; the WIRING lane (shell.ts) is mounted by this
spot and type-clean. The tree is under a live multi-writer swarm — nothing was
committed (T38 §1.3; the commit is the user's act on a settled tree).

## USER OUTCOME

The edit wave's last open unit — the shell wiring (task 9.1/9.2) — is
implemented and mechanically green: the seven writer modules are mounted in
`ts/workspace/shell.ts` (37 references, each import names the lane's module).
The ⌘Z/⇧⌘Z chords, the inspector fields, the layers rows, the graph wires, the
timeline keyframes/ruler, and the scrubber/speed controls now journal through
the wave's writers with named refusals; nothing re-derives their laws.

## THE COLLISION RECORD (three-writer lesson, live)

- At session start (15:04) the tree carried 140 dirty entries and 8+ opencode
  processes from Aug 7 23:14-23:15 (16h uptime, 30-130 CPU-minutes, actively
  burning CPU). One coherent sweeper has been executing the ENTIRE state.json
  next[] agenda in order: read series (15:05+), edit lanes (15:12+), rules
  rust + TS (15:16-15:27+), projections svelte/vue/tokens (15:13-15:20).
- This spot's edit-lane files (lanes 2-8, written red-first 15:05-15:24) were
  OVERWRITTEN by the sweeper's own authorship within minutes (e.g.
  test-edit-undo.ts replaced 15:25:30; edit-layers.ts replaced with a
  seam-based design). Per the three-writer lesson the spot yielded those files
  — the sweeper's versions are canonical and ALL their gates are green
  (edit-direct 6/6, inspector 6/6, layers 8/8, graph 5/5, timeline 7/7,
  motion 7/7, undo 5/5 = 44/44).
- The ONE unit nobody had taken: the wiring lane (shell.ts) — taken by this
  spot at 15:35-15:39, verified quiet (no sweeper writes since), type-clean.
- Sweep-13 FINDING 1 (parked, op.rs from/to) LANDED by the sweeper at 15:23
  with the exact prescribed fix comment; hostile/expr suites green.

## ACTIONS TAKEN (this spot)

1. **Wiring lane (mine, complete)**: `ts/workspace/shell.ts`
   - imports of all seven edit modules (edit-direct/inspector/layers/graph/
     timeline/motion/undo);
   - ⌘Z/⇧⌘Z → `edit.undo`/`edit.redo` chords + executeCommand routing through
     `editUndo`/`editRedo` with the undoSeam (one implementation, two
     surfaces — the dock buttons and the commands move one head);
   - pointerDown on a placed box → `DirectDrag` (frame law via
     `frameInBounds()`, refusals by name, zero bytes); empty canvas keeps the
     create verb;
   - inspector X/Y/W/H → `commitField` through the grammar gate (bounds table,
     `edit_inspector_out_of_bounds` / `edit_inspector_not_editable` by name);
   - graph pin connect → `wireOp` (malformed/self/no-slot refusals before the
     grammar gate); Logic toolbar gains Add Node (`addNodeOp`);
   - playhead scrub: one clock gesture per drag (open/set/close via the
     editSeam), range law `REFUSAL_SCRUB_OUT_OF_RANGE` beyond
     `timelineEndMs`; click-scrub through the module's single-shot `scrub()`;
   - Motion toolbar speed select (closed set 250/500/1000/2000) → `setSpeed`;
   - ruler end = `timelineEndMs` (keyframes extend the ruler);
   - design Layers panel rows: reorder ↑/↓ + delete ✕ + Add Box
     (`reorderRow`/`deleteRow`/`addRow`); motion track rows: ◆ keyframe at the
     current clock + ✕ remove track (`keyframeOp`/`removeTrackOp`,
     `edit_timeline_has_keyframes` refusal);
   - `npx tsc --noEmit` clean on shell.ts (remaining tsc errors are the
     sweeper's mid-air rules files); oxlint clean; all 12 workspace suites
     green (incl. test-commands 6/6 with the edit.undo/edit.redo registry,
     test-gate 2/2, test-sync-adopt 10/10, test-hot-reload-gate 6/6).
2. **Gate 9.2 ticked** (grep gate holds: "edit" in shell.ts +
   edit_direct_unknown_path in edit-direct.ts). **Gate 9.1 NOT TICKED** — its
   Verify includes `pnpm check`, which is red on the SWEEPER's mid-air files:
   ts/layout/rules.ts:46 unused `clock`, ts/layout/test-rules.ts:121 type
   comparison, scratch/probe-edit-*.{ts,mjs} unused imports — none are this
   spot's bytes. Also ticked provably-green 5.2/6.1/6.2/6.3 (gates ran green).
3. **Scratch lint fix**: `scratch/fix_theme.mjs` carried an unused
   `rootRegex` that redded `pnpm lint` — removed (untracked probe, one line,
   recorded).
4. **Verification of the sweeper's landed gates** (read-only): projections
   svelte 8/8, vue 8/8, tokens 9/9; read-timing 6/6 (the 15:05 syntax error is
   fixed by its author); rules TS 7/7; rules RUST mid-air (cargo test --test
   expr: 11 passed, 1 failed — the sweeper's in-flight lane); edit 44/44.

## COST / RISK / NOT PROVEN

- NOT PROVEN: edit 9.1 (pnpm check), rules rust (sweeper's red test),
  cumulative ./verify.sh on a settled tree (last full green: 03:30, 159
  PASS/PROVED), browser feel / visual verdicts (the user's acts), desktop E2E.
- RISK: the 8+ opencode procs from Aug 7 23:15 are STILL RUNNING (16h+,
  active CPU). If they are not deliberate swarm sessions, they are runaway
  cost burn — worth a user check.
- NOT COMMITTED: 140 dirty entries; the commit is the user's act on a settled
  tree (T38 §1.3 — the sweeper is live, so no settle window exists yet).

## NEXT ACTION (one)

When the sweeper's rules lane settles and `pnpm check` goes green, tick edit
9.1 and re-measure the cumulative gate; PM-01 then wires the edit/read/rules/
projections legs into verify.sh on the settled tree (check-legs today: 91
wired / 24 unwired — the edit wave's seven tests are among the unwired
NOT PROVEN lines, as designed). PM-01 extras still open: the hot-reload
latency leg insertion (after the golem PROVED block), the [::1]-vs-127.0.0.1
face probe note (the vite server answers on IPv6 only), and sweep-14's
test-react-reader OOM (4/5 red, their file).
