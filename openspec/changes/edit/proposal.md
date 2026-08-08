# Proposal: edit — the edit wave (workspace design.md "Arrives later (edit)")

> **Status:** proposed 2026-08-08.
> **Named by:** `openspec/changes/workspace/design.md` — the region contract's
> "Arrives later (edit)" column, the "edit wave" undo/redo line, and the
> wave-4 editors ("full editor gates on wave 4"); VISION.md §11 (hot reload is
> the face law, edit while it runs).
> **Depends on:** the workspace shell change (green), the canvas gesture seam
> (`ts/canvas/gesture.ts`), the command registry (`ts/workspace/commands.ts`),
> the timeline seam (`ts/workspace/timeline.ts`), the graph seam
> (`ts/workspace/graph.ts`), the history dock (`ts/workspace/history.ts`).
> Nothing else.

## Strongest objection

The workspace shell is a read-only display: every region proves it can *render*
the document, none proves it can *change* it. The design.md region contract
names each edit capability "arrives later (edit)" — direct manipulation
≤100ms, editable inspector fields, layers row reorder/add/delete, the node
graph editor, the timeline editor, the scrubber. Without the edit wave, the
shell is a dashboard, not a design tool, and the falsifiable claim
(CLAUDE.md §1 — an edit in any verb is the same event on the same document)
has only one verb that can write: the canvas gesture. This change is the
specification for the other writers, each one a projection that folds the
same log.

## Why

The MVP horizon (VISION §11) is locked: hot reload, the generative side
panel, projects — all three already exist as *reads*. The edit wave is what
makes the workspace a tool a person can hold: every value the inspector
shows must be writable, every row the layers panel draws must be reorderable,
the read-only graph and timeline must become editors, and undo/redo must be
commands, not dock buttons. Each lane here is one writer joining the same
log — the same grammar gate, the same undo, the same LWW — so the edit wave
is a set of projections, never a second model.

## What this refuses

- **No second edit model.** Every lane writes through the same append →
  coalesce → commit path a gesture uses; an edit that bypasses the gate is
  not built (`edit_not_document_event`).
- **No browser-only law.** Every edit capability is provable headless (the
  gesture is already; the inspector field, the layer row, the wire, the
  keyframe follow the same pattern). A lane whose gate needs a browser is
  refused (`edit_browser_only`).
- **No edit without undo.** Every lane's op is one gesture — undoable,
  replayable, LWW-mergeable by construction; an edit the DAG cannot undo is
  refused (`edit_not_undoable`).
- **No shared-file collisions.** Each lane owns its own module + test file
  (partition by file — the workspace NOTES.md rule); `shell.ts` stays a
  one-agent wiring unit.
- **No timeline/graph feature creep.** The editors are the wave-4 shape in
  design.md: drag-to-add, wire drawing, track rows, keyframe placement. A
  bezier easing editor or a multi-track sound lane is a later change.

## Evidence today

- **FACT:** `ts/workspace/shell.ts` renders regions read-only; the canvas
  gesture (`ts/canvas/gesture.ts`) is the only writer wired in.
- **FACT:** `ts/workspace/commands.ts` has the registry but no edit commands;
  `ts/workspace/history.ts` has the dock but undo/redo are dock buttons
  (workspace design.md: "Undo/redo are commands in the registry (⌘Z/⇧⌘Z,
  edit wave) — commands own no region").
- **FACT:** `ts/workspace/graph.ts` derives nodes/wires read-only;
  `ts/workspace/timeline.ts` derives ruler tokens read-only.
- **FACT:** the workspace change's own tasks (10.4, 5.4) shipped the
  read-only shell; its NOTES.md rule: "partition by file, and when two tasks
  name the same file, they are one unit for one agent."
- **INFERENCE:** each edit lane is a small, testable writer module — the
  gesture precedent proves the pattern (<100 LOC per unit, red-first).
- **HYPOTHESIS:** seven edit lanes + one wiring lane land the whole wave-4
  edit surface without a format change, a second model, or a browser gate.

## Open questions

1. Inspector field types: which fields are editable in wave 4 — the integer
   leaf values only, or structured rows too? Draft: leaf values only, typed
   by the field's declared kind; structured editing is a later change (0.8).
2. Layers reorder semantics: is reorder one op (remove + add at new index,
   like text editing) or a new op kind? Draft: remove + add pair, no new op
   kind (0.85 — the text precedent, T39).
3. Keyframe placement: does a keyframe op need a `t` in the op fields or does
   the injected clock `t` suffice? Draft: the injected clock `t` is never
   read by the fold (T5); keyframes carry their own explicit time field (0.8).
4. The ≤100ms budget: measured headless on the re-emit + fold legs (the
   hot-reload falsifier already measures 0.4–0.7ms) or on a real browser?
   Draft: headless first — the falsifier's numbers stand in for the claim;
   the browser half is the user's verdict (0.8).

## What closes it

The decision lands in `DOCS/DECISIONS.md` as a proposed T-number (promotion
is the user's act), the seven lane specs ship with red-first gates in
`tasks.md` (one lane = one module + one test file), the wiring lane closes
the shell integration, and `pnpm check` + the workspace gate stay green.
`NOT PROVEN` until then: the real-browser feel of each edit, the pixel-level
canvas affordances, user verdicts on the wave-4 editors.
