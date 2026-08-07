# Design: relay — the round trip

## Overview

The merge law (closed, v1.0.0) is the whole protocol. The relay is a cache that
applies `merge` to every log it is handed; the client applies `merge` to every log
it is handed back. Because `merge` is commutative and idempotent, no cursor, no
clock, no version exchange exists — a whole-log round trip converges two machines
that never meet. **A push is a pull**: the client uploads its log, the relay merges
it into its copy, and the response *is* the merged log. One endpoint, one format,
and the relay fabricates nothing: every byte it returns was written by a client.

## Architecture

```
┌─ machine A (workbench) ─┐         ┌─ valoric-relay (server/ crate) ─┐
│ ts/relay.ts (Call)      │  POST   │ valoricd: axum shell (bind law)  │
│  syncProject            │ ──────► │   handle(store, method, path,    │
│  describeMerge          │ ◄────── │     headers, body) → Outcome     │
│  adopt via reopen path  │   200   │   merge(stored, received)        │
└─────────────────────────┘         │   atomic replace <store>/        │
                                    │     <project>.log (tmp + rename) │
                                    └──────────────────────────────────┘
```

- **The core crate is the relay's only model.** `server/` embeds `valoric-core`
  as an rlib and calls `merge`, `parse_log`, `serialize_log` for every document
  operation. No fold, no grammar, no op construction in the server crate — only
  routing, storage, and the merge call. The relay cannot drift from the law
  because the law is the same binary.
- **The pure relay lives in the core too.** `core/src/relay.rs` —
  `relay_sync(cache, client)` = `serialize_log(merge(parse_log(cache),
  parse_log(client)))` — the same bytes, exported through wasm and the strict
  TS wrapper `relaySync` (unit 1, both legs, cross-leg fingerprint pin).
- **`handle` is the whole server.** It takes the store root as an argument and
  touches no socket: routing, dispatch, every refusal. `valoricd` (`main.rs`)
  is the axum socket shell (T20 ruled the HTTP surface): loopback only, one
  connection at a time, `Connection: close`. Tests exercise the identical
  bytes without a process, a port, or a sleep.
- **The client adopts, never imports.** A merged response is adopted through the
  existing reopen path (`saveDocument` → `replayLog` → `rebuildDag`): no local
  event is appended, no op is re-journaled, a reload replays byte-identically.
- **The conflict UI reports, never asks.** `describeMerge(local, merged)` names
  the count and writer classes of arrived events (T20: no device attribution —
  `w` stays `human | golem | import`); the status line and a transient notice
  show them. Merge resolution never prompts — LWW decided before the bytes were
  stored, and the losing write stays in the log and in history.
- **Sync is a manual act.** A Sync action on every page toolbar; the editor
  never waits on the network (T20 ruled out auto-sync).

## Invariants

1. **The relay adds no ordering of its own.** The response bytes equal
   `serialize_log(merge(s, b))` computed directly against the core — asserted
   against a locally-computed merge in the same test.
2. **The wire is canonical by refusal.** A body is accepted only if it is
   byte-stable under parse→re-serialize (`body == serialize_log(parse_log(body))`);
   anything else is 400 `relay_malformed` and the store does not move a byte.
3. **Sync order cannot matter.** Commutativity of `merge` — two offline devices
   converge through the relay to `merge(a, b)` bytes in any order.
4. **Re-sync changes zero bytes.** Idempotence of `merge`, asserted on the store
   file and on the response.
5. **The store file is a readable ledger.** `<store>/<project>.log` is a v0.1.0
   log: any ledger reader parses, folds, and re-serializes it byte-identically.
   No sync code is needed to read it.
6. **The cache is replaced, never appended.** `merge` renumbers `seq` densely, so
   a sync result can differ from the store file in more than additions. The only
   write is atomic replace: temp file + rename. Power-loss atomicity (no fsync)
   is printed NOT PROVEN, the same honesty gap as the durable log's.
7. **A refusal is byte-neutral.** Malformed uploads, non-loopback binds, and
   non-loopback origins are refused by name and change nothing.
8. **The relay never reads a wall clock.** It cannot win a conflict, only order
   the ones already recorded — `t` is data in the events.

## Data Structures

### `server/src/store.rs`
```rust
pub struct RelayStore { root: PathBuf }              // one v0.1.0 log per project
pub fn load(&self, project: &str) -> Vec<Event>      // parse_log'd events
pub fn replace(&self, project: &str, events: &[Event]) // tmp + rename, the only write
```

