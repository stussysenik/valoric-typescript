# Spec: corpus-journal — reward journaling (batch 1, lane 1)

The falsifiable claim (proposal §1): **the corpus becomes a replay buffer
with a reward field, not a diary — every generation and every conversation
reveal writes one deterministic record, mechanically, and a reveal that
names no mechanism is refused.** Nothing reads an outcome before acting
today (GENERATIVE-LOOP.md:143); this lane makes the record exist.

## ADDED Requirements

### Requirement: every generation writes one record

A journal module SHALL append one JSON record per generated artifact:
`kind: "generation"` with `gateResult`, named `refusals: {rule, path}[]`,
`userVerdict` (`accepted | refused | pending`), the counts
(events / components / emitted bytes), the model and archetype names, and
the measurement numbers the read lanes print (fold ms, ops, event counts).
The record SHALL be byte-deterministic — the same inputs produce the same
bytes, and appending is idempotent for an identical record.

#### Scenario: a generation journals

- GIVEN a generated artifact that passed its gates
- WHEN the journal records it
- THEN one record with `kind: "generation"` and a `gateResult` is appended
- AND the record carries `userVerdict: "pending"` until the user judges it
- AND the same inputs produce identical record bytes twice

#### Scenario: a refused generation journals its refusals

- GIVEN a generated artifact the gates refused
- WHEN the journal records it
- THEN the record names each refusal by `{rule, path}` — never a bare count

### Requirement: every reveal writes one record and names a mechanism

A reveal (a conversation claim the session folds into SESSION.md, a swarm report, or a DECISIONS entry) SHALL journal one record with
`kind: "reveal"`, the claim, and the mechanism it changes — one of
`prompt`, `gate`, `spec-requirement`, `refusal-rule`, or `brief`; a
reveal that names no mechanism SHALL be refused by name before any bytes
are appended, and a reveal that names a mechanism but lands as prose only
is a defect the delta counts.

#### Scenario: a reveal without a mechanism refuses

- GIVEN a reveal that names no mechanism
- WHEN the journal records it
- THEN it refuses (`loop_unmechanized`)
- AND zero bytes are appended

#### Scenario: a reveal with a mechanism journals

- GIVEN a reveal naming `gate` as its mechanism
- WHEN the journal records it
- THEN one record with `kind: "reveal"` and `mechanism: "gate"` is appended

### Requirement: records are readable and countable

The journal SHALL parse every record back to the same fields the writer
stored — a record that cannot round-trip is refused. A fold of the corpus
SHALL count records per kind, per mechanism, and per verdict.

#### Scenario: the round trip holds

- GIVEN a corpus of journaled records
- WHEN each record is parsed and re-serialized
- THEN the bytes are identical
- AND the counts per kind and per `userVerdict` agree with the records

## The refusals

| Construct | Refusal |
|---|---|
| A reveal naming no mechanism | `loop_unmechanized` |
| A record of unknown kind (not `generation`/`reveal`) | `loop_unknown_kind` |
| A record that does not round-trip byte-for-byte | `loop_unreadable` |

## The round trip (the gate)

1. One record per generation, one per reveal — each mechanical.
2. Every reveal names its mechanism or refuses (`loop_unmechanized`).
3. The same inputs write identical bytes twice (determinism).
4. Every record parses back to identical bytes; counts agree.

## Precondition

The read series (closed 2026-08-08) prints the measurement numbers this
lane journals. This lane owns `tasks/corpus/journal.mjs` +
`tasks/corpus/test-journal.mjs` — the corpus directory is this lane's
alone; nothing else writes a record.
