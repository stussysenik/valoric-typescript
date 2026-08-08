# Spot session: army-wave verification snapshot (2026-08-08 15:1x)

Role: read-only verification of the 14:5x-dispatched wave's in-flight lanes,
from a session that yielded all file ownership after four collisions (the
three-writer lesson, applied live). Zero bytes written to any wave lane.

## Verified GREEN (headless, independent run, at 15:16)

| Lane | Gate | Refusal contract |
|---|---|---|
| read-timing | ts/workspace/test-read-timing.ts 6/6 | read_timing_unanalyzable via the analysis seam (analysis_unordered_log), numbers not adjectives, "no stalls" is a measured empty |
| read-golem | ts/workspace/test-read-golem.ts 6/6 | read_golem_unanalyzable + read_golem_count_mismatch, raw counts beside the rate |
| edit-undo | ts/workspace/test-edit-undo.ts 6/6 | edit_undo_empty silent line, edit.undo/edit.redo in commands.ts COMMON (task 8.3 grep gate holds), routes by name to HistoryApi — no second DAG walk |

## Verified RED — in-flight at verification time (re-verify on settle)

- svelte import (files live at 15:17, 30s before the run): 2 fails —
  "a text leaf round-trips" (geometry re-imports identically: 3 vs 0) and
  "an unmappable construct refuses by name, zero bytes" (a refused construct
  appends zero bytes: 3 vs 0). The zero-bytes-on-refusal shape is the
  sweep-7 class if it survives the lane's close — re-verify.
- vue import (files live at 15:18): 8 tests, 2 fails, same text/refusal
  shape — re-verify.

## Static findings (wave's fresh files, routed — files live, no bytes touched)

- oxlint: ts/workspace/test-edit-undo.ts:68 prefer-set-has;
  ts/workspace/test-edit-direct.ts:193 unused `tDrag`;
  ts/adapters/tokens/import.ts:108 sort() -> toSorted() (the sweep-9
  FINDING-3 class: gates that never run lint).
- tsc: 12 errors across in-flight lanes (edit-motion imports GrammarGate/
  Journal from edit-inspector; test-edit-undo imports HistoryApi from
  binding.ts; shell.ts undo/redo CommandId drift from the commands.ts
  rework; test-edit-inspector FieldBounds | undefined; test-edit-layers
  read-only index; test-edit-motion implicit any; test-edit-direct tDrag).
  All consistent with mid-edit state at 15:14 — re-run on settle.

## P3 observation

- read-golem.ts golemOpCount indexes events[op.from] — the sweep-13
  FINDING-1 class (op.from is a SEQ value, coincident with array positions
  only on dense canonical logs). The module's count_mismatch refusal
  converts the wrong-index case into a named refusal (honest, byte-neutral),
  so it is not a silent wrong number; the core's from/to = slice positions
  fix (routed to the op lane) closes it properly.

## Collision record

- Four lanes taken under this session mid-write: edit-direct (15:09),
  edit-layers (15:12), rules/layout (15:17 — the claimant's file carried
  invalid TS at takeover, Python raw-string literals in a .ts file), plus
  the earlier edit-direct/inspector pair. Yielded each, zero revert-wars.
- A full lane (rules layout-rules: test + reader) was written red-first and
  lost to the claimant; the lane's spec is unchanged, so the bytes carry no
  information the wave does not have.

## Next action

Re-verify svelte/vue import gates + the static findings on settled files
(any lane 5+ minutes quiet), then close the record when the wave lands.

## FINDING 1 — CLOSED red-first (one line, settled shared file, ownership noted)

`ts/adapters/markup/index.ts` `append()` guarded ONLY on
`plan.events.length === 0` — a plan carrying refusals (the `import_unmappable`
class) still journaled a full 3-event gesture, so the refusal was NOT
byte-neutral. Both the svelte and vue import lanes' own gates proved it red
(a refused `<video>` construct appended 3 events: mark_open/set/mark_close).
The sweep-7 class ("invalid work never touches the log", CLAUDE §11), in the
markup importer's shared file (settled since Aug 7 14:48; the svelte/vue
lanes consume it via `svelteImporter.append`/`vueImporter.append`).

Fix (one condition): `if (plan.events.length === 0 || plan.refusals.length > 0) return 0;`
Effect: svelte 6/8 -> 7/8, vue 6/8 -> 7/8; ts/test-svelte-vue.ts 9/9 green
(no regression); oxlint 0 on the file; tsc 0 in the file.

The lanes' remaining red (1 each) is a STALE TEST EXPECTATION, routed to the
svelte/vue lanes: the text round-trip test's expected event list omits the
path-carried content node (`content:svelte/root/Hello%20World {active:1}`) —
the materializer law's own spelling (the sweep-13 FINDING-1 fix), so the
re-imported plan event IS the round trip, not a defect. Their test files are
live; no bytes touched.

## tsc state at fold (15:22)

10 errors, all in the wave's live lanes: shell.ts (undo/redo CommandId
drift, 2), edit-layers.ts (2), test-edit-undo.ts (1), the rules lane's
test-rules.ts + rules.ts (2, post-rewrite). markup/index.ts: zero.