### `server/src/lib.rs`
```rust
pub struct Outcome { code: u16, body: String, content_type: Option<&str>, cors_origin: Option<String> }

pub fn handle(store: &RelayStore, method: &str, path: &str,
              headers: &HashMap<String, String>, body: &[u8]) -> Outcome
// POST /v0/sync/<project>: body must equal serialize_log(parse_log(body))
//   else 400 relay_malformed, store untouched;
// merged = serialize_log(merge(stored, received)); store.replace(merged);
// 200 with merged canonical NDJSON.
// OPTIONS: 200 for loopback origins only; Access-Control-Allow-Origin
//   reflects the origin only when loopback; any other origin → 403.
// project_law: letters, digits, '-' and '_' only — '.' blocks "..".

pub fn app(store: RelayStore) -> Router   // axum: /v0/sync/{project}, any method
```

### `server/src/main.rs` (binary `valoricd`, axum shell)
```rust
pub fn bind_law(host: &str) -> Result<(), String>  // 127.0.0.1 | localhost | ::1
// else refused by name before any socket opens (T20)
// axum::serve over one TcpListener; no TLS, no auth, no public binding.
```

### `ts/relay.ts`
```ts
type Call = (method: string, target: string, body: string) => Promise<string>;
// fetchCall(base) is the browser/node transport; tests pass a fake.

async function syncProject(call: Call, project: string, log: string): Promise<string>;
// pushes canonical NDJSON; 200 → merged canonical NDJSON;
// connection failure → RelayError('relay_unreachable: …');
// non-200 → RelayError('relay_refused: <server reason>')

function describeMerge(local: string, merged: string):
  { remoteCount: number; writers: string[] };
// count of events present in merged but absent locally — never negative —
// and the writer classes of those events (T20: no device attribution)
```

## Tests

| File | Proves |
|---|---|
| `core/tests/relay.rs` (both legs) | the pure relay `relay_sync` contains no fabricated event, is order-independent, client-after-sync converges to the cache, re-sync is idempotent, an empty push is a pull, and a pinned FNV-1a fingerprint is identical on native and wasm32 |
| `server/tests/relay.rs` (handle-level, no port) | merge-on-push == locally-computed `merge`; idempotent double push byte-stable; `relay_malformed` on torn tail / mid-file line / non-canonical spelling, byte-neutral; empty push clones the stored log; two offline logs converge to `merge(a,b)`; the store file re-reads as a v0.1.0 ledger; non-loopback origin/bind refused by name; project_law refuses traversal; no wall clock in `server/src` |
| `server/tests/round_trip.rs` (live, spawns the binary) | `valoricd` refuses a public bind at the CLI; two devices converge over real HTTP on an ephemeral loopback port to `merge(a,b)` bytes; the store file is the same ledger a reader parses; a malformed body is refused by name over the wire and the store does not move; the child is killed and the temp store removed |
| `ts/test-relay.ts` | pure relay via the wasm wrapper (no fabrication, canonical, byte-equal to local merge, order-independent, idempotent, empty push is a pull); the Call seam (whole log travels, merged bytes return, `relay_unreachable` / `relay_refused` named); `describeMerge` counts and names writer classes, never negative; the adopted merge is canonical and folds |
| Browser E2E (evidence, not gate) | two isolated contexts against a live `valoricd`: drag on A → Sync; drag on B → Sync; both faces show the same document; same-field conflict → both sync → both show the winner, notice names count + writer classes, losing write remains in history; reload replays byte-identically on both |

## Gates

- `cargo test --package valoric-relay` + `cargo clippy -D warnings` at zero —
  PROVED line (handle-level + live round-trip legs, in-workspace).
- `cargo test -p valoric-core --test relay` + the wasm32 fingerprint leg —
  PROVED lines (the pure relay, both legs).
- `node --experimental-strip-types --test ts/test-relay.ts` at zero — PROVED
  line (seam + conflict-UI readout).
- The merge-era NOT PROVEN lines for "server/relay round trip" and "automatic
  conflict UI" come off; honest replacements are printed: relay power-loss
  atomicity (no fsync policy on the store), concurrent syncs (one connection at a
  time), TLS/auth/public binding, and auto-sync on settle.
