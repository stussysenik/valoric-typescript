# Proposal: durable (the log survives the process)

> **Status:** proposal + spec + tasks; built by this session.
> **Language:** Rust — T1 agreed.
> **Depends on:** `ledger` closed (events, canonical NDJSON format, `DOCS/FORMAT.md`).

## Why

The first NOT PROVEN item on the board (tasks/state.json): "The log is in-memory only.
Durability, on-disk persistence, and concurrent appenders are untested." Local-first
(`CLAUDE.md` §3) is the architecture, and v1.0.0's gate — "a document authored offline
on two machines converges without a server round-trip, under a property test" — cannot
exist while the log dies with the process. Durability is the prerequisite, not the
whole of replication: two machines can only converge over a log that survives.

The sibling Haxe tree proved the same structure: `ledger/events.jsonl`, one canonical
record per line, append-only, torn-tail skipped and *named* on load. We port those
laws to this repo's format (`DOCS/FORMAT.md` §1 already defines the line grammar).

## What Changes

- **`core/src/durable.rs` — `LogFile` (native leg only).** Opens (or creates) the log
  at a path, appends events as one canonical NDJSON line each, and reloads them on
  open. `append` is the only write; `seq` is assigned by the file's loaded event count,
  so density survives reload. The file format is the existing v0.1 format — no new
  wire bytes.
- **Torn-tail repair.** A file cut off mid-record loads its complete records, names the
  skipped byte range, and truncates the torn bytes so the next append never lands after
  garbage. A corrupt line that is *not* the final line refuses the load outright —
  that is tampering, and is refused, never silently dropped.
- **Concurrent appenders.** `append` takes an exclusive file lock (`std::fs::File::lock`,
  flock on unix) for the read-count + write sequence, and absorbs lines written by
  other handles since its last sync. N threads, each with its own handle on the same
  path, produce a dense `0..N*M-1` log with no torn lines.
- **The gate owns the honesty.** verify.sh runs the durable tests as their own named
  leg and prints PROVED; power-loss durability (no fsync in v0), multi-*process*
  writers (threads proven, processes share the same flock but are not spawned by the
  gate), and the wasm32/browser leg (no filesystem; the surface seam persists via the
  Tauri fs commands) stay NOT PROVEN.

## What This Change Does Not Do

- **No versions.jsonl, no HEAD file.** The sibling repo persists three files; this repo
  derives versions from events (`history.rs` is a read of the log, `CLAUDE.md` §3 —
  undo is a read). A second persisted file would be a second model of the document,
  which `CLAUDE.md` §2 forbids. Events are the only durable truth; everything else
  re-folds.
- **No fsync policy.** `append` flushes to the OS but does not `sync_all`. The gate
  proves survival of process death, not of power loss; that line stays NOT PROVEN.
- **No browser (wasm32) persistence in the core.** wasm32-unknown-unknown has no
  filesystem. The browser's document lives in the surface seam (Tauri fs commands
  already exist in `src-tauri`).
- **No merging, no convergence.** That is the v1.0.0 change and depends on this one.

## Open Questions for the User

1. **File layout:** single `events.jsonl` (chosen here, per `CLAUDE.md` §2) vs. the
   sibling's three-file layout. Confidence: 0.9 — a derived value does not need a file.
2. **Concurrent appenders proof:** threads with separate handles (chosen; exercises the
   same flock a second process would take) vs. spawning real child processes in the
   gate. Confidence: 0.8 — flock semantics are identical; the process spawn buys
   nothing the gate can see.
3. **fsync cadence:** none in v0 (chosen; flush per append). Revisit when power-loss
   durability is sold. Confidence: 0.7.
