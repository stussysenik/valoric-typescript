# Proposal: projections — more import lanes (VISION §4)

> **Status:** proposed 2026-08-08.
> **Named by:** VISION.md §4 ("Scalable to any codebase … any codebase is a
> projection into it through an adapter that emits events"), VISION-A4 §5
> ("import lanes process greenfield and brownfield codebases — TS/JSX, Vue,
> Svelte, HTML/CSS, Dart/Flutter today"), PRODUCT-FULL §8 (the dental
> procedure).
> **Depends on:** the react import lane (the first importer — the pattern),
> the markup import lane (text materialization), the emit lanes for the same
> targets (svelte/vue emit exist), the registry law.
> Nothing else.

## Strongest objection

Two import lanes exist (react, markup) and three emit lanes exist (react,
svelte, vue) — but the import side stops at two. The round-trip proof the
vision demands ("any codebase is a projection into it") is only true for
codebases the existing lanes can parse; a svelte file, a vue file, or a
design-token file has an emitter but no importer, so it cannot be edited as
a document, only displayed as one. The dental procedure (PRODUCT-FULL §8)
names the patients; these lanes are the first new ones.

## Why

VISION §4's falsifiable claim: a React tree, a design-token file, a database
schema — each is an importer writing ops with `w: "import"` through the
exact path a human's drag takes. The react lane proved the claim; a second
target proved the middle is an IR. The projections change extends the same
proof to the targets the roadmap already emits: svelte and vue import
lanes close the round trip for those two surfaces, and a design-token
import lane makes the `theme:` node (design-system change) buildable from a
real token file. Each lane is the same pattern: parse → refusals → events →
re-emit → round trip.

## What this refuses

- **No second document model.** Every import writes document events through
  the standard writer; a lane that holds a parallel AST is refused
  (`projection_second_model`).
- **No silent drops.** Every unmappable construct is a named refusal, zero
  bytes (the import law — VISION-A4 §5); a lane that skips what it cannot
  represent is refused (`projection_silent_drop`).
- **No new toolchain language.** Importers write events; they never compile
  the source (T1, T24).
- **No shared-file collisions.** Each lane owns its adapter directory and
  test file; the registry (`ts/adapters/registry.ts`) is the wiring lane's
  file.
- **No patient beyond the cap.** The ~50k LOC / ~400 files / ~200 components
  import cap holds; a file above it refuses by name (`projection_too_large`).

## Evidence today

- **FACT:** `ts/adapters/react/import.ts` + `read.ts` + `roundtrip.ts` — the
  first importer; `ts/adapters/markup/read.ts` imports text nodes
  (the text lane's materializer).
- **FACT:** `ts/adapters/svelte/` and `ts/adapters/vue/` hold emit lanes
  only (`emit.ts` + fixtures) — no importer exists for either.
- **FACT:** `ts/design/tokens.ts` holds the token seam; `DOCS/DESIGN.md`
  names the token scales that a real token file would carry.
- **FACT:** the registry (`ts/adapters/registry.ts`) is where lanes register,
  one entry per adapter.
- **INFERENCE:** each import lane is the react lane's pattern applied to one
  new parser — small, red-first, testable headless.
- **HYPOTHESIS:** three import lanes close the round trip for svelte, vue,
  and tokens — and the first patient of each is a fixture file in the lane's
  own `fixtures/` dir.

## Open questions

1. Token file grammar: JSON only, or JSON5/CSS-variables too? Draft: JSON
   only for wave 1 (the design-system's packed-color integer fields map
   directly); CSS-variables is a later lane (0.8).
2. Svelte/vue scope: the same construct set as the react lane (components,
   props, text, wires) or a superset? Draft: the same set — a construct the
   react lane refuses is refused identically here, by the same name (0.85).
3. Round-trip target: does a svelte import re-emit to svelte (target-matched)
   or to react (IR-proving)? Draft: both gates exist — the lane's own test
   re-emits to its own target, and the cross-target leg is the
   react-lane-style round trip (0.8).

## What closes it

The decision lands in `DOCS/DECISIONS.md` as a proposed T-number (promotion
is the user's act), the three lane specs ship with red-first gates in
`tasks.md`, and each lane's fixtures round-trip byte-identically.
`NOT PROVEN` until then: real-world svelte/vue/token files beyond the
fixtures, user verdicts on imported surfaces.
