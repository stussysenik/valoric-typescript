# Proposal: merge — the format freezes, and two offline machines agree

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v1.0.0 — "arbitrary applications" (`DOCS/ROADMAP.md`).
> **Language:** TypeScript + Rust — T1 agreed.
> **Depends on:** every prior change closed and gate-green (ledger … clock, workspace shell).

## Why

`DOCS/ROADMAP.md` names v1.0.0's gate exactly, and this change is that gate:

> **Gate:** the format is frozen — a v0.1.0 log opens in v1.0.0 unchanged — and a
> document authored offline on two machines converges without a server round-trip,
> under a property test, not an assertion.

Two things must become true that are not true today.

1. **The format is not frozen.** Nothing in the gates stops a future change from
   breaking `DOCS/FORMAT.md`'s bytes. There is a v0.1.0 replay test
   (`core/tests/expr.rs` `v010_log_still_folds_the_same_way`) but it is one of many
   tests, not a permanent fixture the format is measured against. A freeze is a
   fixture plus a gate, not a sentence in FORMAT.md.
2. **Offline convergence is not proven.** The log is in-memory only (ledger §2
   NOT PROVEN: durability, on-disk persistence, concurrent appenders). Convergence
   is tested only for *independent* paths (`ts/test-convergence.ts`), and there is
   no merge operation at all: two machines each holding a dense `seq` from 0 have
   nothing that combines their logs into one deterministic state. The law
   (`CLAUDE.md` §3) requires convergence "proved by a property test
   (replay(shuffle(events)) == replay(events)), not asserted".

The product claim this serves: a document lives on the user's disk; a server is a
relay and a cache, never the source of truth. Two designers editing offline must be
able to bring their machines back to one document, byte-identical on both, with no
server in the loop. That is the last falsifiable sentence of the roadmap.

## The mined source

`~/Desktop/valoric/openspec/changes/ship/` (Haxe, read-only) is the kernel
authority's answer to this same problem. The parts that survive the language
change, restated here:

- **The ledger format is the sync payload.** No wire type re-defines a ledger type;
  the events that live on disk are the events that travel. Our repo already has
  this by construction — `serialize_log` / `parse_log` (`core/src/canonical.rs`)
  are the only spellings — so no new format is invented.
- **Constructive Convergence:** Aligned with `GEMINI.md` / `CLAUDE.md` §4, conflict resolution is modeled constructively (positive-space). Instead of allowing invalid/inconsistent intermediate states and resolving them via runtime coordination, the merge algorithm uses a deterministic total order to compute a valid union. Same-field conflicts are resolved by LWW, ensuring that inconsistent/divergent states are unrepresentable after merge.
- **CRDT-shaped, not CRDT-implemented.** Append-only + deterministic ordering means
  no conflict record is needed: divergent writes are resolved by a deterministic
  rule, not reconciled. No vector clocks, no operational transform, no conflict
  UI. The sibling refuses a merge entirely and lets branches coexist; our roadmap
  gate is *stronger* — the two machines must reach the same state — so we need the
  one deterministic rule the sibling's design deliberately does not need: a total
  order over the union of events. That rule is **last-write-wins by `t`, ties
  broken by writer, then by canonical payload bytes** — an LWW register over
  `(path, field)`, which is the smallest CRDT shape that makes two states agree,
  and it is deterministic without any timestamp authority.
- **Content addressing is verified, never trusted.** The sibling recomputes every
  hash from canonical bytes and refuses mismatches path-qualified. Our merge
  re-hashes events it is handed instead of trusting a caller's id.
- **Idempotence is a property, not a promise.** Re-merging a log with itself
  changes zero bytes; storing an event whose hash is already present is a no-op.
- **Divergence is not an error.** Same-field writes are resolved deterministically;
  the loser is not deleted, it remains in the merged log — the fold is still a pure
  replay of everything that happened, so the losing write is readable history, not
  garbage.

## What Changes

- **`core/src/merge.rs`** — one pure function: `merge(a: &[Event], b: &[Event]) ->
  Vec<Event>`. Deterministic total order: sort by `(t, w, kind, canonical payload)`,
  dedupe byte-identical events, renumber `seq` densely in that order. Never reads a
  wall clock; `t` is data already recorded.
- **`core/src/store.rs`** — the durable log: a pure store over a `Vec<Event>` with
  append and snapshot, where file I/O lives in a thin seam the TS side owns
  (`ts/store.ts` using node fs in tests; the same seam is Tauri's fs in the app).
  Torn-file tolerance already specified in `DOCS/FORMAT.md` §1 is enforced here.
- **Format freeze** — `core/tests/fixtures/v0.1.0.log`: a pinned NDJSON log of the
  v0.1.0 spelling. The gate asserts it parses, folds, and re-serializes to a pinned
  SHA-256 literal; any future change that breaks v0.1.0 bytes fails the gate. The
  fixture is also asserted to equal the current `serialize_log` output of the same
  events — format drift in either direction is caught.
- **Convergence property test** — in `core/tests/merge.rs` and
  `ts/test-convergence.ts`: for random pairs of logs, `fold(merge(a,b))` is
  byte-identical to `fold(merge(b,a))`, `merge` is associative, idempotent, and
  `replay(shuffle(events)) == replay(events)` holds after merging (the merged log
  is canonical, so any permutation the merge law admits folds to the same bytes).
- **Durability gate** — a store test writes a temp file, reloads it, folds: the
  reloaded log is byte-identical; a torn final line is skipped per FORMAT.md §1.
- **TS binding** — `mergeEvents` and store helpers on the WASM binding
  (`core/src/wasm.rs`, `ts/index.ts`), zero-any strict types as everywhere.

## What This Change Does Not Do

- **No HTTP, no server, no accounts, no auth.** Convergence is a pure function.
  The relay is a later change (the roadmap's "paid tier"), and nothing here
  forecloses it — the merged log is the same bytes a relay would carry.
- **No vector clocks, no OT, no CRDT library.** The total order is the only
  mechanism.
- **No schema change.** No new event fields, no format version field: v0.1.0 bytes
  are the bytes, and the fixture enforces it.
- **No concurrent appenders to one file.** Two processes writing the same
  `events.jsonl` at once stays NOT PROVEN; durability here is one writer per file
  (the offline machines each own their own file — which is exactly the two-machine
  scenario the gate names).
- **No structural sharing in fold** (ledger §3.3 NOT PROVEN) — unrelated, parked.

## Open Questions for the User

1. **Winner rule.** LWW by `t`, ties by `w` then payload bytes — this means a
   later wall-clock write wins a same-field conflict, and two events with the same
   `t`, same writer, same payload are the same event (dedupe). If two edits carry
   the *same* `t` but different payloads, the byte-order of the payload decides.
   Recommendation: accept (confidence 0.85). Alternative: refuse same-field
   conflicts and expose branches (the sibling's way — weaker than our gate).
2. **Where file I/O lives.** The seam is one function in `ts/store.ts`; tests use
   node fs, the Tauri app uses Tauri's fs. Recommendation: keep the seam TS-side
   (confidence 0.9) — the core stays browser-pure and the wasm leg needs no fs.
3. **Fixture location and form.** One NDJSON file under `core/tests/fixtures/`,
   plus a pinned SHA-256 literal in `merge.rs`. Recommendation: accept (0.9).

If a spec is ambiguous, stop and flag it — this change is the format's one-way
door, and it is not a door an agent opens by improvising.
