# Model-Assisted Building Specification

## Authority

This is the sole executable product truth for model-assisted building. Builders and
providers SHALL use this specification, its tasks, and its gates as the contract. The
repository law in `CLAUDE.md` and the execution protocol in
`DOCS/AGENT-REASONING.md` still govern safety and process. Other vision, comparison,
and roadmap documents are explanatory context. A conflict is a stop condition, not an
invitation to guess: record the conflict, resolve it here, then build.

## Objective

Prove one useful loop for a named user: a creator enters a natural-language brief,
receives a runnable artifact derived from a real or selected source document, inspects
the live projection, accepts or refuses bounded changes, publishes, and can reopen the
same result. The model reduces handoff and repetitive implementation work; it does not
become a second source of truth.

## ADDED Requirements

### Requirement: work orders are bounded

Every model run SHALL receive a work order containing `project`, `sourceHead`, `userJob`,
`scope`, `acceptanceGate`, `budget`, `deadlineOrWake`, `approvalBoundary`, `rollback`,
and `nextAction`.

#### Scenario: incomplete work order

- GIVEN one required work-order field is absent
- WHEN a run is requested
- THEN the run is refused before provider invocation
- AND no document bytes, billable provider call, or publish side effect occurs
- AND the refusal names the missing field

### Requirement: sessions are staged proposals

A session SHALL perform one stage only: `structure`, `content`, `design`, `behavior`,
`repair`, or `publish-preflight`. A session SHALL read a named document head and return
an ordered typed proposal packet. The packet SHALL contain operations, touched paths,
assumptions, validation results, estimated cost, and a human-readable summary.

#### Scenario: staged generation

- GIVEN a valid brief and a named source head
- WHEN the structure stage runs
- THEN it proposes only structure operations
- AND the resulting proposal can be validated without a browser
- AND later stages are not silently executed

### Requirement: canonical state is typed operations only

The canonical log SHALL contain only grammar-valid document events. Model commentary,
chain-of-thought, raw provider output, JSX, CSS, executable code, and unparsed prose
SHALL remain outside the log as session evidence or be discarded at the boundary.

#### Scenario: prose provider output

- GIVEN a provider returns prose or untyped code instead of the required packet
- WHEN the boundary parser runs
- THEN the proposal is refused as `model_untyped_output`
- AND zero document bytes are appended
- AND the provider output is not executed

### Requirement: human approval is explicit

No model proposal SHALL append, publish, spend beyond its declared budget, or invoke an
external side effect without an explicit human acceptance for that action. Preview and
validation MAY run automatically when they are deterministic and side-effect free.

#### Scenario: acceptance boundary

- GIVEN a valid proposal with no external side effect
- WHEN the user refuses it
- THEN the document remains byte-identical
- AND the refusal records the proposal id, paths, rule, and reason
- AND the next session may use that refusal as input without treating it as success

### Requirement: repair is cheaper than manual editing

A refused proposal SHALL produce a named refusal with path, rule, and repair hint. A
retry SHALL be bounded by the work-order budget and SHALL not repeat an identical
proposal packet. The system SHALL measure refusal-to-accepted-repair time and compare it
with a fixed manual baseline.

#### Scenario: invalid proposal repair

- GIVEN a proposal is refused for a known grammar or scope reason
- WHEN the model retries
- THEN it receives the refusal and the current document head
- AND it proposes a different bounded packet or stops with `repair_exhausted`
- AND no invalid bytes enter the log

### Requirement: artifact quality is evaluated at the user boundary

An artifact SHALL be evaluated for structure, content, design tokens, responsive
behavior, interaction, motion when requested, data/resource behavior, error behavior,
and deterministic publish. A green core gate alone SHALL NOT mark the artifact useful.

#### Scenario: useful small artifact

- GIVEN a frozen brief for a landing page, demo, portfolio, or small tool
- WHEN the complete loop runs
- THEN the artifact renders at 320px, 768px, and 1440px without primary-content
  clipping
