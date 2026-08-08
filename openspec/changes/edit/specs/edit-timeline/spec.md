# Spec: edit-timeline — the timeline editor (wave 4)

The falsifiable claim (design.md: "Motion page has a timeline … track editing,
keyframe placement [arrives later (edit)]"; PRODUCT-FULL §4 motion verb):
**the Motion page's timeline is an editor — tracks are added and removed,
keyframes are placed and moved, and every act journals ordinary document
events with an explicit time field, refused by name before any append.** The
timeline stays a projection: durations and keyframes are document data
(`ts/workspace/timeline.ts` ruler laws hold), the editor writes it, nothing
holds a parallel timeline.

## ADDED Requirements

### Requirement: keyframe placement journals an explicit-time op

Placing a keyframe on a track SHALL journal one op carrying the keyframe's
explicit time (`t_key`) and value as integer fields — never the injected
clock `t`, which the fold does not read (T5). The folded state SHALL hold the
keyframe; undo SHALL remove it; the ruler SHALL extend to cover it (the
`rulerEnd` law).

#### Scenario: place a keyframe, undo removes it

- GIVEN a motion track at `motion:0` with duration 500
- WHEN a keyframe is placed at time 250, value 90
- THEN the fold holds the keyframe {t_key:250, value:90}
- AND undo removes it — one op, one undo

#### Scenario: a keyframe beyond the ruler extends it

- GIVEN a ruler ending at 500ms
- WHEN a keyframe is placed at 600ms
- THEN the ruler end becomes 600ms (the `rulerEnd` law)
- AND the keyframe folds

### Requirement: track add/remove is one undoable gesture

Adding a track SHALL journal one insert op; removing a track SHALL journal
one remove op (and, like layers, refuse by name if the track has keyframes
that would be orphaned — `edit_timeline_has_keyframes` — unless the lane
documents and tests a re-parenting law). The motion vocabulary
(`ts/motion/index.ts`) is the single typed boundary both the preview and the
editor use.

#### Scenario: remove an empty track, refuse a keyframed one

- GIVEN tracks [T0, T1] where T1 has one keyframe
- WHEN T0's remove is pressed
- THEN the fold holds [T1]
- AND when T1's remove is pressed, it refuses (`edit_timeline_has_keyframes`)
- AND zero bytes are appended for the refusal

## The refusals

| Construct | Refusal |
|---|---|
| A keyframe without an explicit time field | `edit_timeline_missing_time` |
| A keyframe off the open time axis | `edit_timeline_bad_time` |
| Removing a track that still carries keyframes | `edit_timeline_has_keyframes` |
| An edit that bypasses the append path | `edit_not_document_event` |

## The round trip (the gate)

1. A keyframe folds with its explicit time; the preview reads it via the
   motion seam.
2. Undo removes the keyframe / restores the track byte-for-byte.
3. Each refusal is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell and the timeline seam (`ts/workspace/timeline.ts`) are
green. This lane owns `ts/workspace/edit-timeline.ts` +
`ts/workspace/test-edit-timeline.ts` — never `shell.ts`.
