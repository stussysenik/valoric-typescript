# Spec: rung-06 round trip — one document, three emitters

The falsifiable claim: **one document folds once, emits to react + svelte +
vue deterministically, and a leaf node's emit re-imports to the same
document events.** No bridge, sync, or export anywhere in the loop.

## ADDED Requirements

### Requirement: the one document folds grammar-valid

A blank log SHALL fold, when a person points a small multi-surface document
(a root with a few styled leaf boxes, integer geometry) through the point
verb's typed surface, to a state that passes the grammar gate
(`validateState` is null) and carries exactly the pointed nodes. Every
write SHALL be an integer-coordinate event in the v0.1.0 canonical log, and
the log SHALL be append-only: the rung holds no mutation surface beyond
`append` (the `surface.rs` law, unchanged). The document SHALL be emitted
to all three targets from the SAME folded state — no per-target edits, no
per-target documents (`rung06_one_document`).

#### Scenario: the multi-surface document folds grammar-valid

- GIVEN a blank log
- WHEN a person points a small multi-surface document through the point verb's typed surface
- THEN the folded state passes the grammar gate
- AND it carries exactly the pointed nodes
- AND the document emits to all three targets from the same folded state

### Requirement: three emitters, one determinism law

The three emitters SHALL each produce one deterministic file per node path,
sorted, each node carrying `data-path` (document identity survives the
emit), with a stable style literal per node — `emitReactFiles(state,
rootPath)`, `emitSvelteFiles(state, rootPath)`, and `emitVueFiles(state,
rootPath)` via registry dispatch (`ts/adapters/registry.ts`). Identical
state in SHALL produce identical bytes out, proven on repeat for all three
targets (byte determinism, three times). The emitted trees SHALL name no
target id the core spells (`core/` blindness, `test-registry.ts` leg,
unchanged). The registry SHALL be the only route to an emitter: an
unregistered source refuses `unregistered_source`; a registered entry
without an emitter is impossible by construction (the registry contract,
unchanged).

#### Scenario: identical state emits identically three times

- GIVEN a folded state
- WHEN react, svelte, and vue emit run
- THEN each produces one deterministic file per node path, sorted, each node carrying `data-path`
- AND identical state in produces identical bytes out for all three targets

### Requirement: a leaf re-imports to the same document events

One emitted leaf file (a node path with no children) SHALL re-import
through the same target's registered importer (react importer, markup
readers for svelte/vue) to appended document events equal to the original
leaf's document events — same path, same fields, same geometry. Re-import
SHALL mean re-import: the emitted file is parsed into document writes
through the existing registered importer — no second path to the document,
no emit-side special casing. A full-tree round trip SHALL NOT be claimed:
an emitted file that references another component SHALL refuse by name on
re-import (the adapters' honest boundary, unchanged) — the gate prints this
line.

#### Scenario: a leaf re-imports byte-equal

- GIVEN one emitted leaf file — a node path with no children
- WHEN it re-imports through the same target's registered importer
- THEN the appended document events equal the original leaf's document events
- AND a full-tree re-import of a component-referencing file refuses by name

### Requirement: the run is the mounted DOM, not a curl

The emitted files plus a host page per target SHALL build and serve, and a
real browser SHALL mount each app with the document's nodes in the DOM —
probed by `data-path`, not by prose. A curl returning 200 SHALL NOT be the
gate: the gate is the mounted DOM. The gate leg SHALL build and serve
mechanically; the browser probes SHALL be session E2Es, reported as
evidence, not self-certified.

#### Scenario: three targets mount the same nodes

- GIVEN the emitted files plus a host page per target
- WHEN each app builds, serves, and a real browser mounts it
- THEN the DOM contains the document's nodes, probed by `data-path`, for all three targets

### Requirement: refusals are named, never guessed

A refused document SHALL append zero bytes and SHALL name the construct.
The refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| A second document per target | `rung06_one_document` |
| An unregistered target in emit | `unregistered_source` (registry law, unchanged) |
| An emitted component reference on re-import | the adapters' named refusal, unchanged |
| Corrupt import bytes | the importers' named refusals, unchanged |

#### Scenario: a refused document is named and byte-neutral

- GIVEN a construct a rung-06 document cannot carry — a second document per target
- WHEN the document folds or emits
- THEN the refusal names the construct
- AND zero bytes are appended
