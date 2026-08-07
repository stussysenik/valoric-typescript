# Proposal: rung-05 — data-backed list, the resource seam goes live

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Sept 2026; WEEK-01
> anticipates the first slice Wed Aug 12.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** rung-01 (circle), rung-02 (interactive runtime),
> rung-03 (motion), the resource seam (closed — `ts/resource.ts` typed local
> adapter, `ts/test-resource.ts` 6/6, verify.sh "resource adapter" leg).

## Why

Rungs 01–03 drew their documents by hand. Rung 05 is the first whose data is
**not authored into the document** — it is fetched, validated at a typed
boundary, adopted, or refused by name. The resource seam is built and gated;
this rung makes it a round trip: a list whose rows are resource data, where
**offline is the default path** (CLAUDE.md §3 — a boot with no provider
contact renders and is usable), a **data failure refuses named with zero
bytes**, and a **reload replays byte-identically**.

The list is the smallest resource round trip: one root, one list node, one
pinned schema (version + typed fields), a refresh act that journals adopted
rows as typed events through the same append path a point-verb edit uses,
and loading/refused states that are **reads of the runtime**, never UI
shadow state.

## What it refuses

- **No network dependency.** The runtime boots and renders from the rolled
  state / the local adapter with zero provider contact; the fetch is an
  explicit act (a refresh), never a boot requirement. Offline is the default,
  not a degraded mode.
- **No unvalidated rows.** Every adopted row passes the seam's schema check
  (version + field types) before a byte is journaled; an invalid payload is a
  named refusal (`resource_snapshot_version_or_shape`,
  `resource_field_type:<field>`), zero bytes.
- **No hidden failure.** A provider that does not answer is
  `rung05_fetch_failed`, named; the last good rows still render.
- **No second list model.** The rows are document data; the UI renders the
  folded rows through the runtime's status reads
  (`idle | loading | ready | refused:<name>`), never a UI-local shadow.
- **No motion, no wire.** Rungs 02 and 03 own those; a motion/clock or wire
  construct in this document is refused by name (`rung05_static`).

## The gate that matters (red-first)

`node --experimental-strip-types --test apps/rung-05/test.ts` fails red
first, then proves: a boot with no provider contact renders the list (offline
default); a successful refresh journals valid rows and writes the validated
snapshot; a failed refresh refuses by name and changes no byte; the last
good rows still render; a reload replays byte-identically and boots clean
(T23); the loading/refused states are reads of the runtime, never shadow
state.

## Open questions

None. The rung is specified. (The refresh act is a manual act — a button —
per the offline-default doctrine; an auto-refresh on settle is a later
rung's business, mirroring relay's manual sync, T20.)

## What closes it

1. `apps/rung-05/` ships: the list document (root, list node, pinned schema,
   rows as document data), the resource runtime (offline-default boot,
   refresh act, status reads, named refusals), the emitted app, host page,
   refusal list, gate leg.
2. The session records the browser E2E (boot offline → refresh refuses →
   reload replays) as evidence; the verdict stays the user's.
3. The leg file ships under the lane's paths and the checkpoint note names it
   so PM-01 (lane 26) wires it into `verify.sh` (swarm PROTOCOL §3).
