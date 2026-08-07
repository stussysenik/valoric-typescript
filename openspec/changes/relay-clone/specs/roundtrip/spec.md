# Spec: relay-clone round trip

The falsifiable claim: **a device with an empty log can walk up to the
relay, name a project, and adopt the project's full canonical log through
the same reopen path a sync uses — the bytes returned are the relay's
stored log, no fabrication, no attribution, one parser.** The clone is the
boundary case of push-is-pull: an empty push is a full pull.

## 1. The server side

GIVEN a relay holding project `p`'s canonical log, WHEN a client POSTs the
empty canonical log to `/v0/sync/p` (or a GET of the same path), THEN the
relay answers 200 with `p`'s stored canonical log bytes — the same bytes a
sync's merged response carries, produced by the same `handle` path, no
fabrication.

- A project the relay does not hold answers 404 with
  `clone_unknown_project`, and the store is byte-neutral.
- The empty-log POST is a valid input to the merge law: merge(empty, held)
  == held (the identity element — the relay law's boundary case, pinned by
  a test).
- CORS answers the full allowance set (the preflight law, unchanged).

## 2. The client side

GIVEN `cloneProject(call, project)`, WHEN a device with an empty local log
calls it, THEN it returns the relay's canonical log and the device adopts
it through the same reopen path a sync adoption uses (one parser, one
fold).

- A connection failure is `relay_unreachable`; a non-200 answer is
  `relay_refused` with the server's named reason (the seam law, unchanged).
- The clone never touches the local log itself — adoption is the caller's,
  exactly as `syncProject` behaves.

## 3. The round trip (the gate)

1. Device A has a document (N events); its store holds the canonical log.
2. Device B (empty local log) clones project `p` from the relay over the
   wire (live leg: valoricd spawned, real HTTP).
3. Device B reopens the cloned log; `fold(cloned)` equals `fold(A's log)`
   — byte-identical events, same folded state.
4. Device B edits, syncs; device A syncs; both converge (the relay's
   existing two-device law, now reached via a clone instead of an
   out-of-band project id).
5. An unknown project id refuses by name (`clone_unknown_project`), zero
   local bytes.

## 4. Refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| Clone of a project the relay does not hold | `clone_unknown_project` (404, byte-neutral) |
| Relay unreachable | `relay_unreachable` (seam law) |
| Non-200 answer | `relay_refused: <server reason>` (seam law) |
| Non-canonical body | `relay_malformed` (relay law, unchanged) |

A refused clone appends zero bytes and names the refusal.
