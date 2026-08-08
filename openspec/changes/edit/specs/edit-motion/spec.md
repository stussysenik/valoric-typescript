# Spec: edit-motion — the scrubber and speed control

The falsifiable claim (design.md region contract, "Motion | toolbar …
Arrives later (edit)": scrubber, speed control): **the Motion page's toolbar
carries a scrubber and a speed control; scrubbing moves the playhead by
journaling one `mark_open..set..mark_close` gesture on the clock cell, and
the speed control journals one typed op — both undoable, both refusals by
name.** The playback state is a projection of the clock cell, never a
second timer the fold cannot see.

## ADDED Requirements

### Requirement: scrubbing journals one clock gesture

A scrub drag SHALL journal a `mark_open..set{t}..mark_close` gesture on the
clock path through the standard writer; the fold SHALL move the playhead to
the scrubbed time; undo SHALL restore the prior clock value. A scrub beyond
the timeline's end SHALL refuse by name (`edit_motion_scrub_out_of_range`).

#### Scenario: scrub the playhead, undo restores

- GIVEN a clock at t=100 and a timeline ending at 500
- WHEN the playhead is scrubbed to 320
- THEN the fold holds t=320
- AND undo restores t=100 — one gesture, one undo

#### Scenario: scrub past the end refuses

- GIVEN a timeline ending at 500
- WHEN the playhead is scrubbed to 600
- THEN the scrub refuses (`edit_motion_scrub_out_of_range`)
- AND zero bytes are appended

### Requirement: speed is a typed op on the closed set

The speed control SHALL journal one typed op whose value is from the closed
set (e.g. 0.25/0.5/1/2, encoded as integer millis per second or the
documented integer scale — one spelling, stated in the lane module). A value
outside the set SHALL refuse by name (`edit_motion_bad_speed`) before any
append; the preview SHALL read the same op the fold evaluates.

#### Scenario: set speed, undo restores

- GIVEN the clock at speed 1 (the default)
- WHEN the user picks speed 2
- THEN the fold holds the speed op's value
- AND undo restores the prior speed

## The refusals

| Construct | Refusal |
|---|---|
| A scrub beyond the timeline end | `edit_motion_scrub_out_of_range` |
| A speed outside the closed set | `edit_motion_bad_speed` |
| An edit that bypasses the append path | `edit_not_document_event` |

## The round trip (the gate)

1. A scrub folds to the new clock; the preview renders the new time.
2. Undo restores the prior clock value byte-for-byte.
3. Each refusal is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell, the play seam (`ts/workspace/play.ts`), and the motion
seam (`ts/motion/index.ts`) are green. This lane owns
`ts/workspace/edit-motion.ts` + `ts/workspace/test-edit-motion.ts` — never
`shell.ts`.
