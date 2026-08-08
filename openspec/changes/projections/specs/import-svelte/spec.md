# Spec: import-svelte — the svelte import lane

The falsifiable claim (VISION §4, APP-LADDER rung-06's target list): **a
svelte component tree is a projection into the document — an importer parses
it, refuses what it cannot represent by name with zero bytes, writes the
representable rest as `w: "import"` events through the standard writer, and
the lane's own emit re-emits the same document as svelte.** The svelte emit
lane exists; this lane closes its round trip.

## ADDED Requirements

### Requirement: representable svelte SHALL fold to document events

The lane SHALL parse a svelte component (markup, scripts-as-wires where
the react lane's construct set maps, text nodes) and emit `w: "import"`
events through the standard writer; the folded state SHALL hold the
component's nodes; the lane's own emit SHALL re-emit a svelte tree whose
content matches the import (round trip: import → fold → emit → re-import →
same document events).

#### Scenario: a component round-trips

- GIVEN a svelte fixture component (a box, a text node, one wire)
- WHEN the lane imports it
- THEN the events fold to the component's nodes
- AND the lane's emit re-emits a svelte tree that re-imports to the same
  document events

### Requirement: unmappable constructs SHALL refuse by name, zero bytes

The lane SHALL refuse by name a svelte construct it cannot represent (a
construct outside the react lane's closed set) — the same names the react
lane uses, so no surface invents a second vocabulary (`import_unmappable` /
the target-specific refusal). A silent skip is refused
(`projection_silent_drop`).

#### Scenario: an unmappable construct refuses

- GIVEN a svelte fixture using a construct outside the closed set
- WHEN the lane imports it
- THEN it refuses by name (`projection_silent_drop` never fires; the named
  construct refusal does)
- AND zero bytes are appended

### Requirement: the cap refuses by name

A file above the ~50k LOC / ~400 files / ~200 components cap SHALL refuse by
name (`projection_too_large`) before any import begins.

#### Scenario: an oversized file refuses

- GIVEN a fixture over the component cap
- WHEN the lane imports it
- THEN it refuses (`projection_too_large`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| A construct outside the closed set | `import_unmappable` (react-lane names) |
| A silently skipped construct | `projection_silent_drop` |
| A file over the import cap | `projection_too_large` |
| A second document model held by the lane | `projection_second_model` |

## The round trip (the gate)

1. The fixture imports to document events; the fold is grammar-valid.
2. The lane's emit re-emits svelte; re-import yields the same document
   events.
3. Every refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The react import lane and the svelte emit lane are green. This lane owns
`ts/adapters/svelte/import.ts` + `ts/adapters/svelte/read.ts` +
`ts/adapters/svelte/test-import.ts` + its `fixtures/` — never the registry
(the wiring lane's file).
