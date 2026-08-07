# relay — tasks

Implement `specs/relay/spec.md` exactly. One commit per task — the commit is
the user's act (CLAUDE.md §7); the agent leaves the tree dirty and says what
changed. Built by the swarm under the T20 rulings (full-log, axum, manual
sync, no device attribution); this checklist records the evidence each unit
closed with.

## 1. The pure relay law

- [x] 1.1 `core/src/relay.rs` — `relay_sync(cache, client)` =
  `serialize_log(merge(parse_log(cache), parse_log(client)))` with the
  existing spellings: no event construction, no wall clock.
  `core/src/wasm.rs` exports `relay_sync`; `ts/index.ts` wraps it as strict
  `relaySync`. The absence gate's 'sync' needle is amended: the seam is the
  one sanctioned spelling, and no panel spells it.
- [x] 1.2 `core/tests/relay.rs` — on BOTH legs via `cfg_attr`: the response
  contains no fabricated event (multiset containment over 50 random runs),
  sync order is byte-irrelevant, client-after-sync converges to the cache,
  re-sync is idempotent, an empty push is a pull, and a pinned FNV-1a
  fingerprint (`RELAY_FINGERPRINT`, seed 7 — independent of merge.rs's pin)
  is asserted by both legs.
- [x] 1.3 **Gate:** `cargo test -p valoric-core --test relay` on both legs
  and the wasm32 fingerprint leg in `verify.sh` → `exit=0` with PROVED
  lines.

## 2. The server crate

- [x] 2.1 `server/` crate — workspace member `valoric-relay`, binary
  `valoricd` on **axum** (T20 ruled the HTTP surface). `server/src/store.rs`:
  `RelayStore` — one canonical v0.1.0 log per project at
  `<store>/<project>.log`, loaded via `parse_log`, replaced atomically (tmp +
  rename), the only write. No document logic: the merge call is the core's.
- [x] 2.2 `server/src/lib.rs` — `handle(store, method, path, headers, body)
  -> Outcome` touching no socket: `POST /v0/sync/<project>`; a body is
  refused by name (`relay_malformed`, 400) unless byte-stable under
  parse→re-serialize, store untouched; `merge(stored, received)`; atomic
  replace; 200 with the merged canonical NDJSON. `app(store)` is the axum
  router; OPTIONS preflight + `Access-Control-Allow-Origin` for loopback
  origins only, any other origin → 403; `project_law` refuses traversal by
  name; `bind_law` refuses a non-loopback bind by name.
- [x] 2.3 `server/tests/relay.rs` (handle-level, no port) — merge-on-push
  equals a locally-computed `merge`; idempotent double push byte-stable;
  `relay_malformed` on torn tail / mid-file line / non-canonical spelling /
  non-UTF-8, byte-neutral; empty push clones the stored log; two offline
  logs converge to `merge(a,b)`; same-field conflict resolves by LWW and the
  loser stays; the store file re-reads as a v0.1.0 ledger; origin and
  preflight loopback-gated; `project_law` traversal refused; no wall clock
  in `server/src` (needle test).
- [x] 2.4 `server/tests/round_trip.rs` (live) — `valoricd` refuses a public
  bind at the CLI with a named refusal; two devices converge over real HTTP
  on an ephemeral loopback port to the locally-computed `merge(a,b)` bytes;
  the store file is the same ledger a reader parses; a malformed body is
  refused by name over the wire and the store does not move; the child is
  killed and the temp store removed.
- [x] 2.5 **Gate:** `cargo test --package valoric-relay` (12 handle-level +
  2 live tests) and `cargo clippy -D warnings` at zero; `verify.sh` →
  `exit=0` with a PROVED line naming the server leg.

## 3. The client seam and the automatic conflict UI

- [x] 3.1 `ts/relay.ts` — `Call` transport argument (`fetchCall(RELAY_BASE_URL)`
  in the app, a fake in tests); `syncProject(call, project, log)` pushes
  canonical NDJSON and returns the merged bytes; `relay_unreachable` on a
  connection failure, `relay_refused` carrying the server's reason on
  non-200; `describeMerge(local, merged)` — count of events merged in (never
  negative) and their writer classes (T20: no device attribution).
- [x] 3.2 `ts/workspace/shell.ts` + `shell.css` — a Sync action on every
  page toolbar and a sync line in the status strip ("not synced" → "synced ·
  N merged from relay"); on a sync whose response merged remote events, adopt
  through the existing reopen path (`saveDocument` → `replayLog` →
  `rebuildDag`) and show the transient notice naming the count and writer
  classes. No prompt, no arbitration UI; sync is a manual act (T20).
- [x] 3.3 `ts/test-relay.ts` — the pure-law tests (no fabrication, canonical,
  byte-equal to local merge, order-independent, idempotent, empty push is a
  pull) plus seam tests with a fake transport: `syncProject` posts the whole
  log and returns the merged bytes; `relay_unreachable` and `relay_refused`
  are named; `describeMerge` counts and names writer classes and is never
  negative; the adopted merge is canonical and folds. 11 tests.
- [x] 3.4 **Gate:** `node --experimental-strip-types --test ts/test-relay.ts`
  at zero; `pnpm check` at zero; `verify.sh` → `exit=0`.

## 4. End to end and the record

- [x] 4.1 Browser E2E — two isolated contexts (two devices, separate storage)
  against a live `valoricd` (`--store /tmp/relay-e2e-store`): device A booted,
  inserted and dragged a box (7 events · 2 ops), Sync → the relay store
  `p-msiykdoq-x01vv8.log` held exactly the 7 canonical events; device B (same
  project id, fresh storage) dragged offline, Sync → "synced · 7 merged from
  relay" and adopted through the reopen path, relay store = 14 lines; A synced
  → "synced · 7 merged from relay", 14 events · 6 ops — both devices held the
  same bytes as the store file (verified by an empty push returning 14 lines
  and A's localStorage doc matching). Conflict: A dragged box-3 (t=8356212),
  synced; B dragged box-3 to a different spot (t=8418387), synced → relay 21;
  A synced → "synced · 3 merged from relay", 21 events · 8 ops — the folded
  box-3 was B's write (the later `t` won LWW: x=752,y=431), and A's losing
  write stayed in the log (seq 14-17) as replayable history. Reload (the
  DevTools browser recycled A mid-session): 21 events · 8 ops replayed
  byte-identically from localStorage with the sync line back at fresh-boot
  "not synced". Consoles clean on both devices. One real defect found and
  fixed: the axum preflight answered only `Access-Control-Allow-Origin`, so
  the browser refused the `content-type` header (`relay_unreachable` in the
  sync line, CORS error in console) — the preflight now answers the full
  allowance set (Allow-Headers: content-type, Allow-Methods: POST, OPTIONS),
  pinned by a handle-level test; the E2E then ran clean.
- [x] 4.2 `verify.sh` — the merge-era NOT PROVEN lines for the relay round
  trip and the conflict UI removed; honest replacements printed (relay
  power-loss atomicity, concurrent syncs, TLS/auth/public binding, auto-sync).
  `DOCS/FORMAT.md` §6 (the relay payload is the v0.1.0 log, refusal law).
  `DOCS/DECISIONS.md` T20 (agreed) records the user's four rulings; the
  change close is recorded in `tasks/state.json` and `tasks/session.log`.
- [x] 4.3 **Gate:** full `./verify.sh` → `exit=0`, all legs green, NOT PROVEN
  list bounded as the spec requires.

## 5. Concurrency — one connection at a time

- [x] 5.1 `server/tests/concurrent.rs` — the red-first repro for the spec's
      "no concurrent access to a project's file": two devices sync the same
      project at the same moment (barrier-released threads, N runs; live
      leg over real HTTP); the store must end holding `merge(base, a, b)`
      with no lost event, and the file must re-read as a canonical ledger
      after every run. Red on the racy axum shell (concurrent connections,
      last-rename-wins); the fix serializes the read-modify-write under one
      per-store lock — queue, not refusal, which is the spec's contract —
      and the same test goes green.
  - Verify: `cargo test -p valoric-relay --test concurrent`
