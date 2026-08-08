# Spec: edit-undo — undo/redo as registry commands (⌘Z/⇧⌘Z)

The falsifiable claim (design.md: "Undo/redo are commands in the registry
(⌘Z/⇧⌘Z, edit wave) — commands own no region"): **undo and redo are commands
in the command registry, reachable from every page by id and by keyboard
(⌘Z/⇧⌘Z), bound to the same DAG walk the history dock's buttons use — one
implementation, two surfaces, no region owns them.** A command that has no
DAG to walk refuses by name (`edit_undo_empty`); a chord with no binding is
silent, never a crash.

## ADDED Requirements

### Requirement: undo/redo are registry commands on every page

`edit.undo` and `edit.redo` SHALL resolve as commands in the registry for
every page (design/logic/motion) — `ts/workspace/commands.ts`
`registryForPage` includes them — and the shell's key handler SHALL bind
⌘Z/⇧⌘Z to them. They SHALL dispatch to the same history API the dock uses
(`ts/workspace/history.ts`), so a page never needs its own undo.

#### Scenario: the command resolves on every page

- GIVEN a document with one op and a history dock
- WHEN the user presses ⌘Z on the design page
- THEN the fold reverts the op
- AND pressing ⇧⌘Z re-applies it

#### Scenario: no history refuses by name

- GIVEN a fresh document with no ops
- WHEN ⌘Z is pressed
- THEN the command refuses (`edit_undo_empty`) — silent log line, zero bytes
- AND the document is unchanged

### Requirement: one implementation, two surfaces

The dock's Undo/Redo buttons and the registry commands SHALL call the same
function — the history seam is the single implementation; a second undo
walk in the shell is refused by the grep gate (the registry command names
`history.ts`'s api, never re-derives the DAG).

#### Scenario: the grep gate holds

- GIVEN the shell and the command module
- WHEN the gate greps for a second DAG walk
- THEN only the history seam's walk exists
- AND the command module routes to it by name

## The refusals

| Construct | Refusal |
|---|---|
| Undo/redo with no DAG to walk | `edit_undo_empty` |
| A second undo implementation in the shell | (grep gate — one seam) |
| An edit that bypasses the append path | `edit_not_document_event` |

## The round trip (the gate)

1. ⌘Z/⇧⌘Z fold/unfold the DAG on every page.
2. The dock buttons and the commands move the same head.
3. The refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell, the command registry, and the history dock are green.
This lane owns `ts/workspace/edit-undo.ts` + `ts/workspace/test-edit-undo.ts`
and MAY touch `ts/workspace/commands.ts` — never `shell.ts` (the wiring
lane binds the chords).
