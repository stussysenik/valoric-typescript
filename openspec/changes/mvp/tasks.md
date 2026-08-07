# Tasks: mvp — hot reload, the generative side panel, projects

## 1. Projects

- [x] 1.1 `ts/projects.ts` — ProjectStore over a `Pick<Storage>` seam: list/create/
      rename/delete, per-project document key, last-open remembered. Pure of the DOM.
- [x] 1.2 `ts/persist.ts` — the document store's key is parameterized per project
      (`valoric:doc:<id>`); existing single-document behavior unchanged when no
      project exists.
- [x] 1.3 Shell — toolbar creation name becomes the open project's name; a labeled
      `Projects` control opens a popover (New / Open / Rename / Delete-with-confirm).
      Switching persists the current log, replays the chosen one, rebuilds the DAG,
      renders, and persists.
- [x] 1.4 **Gate:** node test drives the store through a fake Storage (create, switch,
      rename, delete, reopen byte-identical); browser E2E opens a project, draws,
      switches, and finds the first project's box back after a reload.

## 2. Generative side panel (Aspect)

- [x] 2.1 `ts/workspace/aspect.ts` — the dock: prompt input, Propose, frozen-prompt
      chips, proposal diff rows, Accept / Reject. Pure of the log: it takes a
      `propose` function and `onAccept`/`onReject` callbacks.
- [x] 2.2 Shell — the dock lives as a workspace sibling (like the timeline dock),
      toggled by a labeled `Golem` toolbar control on every page; `render()` refreshes
      it.
- [x] 2.3 Propose path — `propose(prompt, state)` through the golem seam, then the
      grammar gate via `validate_op_against_state`; refusal renders rule + path and is
      byte-neutral. Accept appends `w: "golem"` events for the op's `fwd` (as one
      gesture: mark-open … mark-close, so a reloaded DAG validates the whole proposal
      at once), commits the op to the DAG, persists, and re-renders. Reject discards.
      A proposal that would REMOVE paths is refused by name (`removal_unjournalable`):
      the frozen event format cannot journal a removal, so an accepted removal would
      be resurrected by reload — the gate says no instead (NOT PROVEN in verify.sh).
- [x] 2.4 **Gate:** node test — a valid proposal accepts and undo restores; a mock
      refusal shows by name and leaves log bytes identical; an accepted proposal's log
      rebuilds into the same DAG state; the panel's DOM renders diff rows for a known
      op. Browser E2E: propose → accept → the frame draws the proposal; undo removes it.

## 3. Hot reload

- [x] 3.1 A status readout (events / ops) in the toolbar, recomputed in `render()`,
      restated on every page's toolbar.
- [x] 3.2 Audit every mutation path (gesture commit, playhead end, playback stop,
      reset, undo/redo, project switch, proposal accept) ends in render + persist.
- [x] 3.3 **Gate:** browser E2E — drag writes 4 events and the readout moves in the
      same pass; accept a proposal and the frame changes without a reload; switch
      projects and the frame swaps without a reload.

## 4. Face

- [x] 4.1 Serve the surface on :4173 and stop. The user's live verdict lands in
      `tasks/state.json`. No visual gate is self-certified.
