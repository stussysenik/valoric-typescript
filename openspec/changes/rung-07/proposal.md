# Proposal: rung-07 — two-device convergence, the product claim goes live

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Aug 10 target.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** relay (closed — T20 ruling), relay-clone (closed), the
> core merge law (closed), the rung pattern (rungs 01–03), agent 32
> (valoricd ops — the demo spawns the built relay server).

## The falsifiable claim

The product claim (CLAUDE.md §1): **an edit made in any of the three verbs
is the same event on the same document, and the other two see it
immediately.** Rungs 01–03 proved one device's verbs on one document.
Relay + relay-clone proved one device can sync and a second can clone.
Rung 07 is the first time two live devices edit the **same** document
against the live relay and converge — no bridge, no export, no sync engine
of the demo's own. The demo: two panels (device A, device B), one project
on a live valoricd, a manual Sync button per device (T20), and after the
convergence sequence both panels fold the same canonical log to the same
state and the same fingerprint.

## Why

The convergence claim is the moat (law §10) — the local-first log that
makes the document correct offline. Every prior leg proved it in pieces:
the merge property in `openspec/changes/merge` (closed), the relay
contract in `openspec/changes/relay` (closed, T20 ruled), the clone path
in `openspec/changes/relay-clone` (closed). Rung 07 is the first time the
whole chain runs as one artifact a person can watch: A types, B sees it,
they diverge, they converge. It is the smallest live proof of
`fold(merge(a,b)) == fold(merge(b,a))` wearing a face.

## Strongest objection

The convergence claim is the moat (law §10) — but it is proven only in
pieces: the merge property in its own closed change, the relay contract in
another, the clone path in a third. No artifact yet runs two live devices
editing the same document against a live relay. Until A types, B sees it,
they diverge, and they converge in one watchable artifact,
`fold(merge(a,b)) == fold(merge(b,a))` is a set of green gates, not a
product claim.

## What it refuses

- **No second document model.** Every device's state is `fold(log)` of its
  canonical log; the canonical log is the only fact. No device attribution,
  no identity beyond the project name (T20).
- **No sync engine in the demo.** The demo speaks only the relay's existing
  contract: full-log `POST`/`GET /v0/sync/<project>` (T20 full-log
  exchange), LWW conflict resolution on the relay's canonical log (relay
  law), manual sync trigger (T20). A feature that needs a sync step outside
  that contract is not built.
- **No server invention.** The relay stays a relay and a cache. Convergence
  is the client's read of the log (law §3) — a fold never needs a server
  round-trip, only a byte exchange.
- **No auto-sync, no presence, no device identity** — T20, a user gate.
- **The face is never self-certified** (law §9): the demo is served and
  probed mechanically; the visual verdict is the user's.

## The gate that matters (red-first)

`node --experimental-strip-types --test apps/rung-07/test-rung-07.ts` fails
red first, then proves: A journals an edit → sync; B syncs → folds A's
edit; B journals an edit → sync; A syncs → both devices fold the same
canonical log to the same state and fingerprint; `replay(shuffle(merged))
== replay(merged)` (merge law re-pinned); every refused sync (unknown
project `clone_unknown_project`, unreachable relay `relay_unreachable`,
refused push `relay_refused`) is byte-neutral and named.

## NOT PROVEN here

The visual verdict (the user's, law §9). Latency and throughput (the demo
moves whole logs, T20 v0 — measured later or never). The desktop path (no
Tauri leg in this rung). The offline-then-sync path is node-proven; the
live browser walk is session evidence, not a gate.

## Open questions

None. The rung is specified. Lane 07's rung-06 may share seams; this
lane's tasks stay self-contained under `apps/rung-07/**` — an ownership
note is filed if that changes (protocol §3).

## What closes it

1. `apps/rung-07/` ships: the two-device document, two device runtimes,
   the sync client (relay contract only), the refusal list, the red-first
   node test, the live leg, and `LEG.md` for PM-01.
2. The session records the live two-device walk (A edits → B sees it →
   diverge → converge → reload replays) as evidence; the verdict stays the
   user's.
