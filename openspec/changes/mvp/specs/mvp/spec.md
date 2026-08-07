# Spec: mvp

## ADDED Requirements

### Requirement: hot reload — the face never stalls

Every settled edit SHALL end in a render of the current page's device
frame and a persist of the log: gesture commit, proposal accept, playhead
drag end, playback stop, project switch, and reset. A status readout in the
toolbar SHALL show the live event count and op count of the current
document, recomputed on every render. Undo/redo and project switch SHALL
also end in a render; there SHALL be no path that mutates the document and
leaves the frame stale.

#### Scenario: a gesture commit renders and persists in the same pass

- GIVEN a document with events
- WHEN a gesture commits
- THEN the frame re-renders with the new geometry
- AND the status readout increments the event count in the same pass

#### Scenario: undo always leaves the frame fresh

- GIVEN any document mutation path — undo, redo, project switch
- WHEN the mutation completes
- THEN a render of the current page's device frame ends the step
- AND the log is persisted

### Requirement: the generative side panel (Aspect)

A right dock SHALL exist, toggled by a labeled toolbar control `Golem` on
every page, holding a prompt input, a Propose button, and the frozen-prompt
chip list. Propose SHALL run the model seam (`propose(prompt, state)`) and
validate the returned op against the current state with the grammar gate; a
refusal SHALL render the refusal's rule and path and change nothing in the
document (byte-neutral). A valid proposal SHALL render as diff rows — one
row per changed `path.field` with the current value and the proposed value.
Accept SHALL append the proposal's ops to the log with `w: "golem"`, commit
them to the DAG, render, and persist — the canvas shows the change
immediately, hot reload across the model boundary. Reject SHALL discard the
proposal and leave the document byte-identical, returning the panel to its
idle state.

#### Scenario: a refused proposal is shown and byte-neutral

- GIVEN the Aspect dock open with a frozen prompt
- WHEN Propose is pressed and the grammar refuses
- THEN the refusal's rule and path are shown
- AND the log bytes are unchanged

#### Scenario: an accepted proposal crosses the model boundary

- GIVEN a valid proposal shown as diff rows
- WHEN Accept is pressed
- THEN the op appears on the log with writer `golem`
- AND the frame re-renders
- AND undo restores the prior state across the model boundary

#### Scenario: reject discards byte-identically

- GIVEN a valid proposal
- WHEN Reject is pressed
- THEN the document remains byte-identical
- AND the panel returns to its idle state

### Requirement: projects

A project store SHALL hold a list of `{id, name}` persisted separately from
any single document. Each project's log SHALL be stored under its own key;
switching projects SHALL persist the current log, load the chosen one,
replay it into a fresh engine, and rebuild the DAG so reopen renders and
undoes. The toolbar creation name SHALL show the open project's name; a
labeled control SHALL open the project list (New, Open, Rename, Delete with
confirm). A new project SHALL open as an empty log; reopening any project
SHALL be byte-identical to the persisted bytes.

#### Scenario: switching projects preserves both logs

- GIVEN two projects A and B with distinct logs
- WHEN the user switches A → B
- THEN A's bytes are persisted
- AND B's log is replayed, the frame renders B, and switching back restores A's frame with undo history intact

#### Scenario: reopen replays byte-identically

- GIVEN the browser reloaded
- WHEN the app boots
- THEN the last-open project's log replays byte-identically
- AND the frame renders without a user action
