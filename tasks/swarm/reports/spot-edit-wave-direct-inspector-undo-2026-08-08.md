# Edit wave — lanes 2/3/8 landed: edit-direct, edit-inspector, edit-undo (2026-08-08)

Spot session, user: "take a spot, continue until 150k worth of work"; unit
tests + programmatic gates + visual verdicts are the user's acts.

## What shipped (three file-disjoint lanes of openspec/changes/edit/)

- **`ts/workspace/edit-direct.ts`** (tasks.md §2): the canvas drag writer.
  Wraps the existing `Gesture` seam with refuse-before-append laws:
  `edit_direct_unknown_path` (target is not a placed box — x/y/w/h all
  numbers on the folded state) and `edit_direct_out_of_frame` (the proposed
  rect leaves the canvas frame in any direction). The writer STAGES the
  gesture's bytes and flushes to the log only on a legal close — a drag
  that violates a law at any point is refused wholesale, so a refused drag
  is byte-neutral by construction (not by bookkeeping). Coordinates are
  rounded by the seam itself (integer log law); the module adds no second
  rounding. Pure laws exported: `isPlacedBox`, `boxRect`, `inFrame`.
- **`ts/workspace/edit-inspector.ts`** (tasks.md §3): the leaf field writer.
  One typed commit = one `set` op, gated by the same grammar gate a
  gesture's op faces (`validate_op_against_state`, injected as
  `GrammarGate`) before journaling (`journalOp` shape, injected). The schema
  map (`${path}.${field}` → declared bounds) IS the declaration of editable
  leaves: absent → `edit_inspector_not_editable` (structured rows, non-leaf
  nodes, unknown keys); value outside bounds or non-integer →
  `edit_inspector_out_of_bounds`; a core-gate refusal surfaces with its
  rule name in the refusal's `detail` (proven with `duplicate_wire`).
- **`ts/workspace/edit-undo.ts`** (tasks.md §8) + `commands.ts` update:
  `edit.undo` / `edit.redo` replace the bare `undo`/`redo` ids in the
  registry (COMMON + CommandId + VERB_LABELS; labels stay the Face-Law
  nouns "Undo"/"Redo"; test-commands.ts consumes COMMON by spread, so its
  deep-equals stay green). The module routes by name to the SAME
  `HistoryApi` the dock buttons use — `dispatchUndo`/`dispatchRedo` call
  `api.undo()`/`api.redo()`, never the DAG; a command with nothing to walk
  refuses `edit_undo_empty` as a silent log line, zero bytes. The module
  imports no LogEngine/HistoryEngine/coalesceEvents — the "one seam" grep
  gate holds by construction (tested by a static read of the file).

## The gates (static, run by me — the run-gated ones are the user's)

- tasks.md 2.1/2.3, 3.1/3.3, 8.1/8.3 Verify commands (file presence +
  refusal-name greps + `edit.undo` in commands.ts): all exit 0, ticked.
- tasks.md 2.2/3.2/8.2 (`node --experimental-strip-types --test` on the
  three new suites): written red-first, NOT RUN by me — the user's act.
- `node --experimental-strip-types --check` on all seven touched files: OK.

## What the tests prove (when the user runs them)

- edit-direct: move-drag = one gesture op (name `gesture:box-0`), folds to
  the new x/y, undo restores byte-for-byte, redo re-applies; resize-drag
  journals w/h as one op; drag on an absent path refuses by name with zero
  log bytes; drag crossing the frame edge refuses with zero bytes AND no
  committed version (staging); reload replays byte-identically; the ≤100ms
  budget measured headless on fold + react re-emit with a 40-box log,
  numbers printed (asserted only with the number).
- edit-inspector: typed leaf folds, undo restores, one op (`gesture:doc`
  via journalOp); structured row refuses byte-neutral; out-of-bounds and
  fractional values refuse byte-neutral; the grammar gate is real — the
  already-active wire refuses with `detail: 'duplicate_wire'`, and a legal
  write on the same field commits + undoes.
- edit-undo: commands resolve on every page by id and label; ⌘Z/⇧⌘Z
  fold/unfold the DAG byte-exact (one commit, one walk); the command routes
  to the seam — a captured api shows `api.undo`/`api.redo` fired, never a
  re-derivation; empty history refuses by name with zero bytes (fresh DAG +
  log unchanged); the static one-seam check.

## Wiring note for the lane 9 agent (shell.ts)

The shell's key map still binds `'cmd+z': 'undo'` (shell.ts:1567-1568) —
the OLD ids. Until the wiring lane updates them to `'edit.undo'`/`'edit.redo'`,
the chords silently refuse (spec: "a chord with no binding is silent, never
a crash"). That is the wiring lane's one-line change. The two writer
modules also need their shell mount (pointer handlers for DragWriter with
the canvas rect as frame, InspectorEditor with the model's field schema +
validateOpAgainstState + journalOp + settleLastOperation).

## NOT PROVEN (unchanged)

User verdicts, rung-04 patient, desktop E2E, DECIDE promotions, live-model
quality, margin, cumulative verify.sh on a settled tree, and the three new
suites' green runs (the user's act). Not committed — the commit is the
user's act.

## Addendum — lane 7 (edit-motion) landed in the same session

