# Spec: relay-clone round trip

The falsifiable claim: **a device with an empty log can walk up to the
relay, name a project, and adopt the project's full canonical log through
the same reopen path a sync uses — the bytes returned are the relay's
stored log, no fabrication, no attribution, one parser.** The clone is the
boundary case of push-is-pull: an empty push is a full pull.

## ADDED Requirements

### Requirement: the empty push is a full pull

An empty push SHALL be a full pull: GIVEN a relay holding project `p`'s
canonical log, WHEN a client POSTs the empty canonical log to `/v0/sync/p`
(or a GET of the same path), THEN the relay answers 200 with `p`'s stored
canonical log bytes — the same bytes a sync's merged response carries,
produced by the same `handle` path, no fabrication.

#### Scenario: unknown project

- GIVEN a relay that does not hold project `p`
- WHEN a client clones `p`
- THEN the relay answers 404 with `clone_unknown_project`
- AND the store is byte-neutral
- AND the empty-log POST is a valid input to the merge law: merge(empty, held) == held (the identity element, pinned by a test)

### Requirement: clone adopts through the reopen seam

A clone SHALL adopt through the reopen seam: GIVEN `cloneProject(call,
project)`, WHEN a device with an empty local log calls it, THEN it returns
the relay's canonical log and the device adopts it through the same reopen
path a sync adoption uses — one parser, one fold.

#### Scenario: clone round trip

- GIVEN device A has a document (N events) and its store holds the canonical log
- WHEN device B (empty local log) clones project `p` from the relay
- THEN device B reopens the cloned log
- AND `fold(cloned)` equals `fold(A's log)` — byte-identical events, same folded state
- AND a connection failure is `relay_unreachable`, a non-200 answer is `relay_refused` with the server's named reason, and a non-canonical body is `relay_malformed` (the seam law, unchanged)

### Requirement: the clone never touches the local log itself

A clone SHALL leave the local store only via the reopen seam: GIVEN a clone
call, WHEN it returns bytes, THEN the clone path leaves the local store
only via the reopen seam — adoption is the caller's, exactly as
`syncProject` behaves.

#### Scenario: refused clone is byte-neutral

- GIVEN an unknown project id
- WHEN the clone call answers 404 `clone_unknown_project`
- THEN zero local bytes are appended
- AND the refusal names the rule

### Requirement: the cloned device converges with the source

Two devices that both hold the same project via a clone SHALL converge:
GIVEN two devices that both hold the same project via a clone, WHEN each
edits and syncs, THEN both converge (the relay's existing two-device law,
now reached via a clone instead of an out-of-band project id).

#### Scenario: post-clone convergence

- GIVEN device B cloned project `p` from the relay
- WHEN device B edits and syncs, and device A edits and syncs
- THEN both devices fold to the same state

## Refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| Clone of a project the relay does not hold | `clone_unknown_project` (404, byte-neutral) |
| Relay unreachable | `relay_unreachable` (seam law) |
| Non-200 answer | `relay_refused: <server reason>` (seam law) |
| Non-canonical body | `relay_malformed` (relay law, unchanged) |

A refused clone appends zero bytes and names the refusal.
