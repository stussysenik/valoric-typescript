# golem Specification

## Purpose

A model that proposes ops and a grammar that refuses them by name, through the identical
path a human edit takes.

## ADDED Requirements

### Requirement: A proposal is an ordinary op

A model proposal SHALL be an `Op` tagged `w: "golem"`, validated by the same grammar and
committed through the same path a human op uses. No staging structure, no second commit
path, and no proposal-specific event `Kind` SHALL exist.

#### Scenario: An accepted proposal is one undo
- **GIVEN** an empty document
- **WHEN** a proposal is accepted
- **THEN** one op exists, one ⌘Z reverses it, and the document is byte-identical to
  genesis

#### Scenario: The core does not know a model exists
- **GIVEN** every file under `core/`
- **THEN** none references a model, a provider, a prompt, or an API endpoint

### Requirement: Refusal is byte-neutral

A refused proposal SHALL leave the document byte-identical. No partial application SHALL
occur and no compensating cleanup SHALL be required.

#### Scenario: A refused proposal changes nothing
- **GIVEN** a document with N events, serialized to a known byte string
- **WHEN** a proposal is generated and refused by the grammar
- **THEN** the document still has N events and serializes to the identical byte string

#### Scenario: A partly-valid proposal is refused whole
- **GIVEN** a proposal of four ops where the third violates the grammar
- **WHEN** it is validated
- **THEN** none of the four is applied and the refusal names the third

### Requirement: A refusal names the rule and the path

Every refusal SHALL identify the violated rule and the offending path, SHALL be readable
from the log alone, and SHALL be shown on screen.

#### Scenario: The refusal is reconstructable from the log
- **GIVEN** a session in which three proposals were refused
- **WHEN** the log is read with no other record available
- **THEN** each refusal, its rule, its path, and its wall-clock position are recoverable

### Requirement: The rejection rate is measured and printed

The gate SHALL run a fixed, frozen prompt set and print the measured rejection rate. The
rate SHALL NOT be improved by loosening the grammar without a dated decision entry.

#### Scenario: The rate is printed beside the green
- **GIVEN** the frozen prompt set
- **WHEN** `verify.sh` runs
- **THEN** it prints the rejection rate as a number, whatever that number is

#### Scenario: Loosening the grammar requires a decision
- **GIVEN** a change that relaxes any grammar rule
- **THEN** a dated `DOCS/DECISIONS.md` entry exists naming the rule, the reason, and the
  rate before and after

### Requirement: One sentence, one verdict

A proposal SHALL be accepted or refused whole. No streaming partial application SHALL
occur, and no multi-turn agentic loop SHALL be introduced.

#### Scenario: No intermediate state is observable
- **GIVEN** a proposal in flight
- **WHEN** the document is folded at any moment before the verdict
- **THEN** the folded state is the pre-proposal state exactly
