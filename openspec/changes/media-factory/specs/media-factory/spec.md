# Media Factory Specification

## ADDED Requirements

### Requirement: generated projects cross the round trip

The first workflow SHALL accept a chat brief and represent the generated
project/app structure, visual projection, edits, review state, and delivery
metadata as projections or typed operations over one append-only project log.

#### Scenario: chat to live document without export

- GIVEN a person enters a generation brief
- WHEN the generation session is accepted
- THEN the same document fold drives the live visual projection
- AND a person can inspect and edit that projection
- AND no intermediate export is required
- AND undo and replay restore the same prior state

### Requirement: sessions are named proposals

An individual agent session SHALL have a named stage, a source document head,
and a typed proposal result. Sessions MAY run independently, but they SHALL
converge through the same validation and append seam.

#### Scenario: refused session

- GIVEN a session proposes an operation outside the current document contract
- WHEN the proposal is evaluated
- THEN zero document bytes are appended
- AND the refusal names its path and rule
- AND the refusal remains visible in provenance

### Requirement: launch proves one complete generation round trip

The launch gate SHALL prove a minimal chat -> generate -> inspect/edit -> review
-> publish -> reopen path before adjacent media projections are treated as built.

#### Scenario: deterministic delivery

- GIVEN the same brief, document head, runtime, and target
- WHEN the workflow publishes twice
- THEN the artifact bytes and manifest are identical
- AND reopening the artifact folds to the published state

### Requirement: surface breadth is staged

The workbench SHALL expose future media stages as named projections, and an
unimplemented stage SHALL be marked `NOT PROVEN` or `NOT BUILT`, never simulated
as a completed integration.

#### Scenario: destination without false completion

- GIVEN ingest, editorial, graphics, audio, review, playout, archive, rights,
  and quality control are listed in the workbench
- WHEN a stage has no gated implementation
- THEN the surface names the stage and its status honestly
- AND the canonical document remains the only source of truth