- AND its primary interaction works
- AND publish twice produces identical bytes and manifest
- AND reopen folds to the published state
- AND a human can identify the next edit without reading the IR

### Requirement: real-model evidence is separate from tape evidence

The tape SHALL be used only for deterministic offline tests. A provider evaluation SHALL
record provider, model version, prompt corpus version, input tokens, output tokens,
latency, cost, refusal rate, repair rate, accepted-op rate, artifact pass rate, and
human review outcome. Tape results SHALL never be reported as live-model results.

#### Scenario: provider evaluation

- GIVEN a frozen corpus of at least twenty representative briefs and adversarial briefs
- WHEN a provider run completes
- THEN every case has a typed outcome and cost record
- AND the report distinguishes provider failures, parse refusals, grammar refusals,
  user refusals, and accepted artifacts
- AND the report prints `NOT PROVEN` for any missing human or payment evidence

### Requirement: model choice is empirical

The system SHALL treat DeepSeek V4 Flash and every alternative as replaceable providers
behind one TypeScript surface seam. The selected provider SHALL win only on the frozen
evaluation's weighted outcome, not on benchmark reputation or raw speed.

The default score SHALL be:

`0.30 artifact completion + 0.20 human acceptance + 0.15 repair success + 0.15 refusal precision + 0.10 latency + 0.10 cost efficiency`

No provider may pass if it causes data loss, silent mutation, unsafe execution, or a
repeated refusal loop, regardless of score.

#### Scenario: provider comparison

- GIVEN two providers run the same frozen corpus and budget
- WHEN their reports are compared
- THEN the weighted score uses the declared formula and identical evidence fields
- AND a faster provider does not win when its accepted-artifact or repair result is worse
- AND no provider with a safety failure is eligible for selection

### Requirement: economics and return behavior are gates

The first commercial experiment SHALL name the paying user, value event, meter, price,
provider-cost ceiling, and gross-margin floor. A session is not product progress unless
it advances a user job, improves a reusable artifact, or produces evidence that changes
the provider/product decision.

#### Scenario: return-to-review

- GIVEN a bounded session runs while the user is away
- WHEN the user returns
- THEN one review packet shows before/after, accepted/refused proposals, evidence, cost,
  unresolved questions, and exactly one recommended next action
- AND the user can accept, refuse, or resume from the named document head

## Commands and project structure

- Core validation: `cargo test --workspace` and `cargo clippy --workspace --all-targets --all-features -- -D warnings`
- TypeScript validation: `pnpm check`
- Offline contract tests: `node --experimental-strip-types --test apps/media-factory/test-media-factory.ts`
- Cumulative gate: `./verify.sh`
- Model contract: `apps/model-contract/` for provider seam, corpus, reports, and tests
- Durable direction: this change under `openspec/changes/model-contract/`; decisions
  requiring user promotion belong in `DOCS/DECISIONS.md`

## Boundaries

- Always: parse at the boundary, validate before append, preserve the log, bound cost
  and retries, distinguish tape from live evidence, print `NOT PROVEN` honestly.
- Ask first: changing the first user wedge, adding a provider, changing the grammar,
  enabling autonomous publish, adding a new persistence or billing dependency.
- Never: execute raw model output, silently repair canonical state, hide refusal rates,
  claim visual quality from a unit test, or expand venue breadth to avoid the wedge test.

## Success criteria

The change is proven when:

1. A real natural-language brief, not only numeric IR, completes the staged loop.
2. Every provider output is parsed into a typed proposal or refused by name.
3. Refusal is byte-neutral and bounded repair is measurable.
4. A real provider report covers the frozen corpus with cost and human outcomes.
5. At least one artifact passes the user-boundary quality gate and is reopened
   byte-identically.
6. One named user completes and repeats the value event; payment and margin are either
   measured or remain explicitly `NOT PROVEN`.
