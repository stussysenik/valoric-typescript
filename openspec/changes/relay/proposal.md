# Proposal: relay — the round trip that was explicitly deferred

> **Status:** closed. The user ruled all four open questions in-session
> (T20, agreed 2026-08-07); the change was implemented by a swarm and closed
> on a green `./verify.sh` (exit 0).
> **Release:** post-v1.0.0 — the roadmap's "paid tier" entry point.
> **Language:** TypeScript + Rust — T1 agreed. Server edge: Rust, same core.
> **Depends on:** merge (closed) — the merge law is the relay's only resolver.

## Why

`openspec/changes/merge` deferred this door by name:

> **No HTTP, no server, no accounts, no auth.** Convergence is a pure function.
> The relay is a later change (the roadmap's "paid tier"), and nothing here
> forecloses it — the merged log is the same bytes a relay would carry.

`tasks/state.json` carried the same sentence as the next unit an agent could
close. And the law names the server's role precisely (`CLAUDE.md` §3): **the
server is a relay and a cache, never the source of truth.**
`DOCS/PRODUCT-STRATEGY.md` places it in the Edge layer: "Relay, project
storage, publish, auth later — Rust server, never canonical."

The product claim this serves: two devices of one person each hold the full
document on disk; the relay carries the merged log between them. Neither side
trusts the other's bytes — each adopts only what the merge law admits. The
relay is not a second model of the document: it embeds the core crate and
calls the same `merge`, `parse_log`, `serialize_log` the client calls.

## The mined source

`~/Desktop/valoric/sync/` (Haxe, read-only) is the kernel authority's relay:
`Valoricd.hx` (the daemon), `Client.hx`, `Wire.hx`, `Http.hx`, `Store.hx`. The
parts that survive the protocol difference, restated:

- **`handle` is the whole server.** Routing, dispatch, and every refusal take
  the store root as an argument and touch no socket; `main()` is a thin socket
  shell. The endpoints are exercised without a process, a port, or a sleep.
- **The bind law.** Loopback only, one connection at a time, no threading, no
  TLS, no keep-alive. Public hosting is a blocking user gate: a pure function
  with a test.
- **A relay failure wears the shape the client's own refusals wear.** A named
  reason, not a fabricated transcript.
- **The store is readable by any ledger reader.** Each project persists as one
  canonical v0.1.0 log file — `parse_log`/`serialize_log` are the only
  spellings, on both sides of the wire.
- **A printed URL is a claim about a machine.** The client raises rather than
  writes a refusal into a file no server could serve.

What does NOT survive: the sibling's protocol is hash-DAG shaped
(Offer/OfferAck/Pack/Send/SendAck over version DAGs). Our merge law is a total
order over event logs with content dedupe and dense renumber — convergence
needs no frontier negotiation, no need-set, no pack assembly. **A push is a
pull**: the client uploads its log, the relay merges it into its copy, and the
response *is* the merged log. One endpoint, one format.

## What Changes

- **The pure relay law (unit 1)** — `core/src/relay.rs`:
  `relay_sync(cache, client)` = `serialize_log(merge(parse_log(cache),
  parse_log(client)))`, exported through wasm and the strict TS wrapper
  `relaySync`. Both legs prove the same pinned fingerprint. No new math, no
  wall clock, no event construction.
- **The server crate (unit 2)** — `server/`, binary `valoricd`, on **axum**
  (T20 ruled the HTTP surface). `handle(store, method, path, headers, body)`
  touches no socket; `app(store)` is the axum router; `main.rs` is the socket
  shell behind the bind law. One endpoint: `POST /v0/sync/<project>` — a body
  is accepted only if byte-stable under parse→re-serialize (else 400
  `relay_malformed`, byte-neutral), merged with the stored log via the core's
  `merge`, atomically replaced at `<store>/<project>.log` (tmp + rename), and
  answered 200 with the merged canonical NDJSON log. An empty push clones.
  OPTIONS preflight and `Access-Control-Allow-Origin` for loopback origins
  only; any other origin → 403. `project_law` refuses traversal by name.
- **The client seam (unit 3)** — `ts/relay.ts`: a `Call`-shaped transport
  argument (`fetchCall` in the app, a fake in tests), `syncProject` pushing
  canonical NDJSON and returning the merged bytes, named refusals
  (`relay_unreachable`, `relay_refused` carrying the server's reason), and
  `describeMerge(local, merged)` — the pure count/writer readout for the UI.
- **Automatic conflict UI** — merge is automatic (the law); the UI reports the
  resolution instead of asking. A Sync action on every page toolbar; the sync
  line in the status strip ("not synced" → "synced · N merged from relay"); a
  transient notice names the count and writer classes of merged events (T20:
  no device attribution — `w` stays `human | golem | import`). The losing
  write of a same-field conflict remains in the log and in history.
- **Adopt, never import.** The merged log replaces the session log through the
  existing reopen path (`saveDocument` → `replayLog` → `rebuildDag`). No new
  event is appended locally; nothing is re-journaled; a reload replays the
  adopted bytes byte-identically.
- **Gates** — `verify.sh` gains: the core relay leg (both legs, fingerprint
  pin), the seam leg (`ts/test-relay.ts`, pure law + Call seam + readout),
  and the server leg (`cargo test --package valoric-relay`, which includes
  the live round trip: `round_trip.rs` spawns `valoricd` on an ephemeral
  loopback port and runs a real two-device HTTP round trip to the locally
  computed `merge(a,b)` bytes). The merge-era NOT PROVEN lines for the relay
  round trip and the conflict UI come off; honest replacements print.

## What This Change Does Not Do

- **No auth, no accounts, no TLS, no public binding.** Loopback only, one
  connection at a time — the bind law, unchanged (T20). A relay that serves a
  LAN is a later change behind a user gate.
- **No delta protocol, no offer/pack negotiation.** The whole log travels each
  sync (T20 ruled full-log); 36k-event capacity bounds the size. Deltas are a
  later optimization behind the same endpoint.
- **No new format, no wire type.** The v0.1.0 log is the payload; the frozen
  fixture is the contract, on both sides.
- **No auto-sync.** Sync is an explicit user act — a toolbar action — the
  editor never waits on the network (T20 ruled manual).
- **No conflict prompt.** The merge law is deterministic and recorded; there is
  no arbitration UI to build and no branch to present.
- **No device attribution.** The conflict UI names byte counts and writer
  classes, never device names — the v0.1.0 format has no device identity
  (T20).
- **No wall clock in the relay.** It never invents a timestamp; it cannot win
  a conflict, only order the ones already recorded.
- **Concurrent syncs stay NOT PROVEN** — one connection at a time, one writer
  per file on the server; relay-store power-loss atomicity (no fsync policy)
  stays NOT PROVEN, the same honesty gap as the durable log's.

## Open Questions for the User

All four open questions were ruled by the user in-session and recorded as
T20 (agreed): **(1)** full-log exchange — the client sends its whole log and
the server answers its whole merged log; no diff protocol, no cursor.
**(2)** axum for the HTTP surface — one `POST /sync/<project>` endpoint.
**(3)** manual sync trigger only — a Sync command in the status strip.
**(4)** no device attribution — `w` stays `human | golem | import`; the
conflict UI names byte counts and LWW outcomes, never device names.
