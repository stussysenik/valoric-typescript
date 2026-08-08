# Spec: import-tokens — the design-token import lane

The falsifiable claim (VISION §4; design-system change — the `theme:` node
is parametric document data): **a design-token file (JSON) is a projection
into the document — an importer parses it, refuses what it cannot represent
by name with zero bytes, and writes the representable tokens as `theme:`
nodes through the standard writer, so a real token file becomes a document
theme.** The token seam (`ts/design/tokens.ts`) is the typed boundary; the
theme node is document data (design-system task 2.1).

## ADDED Requirements

### Requirement: representable tokens SHALL fold to theme nodes

The lane SHALL parse a JSON token file whose values map to the document's
integer token fields (packed `0xRRGGBB` colors, integer px, integer ms —
DESIGN.md scales) and emit `w: "import"` events creating `theme:` nodes;
the folded state SHALL hold the theme; the design-system's own token reads
SHALL resolve from it.

#### Scenario: a token file becomes a theme

- GIVEN a JSON token fixture `{"color:bg": "#0E0E10", "type:body": 13, "motion:base": 150}`
- WHEN the lane imports it
- THEN the events fold to `theme:` nodes with the packed/typed integer values
- AND the token seam resolves the same values

### Requirement: unmappable token values SHALL refuse by name, zero bytes

The lane SHALL refuse by name a token value the document cannot hold (a
hex string that does not pack, a ratio, a non-integer px), zero bytes; a
silently skipped token is refused (`projection_silent_drop`).

#### Scenario: an unpackable value refuses

- GIVEN a token file with a 5-digit hex color and a ratio value
- WHEN the lane imports it
- THEN both refuse by name (`import_token_unpackable` / the named rule)
- AND zero bytes are appended

### Requirement: the cap refuses by name

A file over the import cap SHALL refuse by name (`projection_too_large`)
before any import begins.

#### Scenario: an oversized file refuses

- GIVEN a token fixture over the token-count cap
- WHEN the lane imports it
- THEN it refuses (`projection_too_large`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| A hex color that does not pack to 0xRRGGBB | `import_token_unpackable` |
| A non-integer value where an integer is required | `import_token_non_integer` |
| A silently skipped token | `projection_silent_drop` |
| A file over the import cap | `projection_too_large` |
| A second document model held by the lane | `projection_second_model` |

## The round trip (the gate)

1. The fixture imports to `theme:` nodes; the fold is grammar-valid.
2. The token seam resolves the same values the file carried.
3. Every refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The design-system change (the `theme:` node and `ts/design/tokens.ts`) is
green. This lane owns `ts/adapters/tokens/import.ts` +
`ts/adapters/tokens/read.ts` + `ts/adapters/tokens/test-import.ts` + its
`fixtures/` — never the registry (the wiring lane's file).
