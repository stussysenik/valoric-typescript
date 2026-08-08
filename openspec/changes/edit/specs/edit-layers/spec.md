# Spec: edit-layers — layers row reorder, add, delete

The falsifiable claim (design.md region contract, "Design | layers panel …
Arrives later (edit)"): **the layers panel is a writer: a row reorders, adds,
or deletes a node through the same append path a gesture uses — reorder is a
remove+add pair (the T39 text precedent), delete is one remove, add is one
insert — each one undoable op.** The panel holds no parallel model; it
derives rows from the folded state and journals deltas.

## ADDED Requirements

### Requirement: reorder is one remove+add pair

Dragging a row to a new index SHALL journal a remove of the node and an add
at the new index (one gesture, two ops, one undo). The folded order SHALL
match the dragged order; undo SHALL restore the prior order.

#### Scenario: reorder a row, undo restores

- GIVEN rows [A, B, C]
- WHEN A is dragged below C
- THEN the folded order is [B, C, A]
- AND one undo restores [A, B, C]

#### Scenario: delete a row

- GIVEN rows [A, B, C]
- WHEN B's delete affordance is pressed
- THEN the fold holds [A, C] — B's node removed, children re-parented or refused
- AND undo restores [A, B, C] byte-for-byte

### Requirement: delete re-parenting is refused by name, never guessed

When a deleted node has children, the lane SHALL either re-parent them to the
deleted node's parent (one documented law) or refuse by name
(`edit_layers_has_children`) — never silently orphan them. The chosen law is
stated in the lane's module doc and tested both ways.

#### Scenario: childful delete refuses by name

- GIVEN rows [A [A1, A2], B]
- WHEN A's delete is attempted
- THEN the refusal names the child count (`edit_layers_has_children`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| Deleting a node with children (when not re-parenting) | `edit_layers_has_children` |
| A reorder to an index outside the row count | `edit_layers_out_of_range` |
| An edit that bypasses the append→coalesce→commit path | `edit_not_document_event` |

## The round trip (the gate)

1. A reorder folds to the dragged order; re-emit renders the new order.
2. Undo restores the prior order byte-for-byte.
3. Each refusal is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell is green. This lane owns `ts/workspace/edit-layers.ts`
+ `ts/workspace/test-edit-layers.ts` — never `shell.ts`.
