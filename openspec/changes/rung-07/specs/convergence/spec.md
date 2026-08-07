# Spec: rung-07 two-device convergence round trip

The falsifiable claim: **two devices of one person edit one document
offline; each syncs through the relay; both fold the same bytes, the same
state, and the same history — and the losing write of a same-field conflict
is still in the log and in history, named by the LWW law.** Sync is a
manual act (T20); the relay is a relay, never the source of truth
(CLAUDE.md §3); the merged log is adopted only through the reopen path
(relay law, unchanged).

## ADDED Requirements

### Requirement: the demo document is one shared document

A shared document SHALL have two nodes — a value node (wire verb) and a
position node (point verb) — and each device page SHALL boot its own local
log store seeded from the same base document, with the folded state passing
the grammar gate on both devices.

#### Scenario: both devices boot the same document

- GIVEN a shared document with a value node and a position node
- WHEN each device page boots its own local log store seeded from the base document
- THEN the folded state passes the grammar gate on both devices

### Requirement: edits journal through the closed seams

Each device SHALL edit through the closed seams: a wire edit journals a
`w:"human"` write on the value node; a point edit journals one on the
position node. The event stream SHALL be the same stream a single-device
rung journals — nothing about a second device SHALL change the event
spelling — and the demo SHALL hold no server-side state a device needs:
boot, edit, and reload SHALL never wait on the network.

#### Scenario: offline is the default path

- GIVEN the demo holds no server-side state a device needs
- WHEN a device boots, edits, and reloads
- THEN no step waits on the network
- AND the event spelling is identical to a single-device rung's

### Requirement: sync is a manual act through the relay seam

Sync SHALL be a manual act (T20): no background sync and no network wait in
the boot path; a sync is a toolbar action like save. WHEN a device presses
Sync, it SHALL push its canonical log, receive the relay's merged log, and
adopt it only through the reopen path — the merged bytes SHALL pass the
grammar gate before any byte of the local log changes.

#### Scenario: a clean manual sync adopts through reopen

- GIVEN a device with a local log and the relay seam (`syncProject` through a `Call`)
- WHEN the person presses Sync
- THEN the device pushes its canonical log and receives the relay's merged log
- AND the merged bytes pass the grammar gate before any local byte changes
- AND adoption happens only through the reopen path

#### Scenario: the relay never wins a conflict

- GIVEN two devices have recorded conflicting same-field events
- WHEN the relay serves the merged log
- THEN it orders the events already recorded by LWW on `(t, w, kind, payload)` (T12)
- AND it invents no timestamp, no event, and no writer

### Requirement: sync failures refuse by name, byte-neutral

A sync that fails SHALL refuse by name and SHALL change zero local bytes.
A server that is unreachable SHALL refuse `relay_unreachable` and the
device SHALL keep editing and reload byte-identically; a body that is not
byte-stable under parse→re-serialize SHALL refuse `relay_malformed` (400),
byte-neutral on both sides; an unknown project SHALL refuse
`clone_unknown_project` (404).

#### Scenario: server unreachable

- GIVEN a device presses Sync while the server is unreachable
- THEN the sync refuses `relay_unreachable` by name
- AND zero local bytes change
- AND the device keeps editing and reloads byte-identically

#### Scenario: malformed wire body

- GIVEN a body that is not byte-stable under parse→re-serialize
- WHEN a sync is attempted
- THEN the sync refuses `relay_malformed` (400)
- AND zero bytes change on both sides

#### Scenario: unknown project

- GIVEN a sync for a project the relay does not know
- THEN the sync refuses `clone_unknown_project` (404)
- AND zero bytes change on either side

### Requirement: the round trip converges

The round trip SHALL close on clean merges, same-field conflicts, the
convergence property, refusal hygiene, and browser evidence. A clean merge
SHALL leave both devices reopening to byte-identical logs, identical folded
state, and history carrying both writers' events, with a second sync
changing no byte (merge idempotence, T12). A same-field conflict SHALL
resolve deterministically by LWW on `t`, then `w`, then canonical payload
bytes; the losing write SHALL stay in the log and in history so undo on
either device can reach it; the UI SHALL name the resolution
(`describeMerge` counts and writer classes) and SHALL never prompt (T12,
T20).

#### Scenario: clean merge

- GIVEN A wires the value and B points the position, both offline
- WHEN both sync
- THEN both devices reopen to byte-identical logs, identical folded state, and history carrying both writers' events
- AND a second sync changes no byte

#### Scenario: same-field conflict

- GIVEN A and B both wire the value
- WHEN both sync
- THEN the merged log is identical on both devices
- AND the winner is deterministic on `t`, then `w`, then canonical payload bytes
- AND the losing write stays in the log and in history — undo on either device can reach it
- AND the UI names the resolution, it never prompts

#### Scenario: the convergence property holds on the demo streams

- GIVEN the demo's merged streams
- WHEN the events are shuffled and replayed
- THEN `replay(shuffle(events)) == replay(ordered)` — asserted as a property test on this rung's data

#### Scenario: refusal hygiene after any refusal

- GIVEN a sync refused `relay_unreachable` or `relay_malformed`
- THEN zero bytes change and the construct is named
- AND a reload after the refusal replays byte-identically (T23 boot law)

#### Scenario: two-device browser E2E (session evidence)

- GIVEN two isolated device panels in one served app
- WHEN both edit and manually sync against a live `valoricd`
- THEN both panels converge
- AND a conflict resolves by LWW with the losing write visible in both histories
- AND the visual verdict stays the user's (law §9)

### Requirement: refusals are named, never guessed

Every refused act SHALL append zero bytes and SHALL name the construct. The
refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| Server unreachable | `relay_unreachable` (seam law; zero local bytes) |
| Server refusal | `relay_refused` carrying the server's named reason (seam law) |
| Malformed wire log | `relay_malformed` (400, byte-neutral — relay law) |
| Unknown project | `clone_unknown_project` (404, byte-neutral — relay-clone law) |
| A sync adopting bytes the grammar refuses | `replay refused <rule>: <path>` (T23 boot law; log byte-neutral) |
| A conflict | none — merge is automatic (T12); the UI reports, it never asks |
| Device identity in the log | none by format — there is no device id (T20); `w` stays `human \| golem \| import` |
| Auto-sync | none by construction — sync is a manual act (T20) |

#### Scenario: a refused act is named and byte-neutral

- GIVEN a refused sync act
- THEN the refusal names the construct
- AND zero bytes are appended
