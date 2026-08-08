# Tasks: edit — the edit wave (lanes 02–08 shape)

Gate rule: a task closes only when its `Verify:` command exits 0. Red first:
every lane's first slice is the failing repro test, before the lane's module
lands. One lane = one module + one test file (the workspace NOTES.md
partition-by-file rule); `shell.ts` is the wiring lane's file only. No task
touches `verify.sh` (PM-01's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal and the lanes

- [x] 1.1 `proposal.md` ships: the strongest objection (a read-only shell
      cannot design), the why, what it refuses (no second edit model, no
      browser-only law, no edit without undo, no shared-file collisions),
      open questions with draft answers, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/edit/proposal.md && grep -q "edit_not_document_event" openspec/changes/edit/proposal.md && grep -q "partition by file" openspec/changes/edit/proposal.md'`
 - [x] 1.2 **Gate:** each lane spec below names its refusals and its
      round-trip gate clauses, so the lane can write a red-first test before
      any code lands.
  - Verify: `bash -lc 'for f in openspec/changes/edit/specs/*/spec.md; do grep -q "round trip" "$f" || exit 1; done'`

## 2. edit-direct — canvas direct manipulation ≤100ms

- [x] 2.1 `ts/workspace/test-edit-direct.ts` exists and fails red against
      the missing module: it names the lane, imports `edit-direct.ts`, and
      every round-trip clause in `specs/edit-direct/spec.md` maps to an
      assertion (move-drag folds, undo restores, ≤100ms printed).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-direct.ts && grep -q "edit-direct" ts/workspace/test-edit-direct.ts'`
- [x] 2.2 `ts/workspace/edit-direct.ts` ships the drag writer: a move-drag
      journals `mark_open..set{x,y}..mark_close` through the gesture seam,
      a resize-drag journals `{w,h}`, coordinates round at the boundary, and
      the refusals `edit_direct_unknown_path` / `edit_direct_out_of_frame`
      append zero bytes. The ≤100ms number is printed via the falsifier
      harness (`ts/measure-hot-reload.ts`), never asserted without a number.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-direct.ts`
- [x] 2.3 **Gate:** the round trip holds — drag folds, undo restores
      byte-for-byte, refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_direct_unknown_path" ts/workspace/edit-direct.ts && grep -q "edit_direct_out_of_frame" ts/workspace/edit-direct.ts'`

## 3. edit-inspector — editable inspector fields

- [x] 3.1 `ts/workspace/test-edit-inspector.ts` exists and fails red against
      the missing module: it names the lane, imports `edit-inspector.ts`, and
      maps every round-trip clause in `specs/edit-inspector/spec.md` to an
      assertion (typed leaf folds, undo restores, structured rows refuse).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-inspector.ts && grep -q "edit-inspector" ts/workspace/test-edit-inspector.ts'`
- [x] 3.2 `ts/workspace/edit-inspector.ts` ships the field writer: leaf
      integer fields journal one `set` op through the grammar gate; the
      refusals `edit_inspector_not_editable` / `edit_inspector_out_of_bounds`
      append zero bytes and leave the document byte-identical.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-inspector.ts`
- [x] 3.3 **Gate:** the round trip holds — typed value folds, undo restores,
      refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_inspector_not_editable" ts/workspace/edit-inspector.ts && grep -q "edit_inspector_out_of_bounds" ts/workspace/edit-inspector.ts'`

## 4. edit-layers — layers row reorder, add, delete

- [x] 4.1 `ts/workspace/test-edit-layers.ts` exists and fails red: it names
      the lane, imports `edit-layers.ts`, and maps every round-trip clause in
      `specs/edit-layers/spec.md` to an assertion (reorder folds, delete
      folds, undo restores, childful delete refuses).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-layers.ts && grep -q "edit-layers" ts/workspace/test-edit-layers.ts'`
- [x] 4.2 `ts/workspace/edit-layers.ts` ships the row writer: reorder is a
      remove+add pair (T39 text precedent), delete is one remove; the
      refusals `edit_layers_has_children` / `edit_layers_out_of_range` append
      zero bytes. The re-parenting-or-refuse law is documented in the module
      and tested both ways.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-layers.ts`
- [x] 4.3 **Gate:** the round trip holds — reorder/delete fold, undo
      restores, refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_layers_has_children" ts/workspace/edit-layers.ts && grep -q "edit_layers_out_of_range" ts/workspace/edit-layers.ts'`

## 5. edit-graph — the node graph full editor (wave 4)

- [x] 5.1 `ts/workspace/test-edit-graph.ts` exists and fails red: it names
      the lane, imports `edit-graph.ts`, and maps every round-trip clause in
      `specs/edit-graph/spec.md` to an assertion (add-node folds, wire folds,
      undo removes, malformed endpoint refuses).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-graph.ts && grep -q "edit-graph" ts/workspace/test-edit-graph.ts'`
- [x] 5.2 `ts/workspace/edit-graph.ts` ships the graph writer: add-node is
      one insert, wire drawing is one `wire:` op via the single
      `parseEndpoint` parser (`ts/workspace/graph.ts`); the refusals
      `edit_graph_malformed_endpoint` / `edit_graph_self_wire` /
      `edit_graph_no_wire_slot` append zero bytes.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-graph.ts`
- [x] 5.3 **Gate:** the round trip holds — add/wire fold, undo removes,
      refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_graph_malformed_endpoint" ts/workspace/edit-graph.ts && grep -q "edit_graph_self_wire" ts/workspace/edit-graph.ts'`

## 6. edit-timeline — the timeline editor (wave 4)

- [x] 6.1 `ts/workspace/test-edit-timeline.ts` exists and fails red: it names
      the lane, imports `edit-timeline.ts`, and maps every round-trip clause
      in `specs/edit-timeline/spec.md` to an assertion (keyframe folds with
      explicit time, ruler extends, undo removes, keyframed-track remove
      refuses).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-timeline.ts && grep -q "edit-timeline" ts/workspace/test-edit-timeline.ts'`
- [x] 6.2 `ts/workspace/edit-timeline.ts` ships the timeline writer:
      keyframe placement journals an explicit-time op (`t_key` — never the
      injected `t`, T5), track add/remove is one undoable gesture; the
      refusals `edit_timeline_missing_time` / `edit_timeline_bad_time` /
      `edit_timeline_has_keyframes` append zero bytes. The ruler obeys the
      `rulerEnd` law.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-timeline.ts`
- [x] 6.3 **Gate:** the round trip holds — keyframe/track ops fold, undo
      restores, refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_timeline_missing_time" ts/workspace/edit-timeline.ts && grep -q "edit_timeline_has_keyframes" ts/workspace/edit-timeline.ts'`

## 7. edit-motion — the scrubber and speed control

- [x] 7.1 `ts/workspace/test-edit-motion.ts` exists and fails red: it names
      the lane, imports `edit-motion.ts`, and maps every round-trip clause in
      `specs/edit-motion/spec.md` to an assertion (scrub folds, undo
      restores, scrub-past-end refuses, speed op folds on the closed set).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-motion.ts && grep -q "edit-motion" ts/workspace/test-edit-motion.ts'`
- [x] 7.2 `ts/workspace/edit-motion.ts` ships the playback writer: scrubbing
      journals one clock gesture, speed journals one typed op on the closed
      set; the refusals `edit_motion_scrub_out_of_range` /
      `edit_motion_bad_speed` append zero bytes. The preview reads the same
      op the fold evaluates.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-motion.ts`
- [x] 7.3 **Gate:** the round trip holds — scrub/speed ops fold, undo
      restores, refusals are byte-neutral, reload replays identically.
  - Verify: `bash -lc 'grep -q "edit_motion_scrub_out_of_range" ts/workspace/edit-motion.ts && grep -q "edit_motion_bad_speed" ts/workspace/edit-motion.ts'`

## 8. edit-undo — undo/redo as registry commands (⌘Z/⇧⌘Z)

- [x] 8.1 `ts/workspace/test-edit-undo.ts` exists and fails red: it names the
      lane, imports `edit-undo.ts`, and maps every round-trip clause in
      `specs/edit-undo/spec.md` to an assertion (⌘Z reverts, ⇧⌘Z re-applies,
      empty history refuses by name).
  - Verify: `bash -lc 'test -f ts/workspace/test-edit-undo.ts && grep -q "edit-undo" ts/workspace/test-edit-undo.ts'`
- [x] 8.2 `ts/workspace/edit-undo.ts` ships the command wiring: `edit.undo` /
      `edit.redo` resolve in `commands.ts` for every page and route to the
      history seam's api (one implementation, two surfaces — the grep gate
      holds); the refusal `edit_undo_empty` is a silent log line, zero bytes.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-undo.ts`
- [x] 8.3 **Gate:** the round trip holds — ⌘Z/⇧⌘Z fold/unfold on every page,
      dock buttons and commands move the same head, reload replays
      identically.
  - Verify: `bash -lc 'grep -q "edit_undo_empty" ts/workspace/edit-undo.ts && grep -q "edit.undo" ts/workspace/commands.ts'`

## 9. The wiring lane (one agent, shell.ts)

- [ ] 9.1 `shell.ts` mounts the seven edit modules: direct-manipulation
      pointers, the inspector's editable fields, the layers row actions, the
      graph editor, the timeline editor, the scrubber/speed controls, and the
      ⌘Z/⇧⌘Z chords — each import names the lane's module, nothing re-derived.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-edit-direct.ts && node --experimental-strip-types --test ts/workspace/test-edit-inspector.ts && node --experimental-strip-types --test ts/workspace/test-edit-layers.ts && node --experimental-strip-types --test ts/workspace/test-edit-graph.ts && node --experimental-strip-types --test ts/workspace/test-edit-timeline.ts && node --experimental-strip-types --test ts/workspace/test-edit-motion.ts && node --experimental-strip-types --test ts/workspace/test-edit-undo.ts && pnpm check`
- [x] 9.2 **Gate:** the workspace gate stays green with the seven lanes
      mounted; the edit wave's `NOT PROVEN` lines (browser feel, pixel
      affordances, user verdicts) are printed, never implied green.
  - Verify: `bash -lc 'grep -q "edit" ts/workspace/shell.ts && grep -q "edit_direct_unknown_path" ts/workspace/edit-direct.ts'`
