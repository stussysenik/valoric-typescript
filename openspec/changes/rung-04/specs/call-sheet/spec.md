# Spec: Production Call Sheet Patient

## Authority

The rung-04 patient is named and agreed (openspec/changes/rung-04/proposal.md,
2026-08-08): the generative pipeline serves as the first pass to create the
Production Call Sheet, proving both import and generative capabilities on the
user's schedule (Aug 11 target). This capability spec is grounded in the
implemented bytes: the call-sheet template (templates/call-sheet/document.ts),
the registry resolution (templates/registry.ts `byId('call-sheet')`), and the
golem prompt canonicalization (ts/golem/index.ts `canonicalPrompt`).

## Objective

A producer or script supervisor prompts the workbench with a production call
sheet request; the document lands fully typed — a sheet root carrying
Header/Schedule/Cast/Departments/Footer sections with escaped `content:` text
nodes — through the same grammar gate as a human's edit, with history and
sync built in. The UI (React/Flutter) is a projection of the folded log.

## Canonical state

The template builds canonical Log Events (i64 fields and `content:` text
paths) on a fixed clock; identical generation calls produce byte-identical
logs. The grammar refuses invalid nodes; out-of-bounds text (>256 encoded
bytes) is refused by name. The user reviews the output visually.

## ADDED Requirements

### Requirement: the call-sheet template SHALL build a typed sheet document

The template SHALL fold to a grammar-valid state whose root is `sheet` (tag
4) with Header, Schedule, Cast, Departments, and Footer sections, each
carrying escaped `content:` text nodes, plus `meta/template/call-sheet`
lineage naming rung 4 and `meta/version` (0.1.0).

#### Scenario: the template folds and emits

- GIVEN `templates/call-sheet/document.ts`
- WHEN the template builds on the fixed clock (t=2000)
- THEN the fold is grammar-valid
- AND the state carries `sheet`, `sheet/header`, `sheet/schedule`,
  `sheet/cast`, `sheet/deps`, `sheet/footer`, and their `content:` text nodes
- AND `meta/template/call-sheet` carries `rung: 4`
- AND re-emitting the folded state is byte-deterministic

### Requirement: the registry SHALL resolve the call-sheet template by id

`byId('call-sheet')` SHALL resolve to the call-sheet template, and an
unregistered id SHALL refuse at the registry boundary.

#### Scenario: registry resolution

- GIVEN the closed registry
- WHEN `byId('call-sheet')` is called
- THEN it resolves to the call-sheet template
- AND `byId('<unregistered>')` returns null (refusal at the boundary)

### Requirement: golem SHALL route call-sheet intent to the canonical prompt

`canonicalPrompt` SHALL map a prompt carrying call-sheet intent (call
sheet/callsheet) AND a production signal (production/film/shoot) to the
canonical call-sheet prompt; any other prompt SHALL pass through unmodified,
never leaking sheet state.

#### Scenario: intent routes to the patient

- GIVEN a prompt "a production call sheet for a film with schedule, cast, and departments"
- WHEN `canonicalPrompt` runs
- THEN the op's `fwd` carries the sheet root and `meta/template/call-sheet`
- AND the folded state folds grammar-valid

#### Scenario: unrelated prompts pass through

- GIVEN a prompt with no call-sheet intent and no production signal
- WHEN `canonicalPrompt` runs
- THEN the prompt passes through unrerouted (its own state survives, no sheet leak)
- AND a prompt with no tape entry refuses by name, never a raw crash

## NOT PROVEN

- That real production teams will prefer this over legacy tools.
- Real-time collaborative conflict resolution under heavy edits on the
  generated call sheet (see text FINDING 5 — the DECIDE item).
- The visual verdict on the generated sheet (Face Law — the user judges).
