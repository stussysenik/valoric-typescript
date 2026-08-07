# OPS — the valoricd playbook (boring platform, T27 L5)

Status: playbook v1, 2026-08-07. Grounded in the binary's actual behavior as
of this date — every command below was either run from this tree or is the
usage string the binary itself prints (`usage: valoricd --listen
<host>:<port> --store <dir>`). This file is the named-refusal list for the
relay server: what can break, what the symptom is, and what heals it.
MTTR is replay (T27). Nothing here ever mutates a document — the store is a
relay and a cache, never the source of truth (CLAUDE.md §3).

## What valoricd is

One Rust binary, one endpoint, one store. It relays whole canonical logs
between devices: a client pulls the project log (GET) or pushes its log
(POST); the store merges by full-log exchange (T20) and answers with the
merged canonical log. The document's truth lives on the user's disk; this
process is the post office, not the vault.

- Binary: `valoricd` (package `valoric-relay`, workspace `server/`; the
  crate's `[[bin]]` is named `valoricd`, server/Cargo.toml — the stale
  `valoric-relay` spelling was corrected 2026-08-07).
- Endpoint: `GET|POST /v0/sync/<project>` — anything else answers
  `relay_not_found` with a named refusal (server/src/lib.rs:160).
- Default port: 4640 (server/src/main.rs:18).
- Store: one directory, one file per project (`<project>.log`, canonical
  NDJSON), plus a `<project>.lock` and a `<project>.log.tmp` during an
  atomic write (server/src/store.rs:34-91).

## The bind law — the one safety valve

`bind_law` (server/src/lib.rs:29) refuses every host except loopback:
`127.0.0.1`, `localhost`, `::1`. Public hosting is a blocking user gate —
the refusal is named (`public hosting is user-gated: binding <host> is
refused — loopback only`) and the process exits non-zero. If a future
deployment needs the network, that decision is the user's act and the law's
test changes with it. Until then: **if you see this refusal, you asked for
the wrong host; bind loopback.**

## Run

```sh
# from the tree root
cargo build -p valoric-relay --release
target/release/valoricd --listen 127.0.0.1:4640 --store ./relay-store
```

- The store directory is created on first use; it does not need to exist
  beforehand.
- Two instances on one store root are safe: syncs are serialized per
  project by `<project>.lock` and writes are `tmp + rename` atomic
  (`two_stores_on_one_root_lose_no_sync` and `a_torn_store_file_never_loses_the_complete_prefix`
  are red-first tests in server/src/store.rs).
- Loopback only. No TLS, no auth, no user gate — the launch relay runs on
  the developer's machine, and rung-07's two-device demo runs against
  `127.0.0.1`.

## Health

There is no `/health` route; the endpoint surface is exactly
`/v0/sync/<project>` and nothing else (the 404 refusal names that). Health
is the wire test, which is also the product test:

```sh
# a live relay answers a known project with the canonical log
curl -s http://127.0.0.1:4640/v0/sync/demo -o /tmp/probe.log && head -1 /tmp/probe.log
```

- Exit 0 at boot + answering GET is the health gate. If the process is up
  but the curl hangs, check the port bind (`lsof -i :4640`); if curl gets
  a connection refused, the process is down — that is a process restart
  (L5), not a document repair (L0-L4).

## The failure table (named refusals, and what heals)

| Symptom | Refusal / diagnosis | Healing act (MTTR = replay) |
|---|---|---|
| Bind refused | `public hosting is user-gated: binding <host> is refused` | rebind loopback; public hosting waits on the user gate |
| Unknown route | `relay_not_found: expected GET or POST /v0/sync/<project>` | the client spoke a second protocol; fix the client, never widen the route |
| Unknown project GET | `clone_unknown_project` (404, byte-neutral) | the project has no log yet; a client with an empty log adopts by naming it (relay-clone leg) |
| Torn store file | the complete prefix is never lost (test-proved) | the next sync heals: the relay answers the canonical merged log and the client replays it — repair is a pull, free (L3) |
| Two processes on one root | serialized by `<project>.lock`, tmp+rename atomic | nothing to do; the test proves no sync is lost |
| Corrupt client log | named by the grammar before append | the relay answers byte-identical; the client's own fold refuses by name (T23) — the log never heals itself (L0) |
| Process death | MTTR = restart + replay | restart the binary; every replica heals by pulling the whole log (L3); supervision of the *runtime* is L5 and is the only layer where restart is a valid answer |

## Backups and the ledger

The relay store is a cache; its backup policy is therefore trivial: **back
up the user's document, not the relay.** The store directory can be
`cp -r`'d at any moment — the atomic write discipline means a torn copy
heals on the next sync. PocketBase (factory DB, T26) is a separate binary
and a separate playbook, not this one. If the relay store is lost, no
document is lost — every client replays its own log back on the next sync.

## NOT PROVEN (printed honestly)

- TLS, auth, and public binding — all blocked behind the user gate.
- A multi-host deployment — the relay has never run off a laptop.
- Load beyond a handful of projects — the store is one file per project
  with a per-project lock; the capacity envelope is unmeasured.
- The rung-07 two-device E2E — PROVEN mechanically 2026-08-07: the live
  probe (apps/rung-07/live-probe.ts) spawned the real binary, drove two
  runtimes through fetchCall, and printed `CONVERGED` on the merged
  canonical log; the visual verdict (a person clicking Sync by hand) stays
  the user's, and the browser-button walk remains their act.

## The refusal list is the playbook

Every named refusal above is a diagnosis: the same sentence the process
prints is the sentence the operator acts on. A playbook entry without a
matching refusal name in the binary is a defect — the list is
machine-verified by the relay's own tests, and this file exists to make
the list legible, never to widen it.