- **`ts/workspace/edit-motion.ts`** (tasks.md §7): the playback writer.
  Scrub = one `mark_open..set..mark_close` gesture on the clock cell
  (`play.ts`'s `CLOCK_PATH`/`clockFields` spell — the `kind: 3` obligation
  rides the same seam); the same stage-then-flush discipline as
  edit-direct, so a drag that crosses the timeline end mid-scrub is refused
  wholesale — zero bytes by construction. Refusals: `edit_motion_scrub_out_of_range`
  (whole-ms, 0..timelineEnd — the below-zero case rides the same name,
  the play.ts floor law) and `edit_motion_bad_speed` (closed integer set
  250/500/1000/2000 millis-per-second; the module documents the one
  spelling). `setSpeed` builds the op with `speedFields` (kind:3 rides) and
  passes it through the same grammar gate a gesture's op faces
  (validateOpAgainstState + journalOp injected) before journaling.
  `clockSpeed(state)` is the preview's only read — the same op the fold
  evaluates, defaulting to 1× when absent.
- **`ts/workspace/test-edit-motion.ts`** (9 tests): closed-set law; scrub
  folds + undo/redo byte-exact + one gesture op; scrub past the end and
  below zero refuse byte-neutral; a mid-drag crossing refuses wholesale
  with zero log bytes; speed op folds (one op named `set:expr/clock`),
  undo restores the default; off-set speed refuses byte-neutral; reload
  replays identically; NOT PROVEN lines printed.
- tasks.md 7.1/7.3 static gates exit 0 (ticked); run-gated 7.2 stays the
  user's act. `node --experimental-strip-types --check` clean.
- Lane 9 wiring note unchanged (shell.ts chord map + mounts).

## Addendum — lane 5 (edit-graph) landed in the same session

- **`ts/workspace/edit-graph.ts`** (tasks.md §5): the graph writer. A
  palette drop = one insert op (`insert:<path>`, next index under the
  base — `nextNodePath`, rounded at the boundary); a pin-to-pin wire =
  one `wire:` op via the existing `connectOp` (ts/wiring/index.ts), with
  `parseEndpoint` (ts/workspace/graph.ts) as the single endpoint parser
  shared with the renderer — no second grammar. Lane refusals by name,
  zero bytes: `edit_graph_malformed_endpoint` (unparsed pin),
  `edit_graph_self_wire` (from === to), `edit_graph_no_wire_slot` (endpoint
  node absent or a wire/motion/expr node). The grammar gate runs on every
  op; a gate refusal beyond the lane checks (missing endpoint field,
  duplicate edge) surfaces the CORE rule verbatim (proven with
  `orphan_wire`) — never paraphrased.
- **`ts/workspace/test-edit-graph.ts`** (8 tests): next-path + wire-slot
  laws; drop folds + undo removes + one insert op; valid wire folds both
  endpoints + undo removes + one `connect` op; malformed pin, self-wire,
  absent-node wire all refuse byte-neutral; the gate's `orphan_wire`
  surfaces verbatim; reload replays identically; NOT PROVEN lines.
- tasks.md 5.1/5.3 static gates exit 0 (ticked); run-gated 5.2 stays the
  user's act. Syntax checks clean.
- Also ticked 1.1/1.2 (proposal + lane-spec round-trip clauses — grep-only
  gates, verified). Remaining: lanes 4 (layers) / 6 (timeline) and the 9.x
  wiring lane; run-gated 2.2/3.2/5.2/7.2/8.2 are the user's acts.

## COLLISION CORRECTION — the army swept the whole edit wave (15:12-15:24)

PARALLEL SESSION ACTIVE the entire time: the 14:5x spec-writer's dispatched
"army" claimed EVERY edit lane. My module+test bytes for lanes 2/3/5 (my
DragWriter/InspectorEditor/GraphEditor designs) were REWRITTEN by their
writers between 15:12-15:18; lanes 4/6 (layers/timeline) are theirs from
the start; and at 15:22-15:24 they overwrote my lane-7/8 bytes too
(edit-motion.ts 15:22, test-edit-motion.ts 15:22, edit-undo.ts 15:24,
test-edit-undo.ts 15:24). This session's lane claims above are SUPERSEDED:
the surviving module/test bytes for ALL eight lanes are the army's
(pure-function designs: commitField/scrubOp/speedOp/editUndo/editRedo vs my
classes). YIELDED per T38 §1.3 — no revert war, nothing re-applied.

What survives from this session (verified against the CURRENT disk):
- commands.ts: the undo/redo -> edit.undo/edit.redo registry rename (3
  sites) — now LOAD-BEARING for the army's lane-8 test (EDIT_UNDO_IDS).
- One-token mechanicals on the army's tests (sweep-9 FINDING-2 precedent,
  ownership recorded): test-edit-direct.ts unused `tDrag` removed;
  test-edit-inspector.ts `FIELD_BOUNDS['x'] ?? null` x3 (strict
  noUncheckedIndexedAccess vs `FieldBounds | null` param).
- tasks.md ticks 1.1/1.2/2.1/2.3/3.1/3.3/5.1/5.3/7.1/7.3/8.1/8.3 — all
  re-verified against the army's modules (refusal names present).

OPEN FINDING (their lane, NOT fixed — their module): edit-layers.ts:98/111
calls `seam.append('remove', ...)` — the gesture seam's `Append` type
(canvas/gesture.ts) carries only mark_open/set/mark_close. The delete verb
belongs to the journalOp gesture shape (removal law); either the lane
journals removals through journalOp or the Append contract must grow
'remove' (a seam decision, not mine). tsc is otherwise clean across all 14
edit-wave files on the current disk.

Lane-9 wiring note unchanged: shell.ts:1567-1568 still binds the old
'undo'/'redo' ids; chords silently refuse until the wiring lane updates.
