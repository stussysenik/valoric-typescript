# Generation Quality Specification

## Authority

This change extends `openspec/changes/model-contract/` for generated application
quality. `CLAUDE.md`, `DESIGN.md`, and the canonical document grammar remain law.

## ADDED Requirements

### Requirement: long briefs are preserved and planned

The boundary SHALL accept and preserve a brief of at least 650 words. It SHALL
not truncate, summarize, or silently discard paragraphs. A brief MAY be longer
than 650 words up to the declared work-order budget. Empty input SHALL refuse as
`brief_empty`; input above the declared maximum SHALL refuse as `brief_too_long`.
The deterministic plan SHALL contain the original text, word count, paragraphs,
and any explicitly supplied headings.

#### Scenario: a complex brief survives the boundary

- GIVEN a brief of 650 or more words containing multiple paragraphs and headings
- WHEN the brief boundary runs
- THEN the original text is byte-preserved
- AND its word count and paragraph order are recorded
- AND the staged provider receives the same plan at every stage

### Requirement: staged generation consumes an application plan

Before mutation, the structure stage SHALL produce or inherit a plan naming the
application regions, their content responsibilities, primary actions, required
states, responsive behavior, and acceptance evidence. Content, design, behavior,
and publish-preflight SHALL address named plan items; a stage SHALL not claim
completion from component count alone.

#### Scenario: a shallow tree is not a complete application

- GIVEN a valid document with the minimum number of emitted files
- WHEN its plan names regions or states with no corresponding document evidence
- THEN delivery refuses by name with the missing plan path
- AND no publish artifact is returned

### Requirement: runtime evidence is part of the quality packet

The quality packet SHALL record, for every named region, content presence, action
reachability, empty/loading/error behavior where requested, and responsive
evidence at 320, 768, and 1440. Publish and reopen SHALL remain deterministic.
The visual verdict SHALL remain `NOT PROVEN` until a human reviews the served face.

#### Scenario: a visible refusal is a runtime failure

- GIVEN a generated surface that displays an unbound refusal or unreachable
  primary action
- WHEN the runtime quality gate evaluates it
- THEN it refuses `artifact_runtime_failed` with the visible path
- AND it is not delivered as a successful generation

## NOT PROVEN

The contract does not certify visual quality, copy quality, or human usefulness
without a served browser review. It certifies that those claims cannot be hidden
behind grammar validity or emitted file count.
