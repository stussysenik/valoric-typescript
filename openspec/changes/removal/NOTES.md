# NOTES — removal

## Decisions

1. **The verb is `remove`, not a null in `set`.** The kernel's ledger spec
   names the event verb set `{path, verb: set | insert | remove, old?, new?}`
   (`~/Desktop/valoric/openspec/changes/ledger/specs/event-ledger/spec.md:53-54`).
   A `set` with a null value would smuggle a second meaning into the write
   verb; a distinct kind keeps one spelling per fact (constructive modeling).
2. **We do not journal `old` — deviation from the kernel, cited.** The kernel's
   `remove` carries `old` because its events are semantic (a history a reader
   can reason over). Ours are journal patches: `coalesce` derives the inverse
   from the running state as it replays (the same way a set's `inv` is derived
   — sets don't carry `old` either). Journaling `old` would add bytes and would
   split merge's content-dedupe: two machines removing the same field after
   writing different values would produce different events. The wire stays the
   minimal patch; the undo is a derived property, not a stored one.
3. **Empty-map `remove` deletes the whole node.** The one total spelling of
   "remove this box" that needs no enumeration; the doc-replacement case in
   mvp §2.3 wants exactly this. `set` with an empty map stays legal (marks
   already write empty payloads).
4. **The grammar gate is unchanged by design.** `validate_op` → candidate
   state → `validate_state` already refuses every structural break a removal
   can cause (`orphan_node` for expr children, `empty_router` for the last
   screen, `missing_active` for wires, `invalid_router_at`…). Removal gets the
   same gate as every other edit, not a special one.
5. **Undo/redo journal with `w: "human"`.** The undo of a golem accept or an
   import is the user's act; the merge law's tiebreak keys on `(t, w, kind,
   payload)` and the writer tag is informational — but the tag should say who
   wrote. Journaled undos coalesce back into gestures on reload, so the DAG
   rebuilds to the same state.
6. **`MERGE_FINGERPRINT` is re-pinned (T12's rule: re-pinning is a decision).**
   The merge law itself is unchanged; the *generator* got harder (removals).
   The old literal described a test set that could not journal removals. The
   re-pin is this change's decision, recorded here and in DECISIONS.md T13.

## Named limits

- A remove event naming a field that does not exist folds to nothing and
  coalesces to a no-op op — deterministic, but silent. The model cannot be
  told; the log is the record.
- Removing a node does not cascade: children become orphans and the grammar
  refuses. Deleting a subtree is a multi-path removal in one gesture — the
  format supports it; the model must ask for it.
- `undo` of a no-op remove produces an empty-patch gesture. Harmless and
  deterministic; not hunted out.
- The face is the user's verdict (tasks.md §6.1).
