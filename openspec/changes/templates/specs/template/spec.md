# Spec: templates — the depth engine

The falsifiable claim (LAUNCH-01, derivation law §12): **a template is a
gated document — canonical log bytes plus folded state plus a gate — born
from a rung's document; generation is template skeleton + document events;
and the template's gate makes the depth claim mechanical: the document
folds grammar-valid, emits deterministically through a registered emitter,
and loses nothing on emit.** A template that cannot hold the contract is
refused by name, zero bytes — never shipped, never silently approximated.

## ADDED Requirements

### Requirement: a template is a gated, derived document

A template SHALL be a document: canonical log bytes that fold to a
grammar-valid state, deterministically (identical bytes -> identical state,
twice). A template SHALL carry a derivation chain naming its source (the
rung document it derives from — nothing is born from nothing, law §12). A
template document that fails the grammar gate SHALL be refused by name; a
template without a derivation chain SHALL be refused by name. A refused
template SHALL append zero bytes and name the construct.

#### Scenario: the template folds

- GIVEN a template document
- WHEN the document folds
- THEN the folded state passes the grammar gate
- AND folding twice produces the same state

#### Scenario: underived template refused

- GIVEN a document with no derivation chain
- WHEN the template gate evaluates it
- THEN the template is refused by name (`template_not_derived`)
- AND zero bytes are appended

### Requirement: the depth gate is mechanical

A template SHALL emit deterministically (identical state -> identical
bytes, twice) through a registered emitter, at a substantial depth: the
emitted artifact SHALL carry one component file per document node under the
template root (the emitter's per-node contract) and SHALL exceed a named
size gate (total emitted bytes) — depth is a proxy for "not a toy", made
deterministic by the gate. A construct the emitter cannot express SHALL be
refused by name (`template_emit_drift`), never silently dropped; an
unregistered emitter SHALL be refused by the registry law
(`unregistered_source`).

#### Scenario: deterministic, substantial emit

- GIVEN the template document
- WHEN the lane emits twice
- THEN the two emits are byte-identical
- AND the emitted artifact carries one component file per document node
  under the template root
- AND the total emitted size clears the named depth gate

#### Scenario: drift refused

- GIVEN a template carrying a construct the emitter cannot express
- WHEN the lane emits
- THEN the template is refused by name (`template_emit_drift`)
- AND zero bytes are appended

### Requirement: the emit loses nothing

The emitted artifact's node set SHALL equal the document's node set under
the template root — every emitted file names its document path (`data-path`),
and the emitted path set is the document path set, neither missing nor
invented. The document is the only memory: the emit is a projection, never
a second drawing of the template.

#### Scenario: the round trip holds

- GIVEN a template document
- WHEN the lane emits and reads the emitted artifact's paths
- THEN the emitted path set equals the document's node path set
- AND no document node is missing from the emit and no emitted path
  invents a node

## The refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| A template that does not fold grammar-valid | `template_invalid_document` |
| A template with no derivation chain | `template_not_derived` |
| An emit that would lose document data | `template_emit_drift` |
| An unregistered emitter | `unregistered_source` (registry law) |

## The round trip (the gate)

1. The template document folds to grammar-valid state, twice identical.
2. The derivation chain is present and names the source rung.
3. The emit is deterministic (twice, byte-identical) and clears the depth
   gate (one component file per document node under the root; total size
   over the named threshold).
4. The emitted path set equals the document's node path set — nothing lost,
   nothing invented.
5. Each refusal is enforced by name and byte-neutral.
6. A reload replays byte-identically and boots clean (T23).

## Precondition

Opens after the ladder (LAUNCH-01): the first template derives from a
rung's document (hero-01 derives from rung-10's landing shape). Templates
2–10 stay NOT PROVEN until hero-01's gate is green.
