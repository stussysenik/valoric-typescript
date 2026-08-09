# NLPCLI Specification

## Authority

This change SHALL govern the harness's talk surface under the vision lock
(user-promoted 2026-08-09): GUI, CLI, and agent consume projections of the same folded
state. CLAUDE.md §1 SHALL bind the no-second-model rule to the document; CLAUDE.md §4
SHALL bind boundary parsing — the NLPCLI parses at the system boundary and produces
verified Intent values or named refusals. `tasks/modes.ts` SHALL remain the source of
the expectation contracts. A conflict between this spec and a vision document is a stop
condition: record it here, resolve it, then build.

## Objective

Give the harness a front door. A user — human or agent — speaks an utterance and
receives either a named intent executed against the existing machinery, or a named
refusal with no side effect. Every intent writes an inspectable, replayable entry to
the process log. The visual face is never self-certified: the CLI delivers assets and
prints what it did not prove.

## Canonical state

The process state is `fold(process-log)`: an append-only sequence of entries
`{seq, mode, intent, inputs, outputs, gateResult | refusal}`. Entries are immutable
values; nothing is rewritten; re-answering an interview appends a fork, and the
original branch remains replayable. An utterance maps to exactly one of: an Intent in
the closed vocabulary (`verify`, `deliver`, `review`, `promote`, `status`, `help`) or a
named refusal (`intents_unknown`, `intents_ambiguous`, `log_readonly`, `mode_unknown`).
The closed vocabulary is the boundary; natural-language extension is a follow-on delta
and stays NOT PROVEN.

## ADDED Requirements

### Requirement: utterances parse to a named intent or a named refusal

The NLPCLI SHALL parse every utterance against the closed intent vocabulary and SHALL
either dispatch a valid Intent or refuse by name — `intents_unknown` for a vocabulary
miss, `intents_ambiguous` with the single clarifying question for an underspecified
utterance. No utterance SHALL produce behavior outside the vocabulary, and a refusal
SHALL change no state beyond its log entry.

#### Scenario: a valid utterance dispatches

"verify rung-03" parses to `Intent(verify, {target: rung-03})`, dispatches the named
gate, and the entry lands in the process log with the gate's exit result.

#### Scenario: an unknown utterance refuses by name

"make it purple" exits non-zero, appends `intents_unknown` to the process log, and
changes no other state.

#### Scenario: an ambiguous utterance asks one question

"verify" with no target exits non-zero, appends `intents_ambiguous` with the single
clarifying question, and changes no other state.

### Requirement: every intent writes an inspectable, replayable process-log entry

Each dispatched intent SHALL append one immutable entry `{seq, mode, intent, inputs,
outputs, gateResult | refusal}` to the process log; `fold(log)` SHALL be deterministic;
and a re-run SHALL append a new entry, never rewriting a prior one — a rewrite attempt
SHALL refuse with `log_readonly`.

#### Scenario: the log folds deterministically

Two runs of "status" on the same tree append two entries; folding the same entries in
the same order produces identical state.

#### Scenario: the interview forks, never rewrites

Re-answering a prior interview appends a new branch entry; the original branch remains
replayable; both branches are journaled (CLAUDE.md §12) so the corpus reward sees both
(CLAUDE.md §15).

### Requirement: the mode contract opens the session

Every session SHALL open by rendering its mode profile (purpose, loss, writes, stop —
sourced from `tasks/modes.ts`) into the log's opening entry, and a loss discovered
during the session SHALL be appended to that entry before the report. An undeclared
mode SHALL refuse with `mode_unknown`.

#### Scenario: the contract is visible and recorded

Opening the CLI in build mode renders the build profile and the opening entry carries
it; a discovered loss appears in the entry before the session closes.

### Requirement: the visual face is the user's act

The NLPCLI SHALL deliver stage assets and gate reports and SHALL never assert a visual
verdict; where a stage's acceptance is visual, the delivery SHALL print NOT PROVEN and
name the review as the user's act (Face Law §9).

#### Scenario: a delivery lands without self-certifying

"deliver stage-3" emits the stage assets and the gate report, prints NOT PROVEN for the
visual verdict, and exits 0 — the face verdict remains the user's.
