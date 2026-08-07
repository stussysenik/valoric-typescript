# Spec: removal

## Requirements

### 1. The format speaks a delete verb

- **R1.1** The event kind set gains `"remove"`. A remove event's payload has
  the same shape as a set event — `{path, fields}` — with `null` values naming
  the fields to delete.
- **R1.2** An empty `fields` map on a remove event deletes the whole node at
  `path`.
- **R1.3** Parse law (enforced at every event-constructing boundary): a `set`
  event carries only integer field values; a `remove` event carries only nulls
  or an empty map; a violation is a malformed event, refused with an error and
  nothing written.
- **R1.4** The v0.1.0 fixture parses, folds, and re-serializes
  byte-identically, and its SHA-256 pin is unchanged — the new kind is
  additive.

### 2. The fold deletes

- **R2.1** A remove event removes the named fields from the named node; a node
  left with zero fields is absent from the folded state.
- **R2.2** An empty-map remove removes the whole node regardless of its fields.
- **R2.3** Removing a field that is not present is a no-op (idempotent, like a
  set of the same value).
- **R2.4** Marks still fold to nothing; `t` is still never read.

### 3. Coalesce journals removals as reversible ops

- **R3.1** A remove group (non-gesture) coalesces to one op named
  `remove:<path>`; `fwd` carries nulls for the removed fields and `inv` the old
  values derived from the running state.
- **R3.2** A whole-node remove marks every current field of the path modified,
  so its op's `fwd` is null for each and `inv` holds the old values.
- **R3.3** Remove events inside a gesture belong to the gesture's single op.
- **R3.4** `apply_op` already removes on null; `invert` and
  apply-then-invert identity hold for removal ops (property-tested).
- **R3.5** The grammar gate needs no new rules: `validate_op` against a
  removal op applies it to a candidate state and refuses structural breaks by
  name (`orphan_node`, `empty_router`, `missing_active`, ...), byte-neutral.

### 4. The seam journals removals, and undo survives reload

- **R4.1** The shell's accept path writes a removal-bearing op to the log: one
  gesture (`mark_open` … `mark_close`), with a `set` event per path's integer
  fields and a `remove` event per path's null fields, `w: "golem"`.
- **R4.2** The `removal_unjournalable` refusal is deleted; a removal-bearing
  proposal that passes the grammar gate renders diff rows (a null proposal
  renders as `delete`) and accepts like any other.
- **R4.3** Undo and redo append the inverse/fwd patch to the log as one
  gesture with `w: "human"`, then persist — an undone edit is replayed by a
  reload as undone.
- **R4.4** A reloaded log that contains remove events folds, coalesces, and
  rebuilds the DAG to the same state the session had.

### 5. The merge law covers removals

- **R5.1** The merge property generator emits remove events alongside sets;
  commutativity, idempotence, associativity, and content-dedupe hold with
  removals in the logs.
- **R5.2** A set-vs-remove conflict on the same field resolves by the same LWW
  total order; the losing event stays in the merged log.
- **R5.3** The merge fingerprint literal is re-pinned to the new generator's
  output — recorded in DECISIONS.md as part of this change, never silently.

## GIVEN / WHEN / THEN

1. GIVEN a document with `box/1` at x=10, WHEN a `remove` event for `box/1`
   with `{"x": null}` folds, THEN `box/1.x` is absent and `box/1` vanishes once
   no fields remain.
2. GIVEN a `remove` event with an empty `fields` map, WHEN it folds, THEN the
   whole node is absent regardless of how many fields it had.
3. GIVEN a log whose `set` event carries a null value, WHEN it parses, THEN
   the event is refused as malformed and nothing is written.
4. GIVEN a removal-bearing proposal that passes the grammar gate, WHEN Accept
   is pressed, THEN the log gains one gesture containing a `remove` event with
   `w: "golem"`, the frame re-renders without the removed node, and a reload
   replays the removal — the node does not come back.
5. GIVEN a document where a gesture created a node, WHEN the user undoes and
   reloads, THEN the node stays undone — the log replayed the journaled undo.
6. GIVEN a removal of an expression root, WHEN the proposal is validated,
   THEN the grammar refuses by name (`orphan_node` on a child) and the log
   bytes are unchanged.
7. GIVEN two logs, one setting `box/1.x` and one removing it, WHEN they merge,
   THEN the greater `t` decides the field and both events stay in the merged
   log as history.
