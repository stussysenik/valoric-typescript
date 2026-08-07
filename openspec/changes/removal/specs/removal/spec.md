# Spec: removal

## ADDED Requirements

### Requirement: the format speaks a delete verb

The event kind set SHALL gain `"remove"`. A remove event's payload SHALL
have the same shape as a set event — `{path, fields}` — with `null` values
naming the fields to delete; an empty `fields` map on a remove event SHALL
delete the whole node at `path`. The parse law SHALL be enforced at every
event-constructing boundary: a `set` event carries only integer field
values; a `remove` event carries only nulls or an empty map; a violation is
a malformed event, refused with an error and nothing written. The v0.1.0
fixture SHALL parse, fold, and re-serialize byte-identically with its
SHA-256 pin unchanged — the new kind is additive.

#### Scenario: a remove event deletes named fields

- GIVEN a document with `box/1` at x=10
- WHEN a `remove` event for `box/1` with `{"x": null}` folds
- THEN `box/1.x` is absent
- AND `box/1` vanishes once no fields remain

#### Scenario: an empty-map remove deletes the whole node

- GIVEN a `remove` event with an empty `fields` map
- WHEN it folds
- THEN the whole node is absent regardless of how many fields it had

#### Scenario: a set event carrying a null is malformed

- GIVEN a log whose `set` event carries a null value
- WHEN it parses
- THEN the event is refused as malformed
- AND nothing is written

### Requirement: the fold deletes

A remove event SHALL remove the named fields from the named node; a node
left with zero fields SHALL be absent from the folded state. An empty-map
remove SHALL remove the whole node regardless of its fields. Removing a
field that is not present SHALL be a no-op (idempotent, like a set of the
same value). Marks SHALL still fold to nothing; `t` SHALL still never be
read.

#### Scenario: removal is idempotent

- GIVEN a field that is not present
- WHEN a remove event for it folds
- THEN nothing changes — the fold is a no-op, like a set of the same value

### Requirement: coalesce journals removals as reversible ops

A remove group (non-gesture) SHALL coalesce to one op named `remove:<path>`;
`fwd` carries nulls for the removed fields and `inv` the old values derived
from the running state. A whole-node remove SHALL mark every current field
of the path modified, so its op's `fwd` is null for each and `inv` holds the
old values. Remove events inside a gesture SHALL belong to the gesture's
single op. `apply_op` already removes on null; `invert` and
apply-then-invert identity SHALL hold for removal ops (property-tested).
The grammar gate SHALL need no new rules: `validate_op` against a removal op
applies it to a candidate state and refuses structural breaks by name
(`orphan_node`, `empty_router`, `missing_active`, ...), byte-neutral.

#### Scenario: a removal of an expression root is refused by name

- GIVEN a removal of an expression root
- WHEN the proposal is validated
- THEN the grammar refuses by name — `orphan_node` on a child
- AND the log bytes are unchanged

#### Scenario: apply-then-invert identity holds for removals

- GIVEN a removal op and any reachable state
- WHEN apply then invert runs
- THEN the original state is restored (property-tested)

### Requirement: the seam journals removals, and undo survives reload

The shell's accept path SHALL write a removal-bearing op to the log as one
gesture (`mark_open` … `mark_close`), with a `set` event per path's integer
fields and a `remove` event per path's null fields, `w: "golem"`. The
`removal_unjournalable` refusal SHALL be deleted; a removal-bearing proposal
that passes the grammar gate SHALL render diff rows (a null proposal renders
as `delete`) and accept like any other. Undo and redo SHALL append the
inverse/fwd patch to the log as one gesture with `w: "human"`, then persist
— an undone edit is replayed by a reload as undone. A reloaded log that
contains remove events SHALL fold, coalesce, and rebuild the DAG to the same
state the session had.

#### Scenario: an accepted removal does not come back on reload

- GIVEN a removal-bearing proposal that passes the grammar gate
- WHEN Accept is pressed
- THEN the log gains one gesture containing a `remove` event with `w: "golem"`
- AND the frame re-renders without the removed node
- AND a reload replays the removal — the node does not come back

#### Scenario: an undone removal stays undone across reload

- GIVEN a document where a gesture created a node
- WHEN the user undoes and reloads
- THEN the node stays undone — the log replayed the journaled undo

### Requirement: the merge law covers removals

The merge property generator SHALL emit remove events alongside sets;
commutativity, idempotence, associativity, and content-dedupe SHALL hold
with removals in the logs. A set-vs-remove conflict on the same field SHALL
resolve by the same LWW total order; the losing event SHALL stay in the
merged log. The merge fingerprint literal SHALL be re-pinned to the new
generator's output — recorded in DECISIONS.md as part of this change, never
silently.

#### Scenario: LWW decides a set against a remove

- GIVEN two logs, one setting `box/1.x` and one removing it
- WHEN they merge
- THEN the greater `t` decides the field
- AND both events stay in the merged log as history
