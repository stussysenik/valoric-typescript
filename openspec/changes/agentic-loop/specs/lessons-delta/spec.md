# Spec: lessons-delta — the policy update (batch 1, lane 2)

The falsifiable claim (proposal §2): **the loop's policy updates are diffs,
never prose — one headless script folds the corpus since the last delta
into ranked refusal classes, acceptance trends, and reveal-to-mechanism
routing, and every lesson names the requirement it changes and the gate
that proves it.** A lesson that cites no diff is refused; a session that
lands a lesson as prose is a defect the delta counts.

## ADDED Requirements

### Requirement: the delta folds the corpus mechanically

`tasks/lessons.mjs` SHALL fold every corpus record newer than the last
delta into: refusal classes ranked by frequency (raw counts, never
percentages without them), acceptance trend per archetype and per model,
and each reveal routed to its named mechanism. The fold SHALL be
deterministic — the same corpus produces the same delta bytes, and a
delta never reads a wall-clock during the fold.

#### Scenario: refusal classes rank with raw counts

- GIVEN a corpus whose records carry refused generations
- WHEN the delta runs
- THEN the refusal classes print ranked, each with its raw count
- AND the same corpus prints the same ranking twice

#### Scenario: missing verdicts are named, not hidden

- GIVEN records whose `userVerdict` is still `pending`
- WHEN the delta runs
- THEN the pending verdicts are named and counted — a green delta names
  its unmeasured rows

### Requirement: every lesson cites the diff that lands it

Each lesson in the delta SHALL name the requirement or gate it changes
(e.g. a spec requirement, a gate line, a refusal rule, a prompt) and the
mechanism from the corpus record. A lesson with no citation SHALL be
refused by name; the delta SHALL print the count of lessons that landed
without a red-first diff as a defect count, not silently.

#### Scenario: an uncited lesson refuses

- GIVEN a delta fold containing a lesson that names no requirement and no
  gate
- WHEN the delta runs
- THEN it refuses (`loop_unevidenced`)
- AND zero bytes are appended

#### Scenario: a cited lesson journals its route

- GIVEN a reveal record whose mechanism is `refusal-rule`
- WHEN the delta folds it
- THEN the lesson names the refusal rule it changes and the gate that
  proves the change

## The refusals

| Construct | Refusal |
|---|---|
| A lesson citing no requirement and no gate | `loop_unevidenced` |
| A corpus record the fold cannot parse | `loop_unreadable` |
| A metric not derived from corpus records | `loop_invented_metric` |

## The round trip (the gate)

1. The delta prints refusal classes ranked, with raw counts.
2. Pending verdicts are named and counted, never implied green.
3. Every lesson names its mechanism, its requirement, and its gate.
4. The same corpus prints the same delta twice (determinism).

## Precondition

The corpus-journal lane is green — the fold reads records this lane's
predecessor writes. This lane owns `tasks/lessons.mjs` +
`tasks/test-lessons.mjs`; it never writes a corpus record and never
touches `tasks/state.json` (the durable register's file).
