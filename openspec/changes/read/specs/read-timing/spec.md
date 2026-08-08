# Spec: read-timing — the gesture/timing read

The falsifiable claim (VISION §5): **the log answers, as a pure query, how
long a gesture took, how many events became one op, and where the session
stalled — every number derived from logged `t`s, never estimated, and the
panel renders only what the derivation proves.** The read is a projection
beside the fold (T5: the fold never reads `t`), so it can never drift from
the document.

## ADDED Requirements

### Requirement: gesture durations and event→op counts are pure derivations

A derivation module SHALL fold a sequence of events into, per op: its event
count (how many events became one op), its wall-clock duration (from the
logged `t`s, first event to last), and its kind. The same inputs SHALL give
the same outputs every run — deterministic, no wall-clock reads at query
time.

#### Scenario: one gesture, honest numbers

- GIVEN a log whose events fold into one drag gesture (mark_open..set..mark_close)
- WHEN the derivation runs
- THEN the op's event count equals the logged event count
- AND its duration is derived from the logged `t`s, never from the query time

#### Scenario: determinism

- GIVEN the same log
- WHEN the derivation runs twice
- THEN both runs print identical numbers

### Requirement: session stalls are named, threshold-printed

A stall SHALL be defined as an inter-event `t` gap above a stated multiple
of the median gap, and every stall printed with the actual number — the
threshold and the multiple are module constants, printed, never hidden.
A run with no such gap SHALL print "no stalls" — a green empty is a
measured empty, never an absence of measurement.

#### Scenario: the threshold is a number

- GIVEN a log with one 5×-median gap
- WHEN the derivation runs
- THEN the stall is reported with its actual gap and the threshold
- AND a log with no gaps reports "no stalls"
### Requirement: refusals by name

The read SHALL refuse by name a log the analysis seam cannot analyze
(unordered sequence without the seam's guard) — the
`analysis_unordered_log` seam is the one analyzer, and the read never
re-derives it.

#### Scenario: unanalyzable log refuses

- GIVEN an event log the analysis seam refuses
- WHEN the read runs
- THEN it refuses (`read_timing_unanalyzable`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| An event log the analysis seam refuses | `read_timing_unanalyzable` |
| A metric not derived from logged `t`s | `read_invented_metric` |
| A second history stored in the shell | `read_second_history` |

## The round trip (the gate)

1. The derivation prints per-op event counts and durations from the log.
2. The same log prints identical numbers twice (determinism).
3. Stalls print with numbers, or "no stalls" prints.
4. Each refusal is enforced by name and byte-neutral.

## Precondition

The ledger (timing read) and the analysis seam are green. This lane owns
`ts/workspace/read-timing.ts` + `ts/workspace/test-read-timing.ts` — never
`shell.ts`.
