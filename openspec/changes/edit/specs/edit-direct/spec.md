# Spec: edit-direct — canvas direct manipulation ≤100ms

The falsifiable claim (design.md region contract, "Design | canvas …
Arrives later (edit)"): **a drag on the canvas moves or resizes a placed box
through the same append → coalesce → commit path the pointing verb already
uses, and the fold + re-emit completes in ≤100ms.** Direct manipulation is a
projection of the gesture seam (`ts/canvas/gesture.ts`), never a second
writer.

## ADDED Requirements

### Requirement: move-drag journals one move gesture

A pointer drag on a placed box SHALL journal `mark_open..set{x,y}..mark_close`
through the existing Gesture seam, with every coordinate rounded at the
boundary (integer log law). The folded state SHALL move the box; undo SHALL
restore the pre-drag position; the drag SHALL be one op, not a field edit.

#### Scenario: drag moves a box, undo restores

- GIVEN a document with a box at `root/0` {x:10, y:10}
- WHEN a pointer drags the box to (40, 25)
- THEN the fold holds `root/0` {x:40, y:25}
- AND undo restores {x:10, y:10} — one op, one undo

#### Scenario: resize-drag journals w/h

- GIVEN a selected box with a resize grip
- WHEN the grip drags to (80, 60)
- THEN the fold holds the box {w:80, h:60}
- AND the drag is one undoable op

### Requirement: the ≤100ms budget is a headless number

The move-drag's fold + re-emit SHALL complete in ≤100ms measured headless
(the hot-reload falsifier's harness, `ts/measure-hot-reload.ts`), and the
measurement SHALL be printed, never asserted green without a number.

#### Scenario: the budget is printed

- GIVEN the falsifier harness
- WHEN a move-drag folds and re-emits
- THEN the measurement prints the fold ms and re-emit ms
- AND both are ≤100

### Requirement: refusals by name, zero bytes

A drag targeting a path that is not a placed box SHALL refuse by name and
append zero bytes; a drag that would place a box outside the frame SHALL
refuse by name.

#### Scenario: drag on empty canvas refuses

- GIVEN a document with no box at the pointer
- WHEN a pointer drags
- THEN the gesture refuses (`edit_direct_unknown_path`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| Drag targeting a path that is not a placed box | `edit_direct_unknown_path` |
| Drag placing a box outside the frame | `edit_direct_out_of_frame` |
| An edit path that bypasses the append→coalesce→commit path | `edit_not_document_event` |

## The round trip (the gate)

1. A move-drag folds to the moved box; re-emit renders it at the new x/y.
2. Undo restores the pre-drag state byte-for-byte.
3. The ≤100ms number is printed by the falsifier harness.
4. Every refusal above is enforced by name and byte-neutral.
5. A reload replays byte-identically and boots clean (T23).

## Precondition

The workspace shell and the canvas gesture seam are green (workspace change).
This lane owns `ts/workspace/edit-direct.ts` + `ts/workspace/test-edit-direct.ts`
— never `shell.ts`.
