# Spec: planning-policy — evidence-driven ordering (batch 2, lane 4)

The falsifiable claim (proposal §4): **`next[]` stops being writer's
taste — the planning module proposes an ordering from the delta, every
entry cites its evidence, the ordering is reproducible (two sessions
given the same corpus propose the same next slice), and the user
confirms before the durable register folds it.** The proposal is the
output; the state.json write stays the register's act.

## ADDED Requirements

### Requirement: the ordering is derived, not tasted

A planning module SHALL fold the lessons delta into a proposed `next[]`
ordering by signal: the refusal class firing most first, the NOT PROVEN
item blocking the vision chain (`ROADMAP.md` release gates) second, the
gate class with the worst trend third, then the remainder. Every entry
SHALL cite the corpus evidence behind it — an entry with no citation
refuses by name.

#### Scenario: the highest-signal refusal class leads

- GIVEN a delta ranking refusal class A above class B
- WHEN the planning module proposes an ordering
- THEN class A's slice appears before class B's
- AND both entries cite their corpus evidence

#### Scenario: an uncited entry refuses

- GIVEN a proposed ordering containing an entry that cites no evidence
- WHEN the planning module runs
- THEN it refuses (`planning_uncited`)
- AND zero bytes are appended

### Requirement: the proposal is reproducible and user-confirmed

The same corpus SHALL produce the same proposed ordering in every run —
a deterministic proposal, recorded, so two sessions cannot disagree about
what the evidence says. The proposal SHALL be printed as `proposed`; the
`state.json` `next[]` write is the durable register's act after the user
confirms, and until then the ordering is a proposal, never a mutation.

#### Scenario: two runs, one ordering

- GIVEN the same corpus
- WHEN the planning module runs twice
- THEN both runs print the identical proposed ordering

#### Scenario: the proposal does not mutate the register

- GIVEN a proposed ordering
- WHEN the proposal is printed
- THEN `tasks/state.json` is unchanged until the user confirms
- AND the proposal prints its status as `proposed`

## The refusals

| Construct | Refusal |
|---|---|
| An ordering entry citing no corpus evidence | `planning_uncited` |
| An ordering not derived from the lessons delta | `planning_untasted` |
| A proposed ordering that mutates the register | `planning_mutation` |

## The round trip (the gate)

1. The ordering is derived from the delta, every entry cited.
2. The same corpus prints the same ordering twice (determinism).
3. The proposal never writes `tasks/state.json`.
4. The proposal prints `proposed` until the user confirms.

## Precondition

The lessons-delta lane is green — the ordering folds its output. This
lane owns `tasks/planning.mjs` + `tasks/test-planning.mjs`;
`tasks/state.json` is the durable register's file, read-only here, and
the fold after user confirmation is the register's act.
