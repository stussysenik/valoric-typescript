# merge — NOTES

## Design Decisions Taken

**Last-write-wins by `(t, w, kind, canonical payload)` is the merge law.**
The sibling repo refuses a merge and lets divergent heads coexist; our roadmap
gate demands the two machines reach the same state, so a deterministic total
order is required. `t` is already recorded data — fold never reads it, but the
merge may, and the order never consults a wall clock, caller order, or arrival
order. Ties by writer, then by payload bytes, keep the order total even when two
events carry the same `t`. This is an LWW register over `(path, field)` — the
smallest CRDT shape that makes two states agree — without a timestamp authority,
a vector clock, or a library.

**The loser stays in the log.**
A same-field write that loses the LWW tie is not deleted: the merged log remains
a pure replay of everything that happened, and the fold is unchanged. The losing
write is readable history, not garbage. Divergence is resolved, never hidden.

**The fixture is the freeze.**
The v1.0.0 format freeze is not a sentence — it is `core/tests/fixtures/v0.1.0.log`
plus a pinned SHA-256 literal, asserted on both legs, plus the
`fixture == serialize_log(same events)` assertion so drift in either direction
fails. A future change that breaks v0.1.0 bytes fails the gate, and re-pinning is
a decision, not an edit.

**The ledger format is the sync payload.**
`serialize_log` / `parse_log` are the only spellings of an event; the bytes that
live on disk are the bytes merge consumes and produces. No new wire format is
invented, and merge re-hashes events it is handed — identity is the recorded
bytes, never a caller-provided id (content addressing is verified, not trusted).

**The I/O seam is TS-side.**
`core/src/store.rs` is a pure store over a `Vec<Event>` — append, snapshot, load.
`ts/store.ts` owns file I/O (node fs in tests; Tauri's fs in the app), so the
core and the wasm leg stay browser-pure and need no fs. The wasm leg therefore
gets no file API at all.

**The shuffle law and the merge law are two different sentences, and the gate
says so.**
`replay(shuffle(events)) == replay(events)` holds for logs whose writes are on
disjoint fields — that is `ts/test-convergence.ts` today, and it stays. After
merge, convergence is guaranteed by the merge's total order, not by shuffle, so
the property test asserts both: the disjoint-field shuffle law (the law's
sentence) and `fold(merge(a,b)) == fold(merge(b,a))` for all logs including
same-field writers (the gate's real claim). The gate prints this distinction
rather than implying shuffle-invariance it did not test.

## Named Limits

- **No concurrent appenders to one file.** Two processes writing the same
  `events.jsonl` at once stays NOT PROVEN and is printed so. Durability here is
  one writer per file — the offline machines each own their own file, which is
  exactly the two-machine scenario the v1.0.0 gate names.
- **No vector clocks, no OT, no CRDT library.** The total order is the only
  mechanism.
- **No conflict UI.** Conflicts resolve deterministically or not at all; a UI
  that asks a human to resolve a write is not built.
- **No server, no relay, no accounts.** Convergence is a pure function; a relay
  is a later change and the merged log is already the bytes a relay would carry.
- **No schema change.** No new event fields, no format version field — the
  fixture enforces the v0.1.0 bytes.
- **No structural sharing in fold** (ledger §3.3 NOT PROVEN) — unrelated, parked.
