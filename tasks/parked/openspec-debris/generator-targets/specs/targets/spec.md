# Spec: generator-targets

The falsifiable claim: **target choice gives frontend developers useful implementation
options without creating a second canonical representation.**

## ADDED Requirements

### Requirement: targets are typed registry entries

React/TSX, vanilla TypeScript, Svelte/TypeScript, and Vue/TypeScript SHALL each expose a
registry id, fixture, capability contract, deterministic emitter, and named refusal set.
The chooser SHALL expose only entries whose contracts are present.

#### Scenario: list available targets

- GIVEN a valid project head
- WHEN the target chooser opens
- THEN it lists the four initial JS/TS entries with their capabilities
- AND it does not list an entry missing a fixture or contract

### Requirement: selection is projection metadata

Changing the selected target SHALL not append document semantics or mutate the folded
state. It MAY persist typed projection metadata through the existing project seam. The
same head SHALL be publishable for more than one target.

#### Scenario: switch from React to Svelte

- GIVEN one valid project head
- WHEN the user selects React and then Svelte
- THEN the canonical document fingerprint is unchanged
- AND the emitted package changes only according to the target adapter
- AND reopening restores the last selected target without changing document state

### Requirement: output is deterministic and traceable

Each emitter SHALL produce stable source bytes and a manifest containing target id,
runtime version, source head, file paths, and capability/refusal results. Every emitted
file SHALL be traceable to a canonical path or a declared runtime entry.

#### Scenario: emit twice

- GIVEN identical source head, target, runtime version, and assets
- WHEN the emitter runs twice
- THEN package bytes and manifest bytes are identical
- AND every generated file has a stable path

### Requirement: unsupported constructs are named

When a target cannot represent a document construct, the adapter SHALL return a
path-qualified refusal before publish. It SHALL not silently omit the construct or claim
runtime parity.

#### Scenario: target lacks a capability

- GIVEN a motion or resource construct outside a target fixture's contract
- WHEN the target is emitted
- THEN the result names the target, path, rule, and repair hint
- AND publish is blocked or explicitly marked partial according to the contract
- AND the canonical log remains unchanged

### Requirement: core remains target-blind

The canonical Rust document and algebra code SHALL not branch on output target names. The
target-blind gate SHALL run whenever the registry changes.

#### Scenario: add an adapter

- GIVEN a new target registry entry
- WHEN the target tests run
- THEN the fixture folds through the common validator
- AND the core target-blind scan remains green
- AND the adapter owns all target-specific vocabulary
