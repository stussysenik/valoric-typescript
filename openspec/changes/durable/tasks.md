# Tasks: durable

One commit per task. One `tasks/session.log` line per task. A task is closed only when
its gate exits 0 — never when the code "looks right".

## 1. LogFile: the log on disk

- [x] 1.1 `core/src/durable.rs` — `LogFile::open(path)` creates-or-loads the NDJSON log
      (reusing `serialize_log`/`parse_log` line grammar); `append` is the only write and
      assigns `seq` from the loaded event count; `events()`/`len()`/`is_empty()` mirror
      `Log`. Module gated `#[cfg(not(target_arch = "wasm32"))]` — wasm32 has no fs, the
      browser leg persists through the surface seam. Exported from `lib.rs` under the
      same gate.
- [x] 1.2 **Gate:** `cargo test --test durable` green — round-trip byte identity,
      density continues after reopen, torn-tail recovery with reported byte range,
      mid-file corruption refused.

## 2. Concurrent appenders

- [x] 2.1 `append` takes an exclusive file lock for count+write; a stale handle absorbs
      lines another handle wrote since its last sync before assigning `seq`.
- [x] 2.2 **Gate:** 4 threads × 250 appends on one path → 1000 events, `seq` dense
      `0..999`, `fold(loaded)` == fold of sequential union; 2-thread same-path race loses
      nothing, no torn line.

## 3. Surface law and gate honesty

- [x] 3.1 `core/tests/surface.rs` gains `durable.rs` in its SOURCES so the no-mutation /
      no-float / no-wall-time needles cover the new module.
- [x] 3.2 verify.sh runs the durable tests as a named leg and prints PROVED when green;
      NOT PROVEN lines are updated: power-loss (no fsync), multi-process writers,
      wasm32/browser leg. The stale "log is in-memory only" line is retired — a green
      gate beside a stale NOT PROVEN line is worse than an honest one (T9).
- [x] 3.3 **Gate:** `./verify.sh` exits 0; the NOT PROVEN list reads the three durable
      blind spots and nothing about in-memory-only.

## Parked (user sittings)

- None new. The three open questions in `proposal.md` are recommendations with
  confidence; none blocks this change.

## 4. Honesty-gap closes (lane 14)

- [x] 4.1 Relay store atomicity across store instances: a red-first test races
      two `RelayStore` instances on one root (two relay processes sharing a
      store directory) and loses no sync. The read-modify-write is serialized
      by a per-project flock — the per-store mutex cannot queue a second
      instance, and the shared tmp path is only safe for one writer at a time.
      Verify: `cargo test -p valoric-relay --lib two_stores_on_one_root_lose_no_sync`

- [x] 4.2 The fsync policy: `LogFile::append` syncs before returning (a record
      is durable when `append` returns — flushed AND synced, not page-cache
      only), and the torn-tail cut at open syncs (a power cut after repair
      cannot resurrect the torn bytes). Relay store `write_atomic` syncs the
      tmp before the rename publishes it and syncs the directory after.
      Verify: `cargo test -p valoric-core --test durable && cargo test -p valoric-relay --lib`
- [x] 4.3 Real-process gates: a child whose appends returned is SIGKILLed and
      every returned record survives reopen (dense, no torn tail); a live
      handle recovers a SIGKILLed sibling's torn tail and continues dense;
      four real processes append a dense `0..999` log that folds like the
      sequential union — the multi-process claim is owned by the gate now.
      Verify: `cargo test -p valoric-core --test durable`
- [x] 4.4 Relay store torn-file property: a store file truncated at every byte
      offset loads its complete prefix (never empty, never a panic), the next
      sync heals the file to canonical bytes without losing the prefix, and a
      completed replace leaves no tmp behind.
  - Verify: `cargo test -p valoric-relay --lib a_torn_store_file_never_loses_the_complete_prefix && cargo test -p valoric-relay --lib replace_leaves_a_canonical_file_and_no_tmp`
