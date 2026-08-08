# Templates Specification

## Authority

This change SHALL govern the template registry and its depth gate. `CLAUDE.md`
remains repository law; `openspec/SPEC-CONTRACT.md` governs change shape. A
template SHALL be a document (canonical log events) born from a closed rung, never
a second document model. A conflict between this spec and a vision document is a
stop condition: record it here, resolve it, then build.

## Objective

Give the launch its first instance of the depth guarantee: a registry of gated
templates where every creation can start from pre-solved knowledge instead of a
blank log. Each template proves, headless and deterministically, that it folds
grammar-valid, derives from a named rung, emits at or above a component floor,
covers the full ladder, and re-emits byte-identically.

## Canonical state

The template IS the document: a sequence of canonical log events produced by a
typed builder (`LogEngine` gestures, integer fields only). The folded state is
derived, never stored. The lineage node (`meta/template/<id>`, field `rung`) is
ordinary document data — the derivation chain rides in the log like every other
fact (CLAUDE.md §12).

## ADDED Requirements

### Requirement: a template is a registered gated document

A template SHALL be a typed record in the closed registry: `id`, `rung` (the
closed rung it derives from), `root` (the emit root), `build()` returning canonical
log events, and `describe()` returning the ladder-coverage record. A build from an
id outside the registry SHALL refuse by name before any emit.

#### Scenario: unregistered build

- GIVEN a template id not present in the registry
- WHEN the registry is asked to gate that id
- THEN the request is refused with `template_not_registered`
- AND no fold, emit, or file write occurs

### Requirement: every template is versioned, derived, and fold-valid

The log of every template SHALL carry a `meta/version` node (rung-10 law) and a
`meta/template/<id>` lineage node naming its source rung, and SHALL fold to a
state that passes `validateState` with zero unnamed refusals.

#### Scenario: version-less template is refused

- GIVEN a candidate document without a `meta/version` node
- WHEN the depth gate runs
- THEN the gate refuses with `template_missing_version`
- AND no component emit occurs

#### Scenario: underived template is refused

- GIVEN a candidate document without a `meta/template/<id>` node
- WHEN the depth gate runs
- THEN the gate refuses with `template_not_derived`
- AND the lineage gap is named before any emit

#### Scenario: grammar-invalid template is refused

- GIVEN a candidate document whose fold fails `validateState`
- WHEN the depth gate runs
- THEN the gate refuses with `template_folds_invalid`, naming the path
- AND zero bytes are emitted

### Requirement: the depth floor

Every template SHALL emit at least `MIN_COMPONENTS` components through
`emitReactFiles` from its root, and the emitted artifact SHALL be
byte-deterministic: the same log emits the same bytes every time.

#### Scenario: shallow template is refused

- GIVEN a template whose emitted component count is below `MIN_COMPONENTS`
- WHEN the depth gate runs
- THEN the gate refuses with `template_below_depth`, printing the count
- AND the count is recorded beside the refusal

#### Scenario: deterministic re-emit

- GIVEN a gated template
- WHEN its log is folded and emitted twice
- THEN both emissions are byte-identical
- AND the gate records the emitted byte count and component count

### Requirement: ladder coverage is recorded and the registry union is complete

Each template SHALL report which of the five ladder layers its document exercises
(structure, content, design system, style, motion), measured from the folded
state. The registry gate SHALL require the union of the shipped templates to cover
all five layers, and SHALL print each template's coverage in its report.

#### Scenario: the ladder union

- GIVEN the shipped template set
- WHEN the registry gate runs
- THEN the union of the templates' ladder coverage includes structure, content,
  design system, style, and motion
- AND a template whose coverage misses a layer still gates green, with the
  coverage printed — a set-level guarantee, not a per-template demand

### Requirement: the gate prints what it did not prove

The depth gate SHALL print, beside every green line, the `NOT PROVEN` list:
visual quality (the user's verdict), text content, generation beyond the
template's own emitted tree, and the thousand-LOC depth class.

#### Scenario: honest green

- GIVEN a green depth gate
- WHEN the report is printed
- THEN the report names `NOT PROVEN` lines alongside the PASS lines
- AND no gate implies a visual verdict it never measured

## Out of scope

Text nodes in the IR (refused today by `ts/adapters/markup/read.ts` — a grammar
decision with its own change). Generation from templates (model-contract's
wedge). Serving or visual review of any template's surface (Face Law — the
user's). A fourth template before this change's gates are green.
