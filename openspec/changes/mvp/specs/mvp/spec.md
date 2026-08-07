# Spec: mvp

## Requirements

### 1. Hot reload — the face never stalls

- **R1.1** Every settled edit (gesture commit, proposal accept, playhead drag end,
  playback stop, project switch, reset) ends in a render of the current page's device
  frame and a persist of the log.
- **R1.2** A status readout in the toolbar shows the live event count and op count of
  the current document, recomputed on every render.
- **R1.3** Undo/redo and project switch also end in a render; there is no path that
  mutates the document and leaves the frame stale.

### 2. The generative side panel (Aspect)

- **R2.1** A right dock, toggled by a labeled toolbar control `Golem` on every page,
  holding a prompt input, a Propose button, and the frozen-prompt chip list.
- **R2.2** Propose runs the model seam (`propose(prompt, state)`) and validates the
  returned op against the current state with the grammar gate. A refusal renders the
  refusal's rule and path and changes nothing in the document (byte-neutral).
- **R2.3** A valid proposal renders as diff rows — one row per changed `path.field`
  with the current value and the proposed value.
- **R2.4** Accept appends the proposal's ops to the log with `w: "golem"`, commits
  them to the DAG, renders, and persists. The canvas shows the change immediately —
  hot reload across the model boundary.
- **R2.5** Reject discards the proposal and leaves the document byte-identical; the
  panel returns to its idle state.

### 3. Projects

- **R3.1** A project store holds a list of `{id, name}`; the list is persisted
  separately from any single document.
- **R3.2** Each project's log is stored under its own key; switching projects
  persists the current log, loads the chosen one, replays it into a fresh engine, and
  rebuilds the DAG so reopen renders and undoes.
- **R3.3** The toolbar creation name shows the open project's name; a labeled control
  opens the project list (New, Open, Rename, Delete with confirm).
- **R3.4** A new project opens as an empty log; reopening any project is
  byte-identical to the persisted bytes.

## GIVEN / WHEN / THEN

1. GIVEN a document with events, WHEN a gesture commits, THEN the frame re-renders
   with the new geometry and the status readout increments the event count in the
   same pass.
2. GIVEN the Aspect dock open with a frozen prompt, WHEN Propose is pressed and the
   grammar refuses, THEN the refusal's rule and path are shown and the log bytes are
   unchanged.
3. GIVEN a valid proposal shown as diff rows, WHEN Accept is pressed, THEN the op
   appears on the log with writer `golem`, the frame re-renders, and undo restores the
   prior state across the model boundary.
4. GIVEN two projects A and B with distinct logs, WHEN the user switches A → B, THEN
   A's bytes are persisted, B's log is replayed, the frame renders B, and switching
   back restores A's frame with undo history intact.
5. GIVEN the browser reloaded, WHEN the app boots, THEN the last-open project's log
   replays byte-identically and the frame renders without a user action.
