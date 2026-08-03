# Design: merge — the format freezes, and two offline machines agree

> **Change:** merge
> **Release:** v1.0.0 — "arbitrary applications"
> **Status:** design complete
> **Depends on:** every prior change closed and gate-green (ledger … clock,
> workspace shell); T1 (languages), T3 (local-first), T5 (wall time is data)

## Overview

The merge change makes the v1.0.0 gate real in both halves. First, the format is
frozen by a pinned fixture and a SHA-256 literal that both legs assert — a v0.1.0
log opens in v1.0.0 unchanged, and any future byte break fails the gate. Second,
two offline machines converge: a pure, deterministic merge function orders the
union of their logs by a total order over recorded data and folds to one state,
byte-identical on both machines, under property tests — no server, no clocks, no
conflict UI.

## Architecture

```
   machine A log ──┐
                   ├──▶ merge(a, b) ──▶ merged log ──▶ fold ──▶ State (byte-identical)
   machine B log ──┘     (pure, total order,          (unchanged, pure replay)
                          dedupe, dense seq)
                            │
                            ▼
              store.rs (pure) ── snapshot ── ts/store.rs ── node fs (tests) / Tauri fs (app)
                            │
                            ▼
              core/tests/fixtures/v0.1.0.log  ←  pinned bytes + SHA-256 literal gate
```

### Merge invariants

1. **Total order over data, not over arrival.** Sort by `(t, w, kind, canonical
   payload bytes)`. No wall clock is read; `t` is data already recorded (T5).
   `core/tests/surface.rs` needles extend to `merge.rs` so the no-clock claim is
   enforced by grep from outside, as everywhere.
2. **Identity is the recorded bytes.** Events with identical bytes are the same
   event and appear once. No caller-provided id is consulted.
3. **`seq` is dense after merge.** Renumbered from 0 in merge order, so the
   merged log is a valid v0.1.0 log any machine can load and fold — the same
   bytes a future relay would carry.
4. **Fold is untouched.** The merged log folds exactly as any log folds; merge
   only produces logs.

## Data Structures

### `core/src/merge.rs`

```rust
pub fn merge(a: &[Event], b: &[Event]) -> Vec<Event>
```

Pure. Sort key: `(t, w, kind, canonical payload)`. Output: `Vec<Event>` with
dense `seq`. No I/O, no clock, no allocation shared with the callers.

### `core/src/store.rs`

```rust
pub struct Store { events: Vec<Event> }   // append assigns dense seq

pub fn snapshot(&self) -> Vec<u8>          // serialize_log (canonical NDJSON)
pub fn load(bytes: &[u8]) -> Result<Store, ParseError>  // parse_log; torn trailing line skipped
```

No file I/O in the core. The seam is `ts/store.ts` (node fs in tests, Tauri fs
in the app); the wasm leg needs no fs and gets no file API.

## Tests

- `core/tests/merge.rs` — freeze gate (parse/fold/re-serialize/SHA-256/dual
  assertion) and merge properties (commutativity, associativity, idempotence,
  dedupe, same-field LWW determinism, shuffle law after merge) on both legs from
  one file via `cfg_attr`, the `core/tests/fold.rs` discipline.
- `ts/test-convergence.ts` — keeps the disjoint-field shuffle law; adds
  `fold(merge(a,b)) == fold(merge(b,a))` for all logs.
- Durability — store test: temp file write → reload → byte-identical + same
  fold; torn final line skipped with no error (FORMAT.md §1).
- Cross-leg identity — wasm `mergeEvents` bytes == native merge bytes for the
  same pairs (same discipline as the fold's pinned FNV-1a literal).

## Gates

- `verify.sh` runs the cumulative suite; the merge change adds: the freeze leg
  (fixture + SHA-256), the merge property legs, the durability leg.
- Printed PROVED: format freeze, merge convergence, durability.
- Printed NOT PROVEN (the gate prints what it did not prove): concurrent
  appenders to one file, server round-trip, conflict UI, structural sharing in
  fold (unchanged from ledger §3.3).
