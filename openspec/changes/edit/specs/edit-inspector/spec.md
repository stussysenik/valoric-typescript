# Spec: edit-inspector — editable inspector fields

The falsifiable claim (design.md region contract, "Design | inspector panel …
Arrives later (edit)"): **a value the inspector shows is a value the inspector
can change — a focused field, typed, journaled as one op through the same
append path, refused by name before any append.** The inspector is a writer
projection of the folded state, never a form with its own model.

## ADDED Requirements

### Requirement: leaf integer fields are editable

A leaf integer field in the inspector SHALL be editable by typing; the
commit SHALL journal one `set` op on the selected node's path; the fold
SHALL show the new value; undo SHALL restore the old value.

#### Scenario: edit a field, undo restores

- GIVEN a selected box `root/0` with field `x = 10` in the inspector
- WHEN the user types 42 and commits
- THEN the fold holds `root/0.x = 42`
- AND undo restores `x = 10` — one op, one undo

#### Scenario: structured rows refuse editing

- GIVEN an inspector showing a structured row (a node's nested shape)
- WHEN the user attempts to type into it
- THEN the field refuses by name (`edit_inspector_not_editable`)
- AND zero bytes are appended

### Requirement: the edit is grammar-gated, never a raw write

The committed value SHALL pass through the same grammar gate a gesture's op
faces; a value outside the field's declared bounds SHALL refuse by name
(`edit_inspector_out_of_bounds`) and leave the document byte-identical.

#### Scenario: out-of-bounds value refuses

- GIVEN a field typed as `0..=100`
- WHEN the user types 200 and commits
- THEN the refusal names the field and the bound (`edit_inspector_out_of_bounds`)
- AND the document is byte-identical

## The refusals

| Construct | Refusal |
|---|---|
| Editing a structured (non-leaf) row | `edit_inspector_not_editable` |
| A value outside the field's declared bounds | `edit_inspector_out_of_bounds` |
| An edit that bypasses the grammar gate | `edit_not_document_event` |

## The round trip (the gate)

1. A typed value folds to the new leaf; re-emit renders it.
2. Undo restores the prior value byte-for-byte.
3. Each refusal is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell is green. This lane owns `ts/workspace/edit-inspector.ts`
+ `ts/workspace/test-edit-inspector.ts` — never `shell.ts`.
