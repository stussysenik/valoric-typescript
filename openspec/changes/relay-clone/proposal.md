# Proposal: relay-clone — device B gets the project from the relay

> **Status:** proposed 2026-08-07.
> **Release:** post-v1.0.0 — the named `NOT PROVEN` next item in
> `tasks/state.json`, the relay's final seam.
> **Language:** TypeScript + Rust — T1 agreed.
> **Depends on:** relay (closed — the server, the merge law, the seam, T20).

## Strongest objection

The strongest objection to a clone flow is that it can silently become a
second adoption path — a device that reaches the document any way other than
the reopen seam is a second parser and a second place for the log to drift.
The change answers by making clone the boundary case of push-is-pull: an
empty push is a full pull, the bytes returned are the relay's stored log, and
adoption flows through the one reopen path a sync uses. Any clone shape that
needs its own adoption path is refused, not built.

## Why

The relay round trip closed four units, but the second device still gets
its project id out-of-band, and `tasks/state.json` names the gap: **a relay
clone flow (device B gets the project id from the relay instead of
out-of-band)**. Clone is the smallest missing seam: a device with an empty
log walks up to the relay, names a project, and walks away holding the
project's full log — adopted through the same reopen path a sync uses, with
the same named refusals.

Push is pull (T20): the clone is the boundary case of the push-is-pull
law — an empty push to `/v0/sync/<project>` is a full pull. No second
endpoint shape, no offer/ack negotiation (the ruling that killed it in
relay), no fabrication: the bytes returned are the relay's stored canonical
log, merge law untouched.

## What it refuses

- **No fabrication.** A project the relay does not hold is refused by name
  (`clone_unknown_project`, 404, byte-neutral on both sides); a clone never
  invents a document.
- **No attribution.** No device identity is added to the log (T20: the
  v0.1.0 format has no device id).
- **No second adoption path.** The cloned log enters the device through the
  same reopen path a sync's merged log enters — one parser, one fold.
- **No auto-sync.** Sync stays a manual act (T20, user ruling); auto-sync
  on settle remains `NOT PROVEN`.
- **No public binding.** The bind law stands: loopback only, one connection
  at a time (relay law, unchanged).

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-relay-clone.ts` fails red
first, then proves: a clone from an empty local log returns the relay's
full canonical log; the adopted log reopens to the same folded state as the
source device; an unknown project refuses by name with zero local bytes;
the clone path leaves the local store only via the reopen seam. The live
leg spawns valoricd and clones over real HTTP.

## Open questions

None. The law ruled; the seam is specified.

## What closes it

1. `ts/relay.ts` gains `cloneProject` (and the server answers an empty
   push with the stored log — a server-side test pins it).
2. The node leg + live HTTP leg + browser E2E (device B clones and sees
   the document) are recorded as evidence.
3. `verify.sh` runs the clone leg; the `NOT PROVEN` line for the clone
   flow flips to a proved line.
