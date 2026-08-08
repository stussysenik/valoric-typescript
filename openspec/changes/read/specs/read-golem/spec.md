# Spec: read-golem — the model proposal read

The falsifiable claim (VISION §5, PRODUCT-FULL §6): **the log answers, as a
pure query, what the model proposed and what got rejected — every accept and
refusal derived from the journaled history (ops tagged `w: "golem"`, refusals
byte-neutral), with the rejection rate printed as a real number, and the
panel renders only what the derivation proves.** The read is provider-
agnostic: it derives from the log, never from the live model.

## ADDED Requirements

### Requirement: proposal outcomes are pure derivations

A derivation module SHALL fold a log into, per proposal: the prompt (or the
proposal's journaled identity), the outcome (accepted / refused / pending),
and the refusal rule when refused (from the log's refusal record). The same
log SHALL give the same outcomes every run.

#### Scenario: accepted and refused proposals, honest counts

- GIVEN a log with 5 golem proposals: 3 accepted, 2 refused by name
- WHEN the derivation runs
- THEN it prints 3 accepts, 2 refusals, and the named refusal rules
- AND the rejection rate prints as 2/5, never as a percentage without the
  raw count beside it

#### Scenario: determinism

- GIVEN the same log
- WHEN the derivation runs twice
- THEN both runs print identical counts and rates

### Requirement: the rejection rate is a real number with its raw counts

The printed rate SHALL carry its numerator and denominator
(accepted / refused / total) beside any derived percentage — a rate without
its raw counts is an invented metric (`read_invented_metric`).

#### Scenario: the rate is a fraction

- GIVEN a log with 3 accepted and 2 refused proposals
- WHEN the panel prints
- THEN it prints "3 accepted / 2 refused / 5 total" with the rate
- AND zero fabrication is possible

### Requirement: refusals by name

A log the analysis seam refuses SHALL refuse by name
(`read_golem_unanalyzable`); a proposal count that disagrees with the
journaled op count SHALL refuse by name (`read_golem_count_mismatch`) —
the read and the log cannot drift.

#### Scenario: count mismatch refuses

- GIVEN a derivation that counts 6 proposals where the log holds 5 golem ops
- WHEN the read runs
- THEN it refuses (`read_golem_count_mismatch`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| An event log the analysis seam refuses | `read_golem_unanalyzable` |
| A proposal count disagreeing with the journaled op count | `read_golem_count_mismatch` |
| A metric not derived from the log | `read_invented_metric` |
| A second history stored in the shell | `read_second_history` |

## The round trip (the gate)

1. The derivation prints accepts, refusals, refusal rules, and the rate with
   raw counts.
2. The same log prints identical numbers twice (determinism).
3. The count agrees with the journaled golem ops.
4. Each refusal is enforced by name and byte-neutral.

## Precondition

The golem seam and the analysis seam are green. This lane owns
`ts/workspace/read-golem.ts` + `ts/workspace/test-read-golem.ts` — never
`shell.ts`.
