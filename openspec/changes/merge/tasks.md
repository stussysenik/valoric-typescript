# merge — tasks

Implement `specs/merge/spec.md` exactly. One commit per task — the commit is the
user's act (CLAUDE.md §7); the agent leaves the tree dirty and says what changed.

## 1. Format freeze

- [ ] 1.1 Write `core/tests/fixtures/v0.1.0.log` — a pinned NDJSON log in the
  v0.1.0 spelling (`seq`, `t`, `w`, `kind`, `payload`; integers only; RFC 8785
  canonical lines; `\n` terminated). Source the events from a real mixed-writer
  gesture (human + golem + import) so the fixture exercises all three writers and
  both `Set` and the mark kinds.
- [ ] 1.2 `core/tests/merge.rs` — freeze gate on both legs (native + wasm, one
  file via `cfg_attr`, same discipline as `core/tests/fold.rs`):
  - `parse_log(fixture)` succeeds and folds to the state the fixture was written
    to produce;
  - `serialize_log(parse_log(fixture))` is byte-identical to the fixture bytes;
  - SHA-256 of the fixture bytes equals a pinned literal asserted by both legs;
  - the fixture equals `serialize_log` of the same events constructed fresh —
    format drift in either direction fails.
- [ ] 1.3 **Gate:** `./verify.sh` → `exit=0` with a PROVED line naming the freeze
  leg; a `v0.1.0` spelling change that breaks the bytes fails here before any
  surface is served.

## 2. Merge

- [ ] 2.1 `core/src/merge.rs` — pure `merge(a: &[Event], b: &[Event]) ->
  Vec<Event>`: total order by `(t, w, kind, canonical payload bytes)`, dedupe
  byte-identical events, dense `seq` renumber from 0 in that order. Reads no wall
  clock — `core/tests/surface.rs` needles extend to `merge.rs` (no `SystemTime`,
  no `Instant`, no `Date::now`).
- [ ] 2.2 `core/tests/merge.rs` — property tests on both legs:
  - commutativity: `merge(a, b)` byte-identical to `merge(b, a)`, and
    `fold(merge(a, b))` byte-identical to `fold(merge(b, a))` — for disjoint
    edits AND same-field writers (LWW resolves deterministically; both writes
    remain in the merged log);
  - idempotence: `merge(a, merge(a, b))` byte-identical to `merge(a, b)`;
  - associativity: `merge(merge(a, b), c)` byte-identical to `merge(a,
    merge(b, c))`;
  - dedupe: byte-identical events across the two logs appear exactly once.
- [ ] 2.3 `ts/test-convergence.ts` — extend: (a) the law's sentence —
    shuffle of disjoint-field events folds byte-identically (already there,
    keep); (b) `fold(merge(a, b)) == fold(merge(b, a))` for all logs including
    same-field writers — the gate's real claim; the gate prints the distinction
    between the two.
- [ ] 2.4 **Gate:** `./verify.sh` → `exit=0`, merge property legs green on
  native + wasm + TS.

## 3. Durable store

- [ ] 3.1 `core/src/store.rs` — pure in-memory store: append (dense `seq`),
  snapshot (canonical NDJSON via existing `serialize_log`), load (via existing
  `parse_log`, skipping a torn trailing line per `DOCS/FORMAT.md` §1). No file
  I/O in the core.
- [ ] 3.2 `ts/store.ts` — the I/O seam: read bytes → core → write bytes. Node fs
  in tests. Durability gate: append, snapshot, write a temp file, reload, fold —
  reloaded log byte-identical, same state; a torn final line loads with the line
  skipped and no error.
- [ ] 3.3 **Gate:** `./verify.sh` → `exit=0` with durability PROVED and
  `concurrent appenders to one file NOT PROVEN` printed.

## 4. Binding

- [ ] 4.1 `core/src/wasm.rs` — `mergeEvents(a: String, b: String) -> String`
  (canonical NDJSON in, merged canonical NDJSON out). `ts/index.ts` — strict
  zero-`any` wrapper, matching the existing binding style. Cross-leg identity:
  wasm merge bytes == native merge bytes for the same pair (same fixture
  discipline as the fold's FNV-1a pin).
- [ ] 4.2 **Gate:** full `./verify.sh` → `exit=0`; all legs green, NOT PROVEN
  list bounded as the spec requires (concurrent appenders, server round-trip,
  conflict UI).
