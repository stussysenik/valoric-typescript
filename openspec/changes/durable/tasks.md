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
