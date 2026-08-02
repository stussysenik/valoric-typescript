# Proposal: emit-react — the document becomes a running application

> **Status:** implementation in progress. The numeric page subset is implemented;
> the browser-rendered round-trip gate remains open.
> **Release:** v0.5.0 — "first emit: React" (`DOCS/ROADMAP.md`).
> **Depends on:** `expr` closed and gate-green. `VISION.md` §4 (any codebase is a
> projection).

## Why

Everything before this release edits a document. This release makes the document *do
something a stranger recognizes*: it becomes a running React application, and edits made
by pointing, wiring, or describing motion show up in that application.

The importer matters as much as the emitter, and for a reason that is easy to miss. An
importer that parses a React tree and constructs state directly would work, demo well,
and quietly kill the product — because imported material would not be undoable,
branchable, or replayable, and the document would have two classes of citizen. So:
**the importer writes ops with `w: "import"` through the exact path a human drag takes.**
Nothing downstream can tell the difference, which is why undo works across the import
boundary for free. That property is the release's real gate.

## What Changes

Two adapters, both outside the core.

- **Importer.** A React component tree in, ops out. Elements become paths; props that
  the node set can hold become fields; layout relationships become `expr` nodes. What
  cannot be represented is **refused by name in a report**, never silently dropped —
  a lossy import that pretends to be complete is the worst possible failure here.
- **Emitter.** Document out, a React application in. The emitted app is ordinary source
  a person can read, run, and deploy — not a runtime interpreting a blob. Expression
  trees become the props and derived values they describe.
- **Round trip.** Import a tree, edit it in all three panels, emit it, run it, see the
  edits. That is the demo, and it is also the gate.
- **The core learns nothing.** No `react` identifier appears anywhere under `core/`.
  Both adapters live above the algebra layer, per T6. This is set up now because v0.6.0
  is going to grep for it.

## What This Change Does Not Do

- **No arbitrary React.** Hooks, effects, context, and third-party components are out of
  scope and are named in the refusal report. The importable subset is elements, static
  props, children, and layout — deliberately small, because the first adapter should be
  "small and unglamorous" (`VISION.md` §4).
- **No two-way live binding.** Emit is a build step, not a running sync channel. A sync
  channel would be exactly the bridge `CLAUDE.md` §1 forbids.
- **No styling system.** Emitted styles are inline values from the document. A design
  token layer is a later change with its own motivating case.
- **No server, no deploy pipeline.** The emitted app runs locally.

## Success criteria

- Import → edit in all three verbs → emit → the running app shows the edits.
- **Undo crosses the import boundary**: undo immediately after an import reverses the
  imported ops, because they were ops.
- Every unrepresentable input appears in the refusal report with a reason.
- A grep gate proves `core/` contains no `react` identifier.
- Emit is deterministic: the same document emits byte-identical source.

## Open questions for the user

- **What "the app renders the edits" is checked by.** Recommendation: emit, build, and
  assert on the rendered DOM in a headless run — a mechanical check, not a screenshot,
  because a screenshot is a `REVIEW` sitting and cannot gate. *Confidence 0.85.*
- **Emitted source shape.** Recommendation: one file per document path, plain function
  components, no framework beyond React itself, so the output is legible as evidence
  rather than as a bundle. *Confidence 0.8.*
- **How much React to import.** Recommendation: start with the smallest subset that
  survives a real page from an existing project of the user's, and grow it only against
  a concrete failing import. *Confidence 0.9.*
