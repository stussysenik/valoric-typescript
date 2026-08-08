# Spec: import-vue — the vue import lane

The falsifiable claim (VISION §4, APP-LADDER rung-06's target list): **a vue
single-file component is a projection into the document — an importer parses
it, refuses what it cannot represent by name with zero bytes, writes the
representable rest as `w: "import"` events through the standard writer, and
the lane's own emit re-emits the same document as vue.** The vue emit lane
exists; this lane closes its round trip.

## ADDED Requirements

### Requirement: representable vue SHALL fold to document events

The lane SHALL parse a vue SFC (template, script-as-wires where the react
lane's construct set maps, text nodes) and emit `w: "import"` events
through the standard writer; the folded state SHALL hold the component's
nodes; the lane's own emit SHALL re-emit a vue tree whose content matches
the import (round trip: import → fold → emit → re-import → same document
events).

#### Scenario: an SFC round-trips

- GIVEN a vue fixture SFC (a box, a text node, one wire)
- WHEN the lane imports it
- THEN the events fold to the component's nodes
- AND the lane's emit re-emits a vue tree that re-imports to the same
  document events

### Requirement: unmappable constructs SHALL refuse by name, zero bytes

A vue construct the lane cannot represent SHALL refuse by name — the same
names the react lane uses (`import_unmappable` / the target-specific
refusal); a silent skip is refused (`projection_silent_drop`). The vue
specifics (scoped styles, slots, directives) that cannot map are refused
by name, never dropped.

#### Scenario: an unmappable construct refuses

- GIVEN a vue fixture using a directive outside the closed set
- WHEN the lane imports it
- THEN it refuses by name, zero bytes
- AND the refusal names the construct and the rule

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
2. The lane's emit re-emits vue; re-import yields the same document events.
3. Every refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The react import lane and the vue emit lane are green. This lane owns
`ts/adapters/vue/import.ts` + `ts/adapters/vue/read.ts` +
`ts/adapters/vue/test-import.ts` + its `fixtures/` — never the registry
(the wiring lane's file).
