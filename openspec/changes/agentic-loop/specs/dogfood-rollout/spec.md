# Spec: dogfood-rollout — the interaction loop (batch 2, lane 3)

The falsifiable claim (proposal §3): **a rollout pass is a measured act,
not a description — a candidate is emitted from a brief, folded, run
through the full gate set, measured (events, ops, emitted bytes, fold ms,
responsive solves at 320/768/1440), and the measurement is journaled as
the observation that feeds the next proposal.** The factory's own
surfaces are the first dogfood; the loop runs its own output through its
own environment and reads the consequence.

## ADDED Requirements

### Requirement: a rollout is emit → fold → gates → measure → observe

A rollout module SHALL take a brief and the template registry, emit a
candidate, fold it, run the full gate set, measure it with the read
lanes' numbers (event counts, op counts, emitted bytes, fold ms, and the
responsive solves the frame gate prints), and journal one observation
record per rollout. An observation SHALL only be journaled when the gate
run completed — an ungated observation refuses by name.

#### Scenario: a green rollout journals its observation

- GIVEN a brief and a registry template
- WHEN the rollout runs and its gates pass
- THEN one observation record is journaled carrying the measurement
  numbers — never a prose description of intent

#### Scenario: an ungated observation refuses

- GIVEN a rollout whose gate run did not complete
- WHEN the rollout attempts to journal its observation
- THEN it refuses (`rollout_ungated`)
- AND zero bytes are appended

### Requirement: the measurement is the observation

The observation SHALL carry the actual printed numbers (fold ms, event
and op counts, emitted bytes, solves at 320/768/1440) — a rollout that
cannot print a number refuses rather than estimating. The same rollout on
the same tree SHALL produce the same observation bytes.

#### Scenario: an unmeasured rollout refuses

- GIVEN a rollout that cannot print its fold time or its counts
- WHEN the rollout completes
- THEN it refuses (`rollout_unmeasured`)
- AND zero bytes are appended

#### Scenario: determinism

- GIVEN the same brief and the same settled tree
- WHEN the rollout runs twice
- THEN both observations print identical numbers

### Requirement: the registry gains the loop's own surfaces

The rollout SHALL consume the template registry, and the registry SHALL
gain the loop-governed surfaces (the golem dock and the read docks) so
the loop is used to build the loop — the dogfood is emitted through the
same grammar gate a human's edit faces.

#### Scenario: the dogfood surface is a registry template

- GIVEN the registry with the golem dock and the read docks
- WHEN the rollout emits one of them from a brief
- THEN the candidate folds and passes the same gates as any template

## The refusals

| Construct | Refusal |
|---|---|
| An observation without a completed gate run | `rollout_ungated` |
| A rollout that cannot print its measurement numbers | `rollout_unmeasured` |
| A measurement not derived from the read lanes' gates | `rollout_invented_measurement` |

## The round trip (the gate)

1. One observation record per rollout, carrying printed numbers.
2. No observation without a completed gate run (`rollout_ungated`).
3. No estimated number (`rollout_unmeasured`).
4. The same rollout prints identical numbers twice.

## Precondition

The corpus-journal and lessons-delta lanes are green (observations are
records the delta folds); the templates registry is closed (the registry
is the dogfood source). This lane owns `tasks/rollout.mjs` +
`tasks/test-rollout.mjs`; the registry files belong to the templates
lane and are read-only here.
