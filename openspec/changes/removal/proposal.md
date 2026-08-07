# Proposal: removal — the delete verb in the event format

> The mvp session refused removal-bearing proposals by name because the frozen
> format could not journal them. This change gives the format a delete verb, so
> an accepted proposal may replace a document, and an undone edit survives
> reload. The v0.1.0 bytes still parse — this is an additive kind, not a break.

## Why

`openspec/changes/mvp` §2.3 records the gap as `removal_unjournalable`: the
event format journals set values only, so a removal cannot be written to the
log, and an accepted removal would be resurrected by the next reload. The gate
said no instead. Two consequences that this change closes:

1. **A model proposal cannot replace a document.** The generative panel can
   only add. The golem's whole-document diffs are refused the moment they
   remove a path — the model cannot say "this is the new page", only "here are
   more nodes".
2. **Undo does not survive reload.** Undo/redo live in the DAG for the session
   only: an undone edit is still in the log, so a reload replays it back.
   Journaling an undo needs a removal spelling for fields that did not exist
   before the undone edit.

## What Changes

- **The format gains one kind: `"remove"`.** A remove event names the fields to
  delete at a path; the payload values are `null` (the Op layer already speaks
  this language — `fwd`/`inv` patches are `Option<i64>`, and the canonical JSON
  layer already serializes nulls). An empty `fields` map deletes the whole
  node. The parse law is symmetric: a `set` event must carry only integers, a
  `remove` event only nulls (or empty) — enforced at every boundary that
  constructs an event.
- **The fold deletes.** `remove` removes the named fields; a node left with no
  fields is gone. Empty map: the node is gone. Deleting an absent field is a
  no-op, like setting a value that is already there.
- **Coalesce journals removals as ops.** A remove group becomes an op named
  `remove:<path>` with the inverse patch as `inv` (old values, derived from the
  running state — **not** journaled in the event) and `fwd` carrying nulls.
  A whole-node remove (empty map) marks every current field of the path
  modified. Undo of a removal is a re-set of the old values — already
  possible.
- **The grammar gate needs no new rules.** `validate_op` applies the op to a
  candidate state and `validate_state` refuses structural breaks: removing an
  expression root orphans its children (`orphan_node`), removing a router's
  last screen empties it (`empty_router`), removing a wire's `active` field
  breaks it (`missing_active`). Removal is gated by the same grammar as every
  other edit.
- **The mvp refusal is deleted.** `removal_unjournalable` and its helper go
  away; the Aspect accept path journals nulls as remove events instead of
  skipping them.
- **Undo/redo are journaled.** Undoing or redoing appends the inverse op's
  patch to the log as one gesture with `w: "human"`, then persists — so a
  reload replays the undone state. The session-DAG-only caveat closes.
- **The merge law is tested with removals.** The property generator in
  `core/tests/merge.rs` gains remove events (and the pinned merge fingerprint
  is re-pinned — a documented decision, per T12's rule). Set-vs-remove
  conflicts resolve by the same LWW total order as everything else.
- **DOCS/FORMAT.md documents the spelling**, so a third party can parse and
  generate remove events.

## What it refuses

- **No re-pin of the v0.1.0 fixture.** The freeze fixture contains no remove
  events; it parses and folds byte-identically as before. An additive kind is
  not a freeze break — this change is the argued format decision T12 demands,
  not an edit to the pin.
- **No `old` values in the event.** The kernel's ledger verb carries `old`;
  ours derives the inverse at coalesce from the running state. Journaling
  `old` would add bytes and would split content-dedupe (two machines removing
  the same field with different old values would write different events).
  Deviation recorded in NOTES.md with citation.
- **No structural delete semantics.** Removing a node does not cascade to its
  children; a removal that leaves an orphaned subtree is refused by the
  grammar, named, byte-neutral — the model retries.
- **No schema.** Removal is generic over paths and fields, like set. The
  ledger refuses a document schema and this change adds none.

## Open questions

1. Whether a `set` event with a null value should be a malformed log (refused)
   or a removal — refused: one spelling per fact. Confidence: 0.9.
2. Whether an empty-map `remove` should delete the whole node or be a no-op —
   whole-node delete: it is the only total spelling of "remove this box" and
   the one the doc-replacement case wants. Confidence: 0.85.
3. Whether undo/redo journaling belongs in this change or a later one — here:
   it is the second half of the mvp NOT PROVEN line. Confidence: 0.9.
