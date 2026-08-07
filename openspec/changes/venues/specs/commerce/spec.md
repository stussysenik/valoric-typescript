# Spec: venue 15 — Commerce lane

The falsifiable claim (venues proposal, APP-LADDER venue 15): **a document
declares a rendered storefront; the commerce lane emits an unreal-class
site as a published artifact — WebGPU-first — and the artifact is the
preview, not a second drawing of it; a construct the renderer cannot
express is refused by name, zero bytes.** The artifact rides the rung-10
pack contract: same project version → byte-identical publish; the
artifact's log is the document's log (VISION-A4 §3).

## ADDED Requirements

### Requirement: the storefront renders the folded state

A storefront document — products, pricing, layout, motion — SHALL emit a
WebGPU-first rendered site deterministically (identical state → identical
bytes, twice) that renders the folded state from the document's own nodes,
with no shadow catalog and no server round trip for the render. Motion
SHALL stay the closed easing set; the rendered site's animations are a
read of the document's motion tokens. The renderer is a projection; the
document stays TypeScript + Rust data (T1), and the emitted site holds no
second model of the document.

#### Scenario: deterministic render

- GIVEN a storefront state
- WHEN the lane emits twice
- THEN the two emits produce identical bytes
- AND the emitted site renders the folded state's products, prices, layout, and motion

#### Scenario: no shadow catalog

- GIVEN a rendered site
- WHEN the site renders a product
- THEN the product's data reads the folded state
- AND no parallel catalog exists

### Requirement: the site publishes through the pack seam

The rendered site SHALL publish as an artifact through the rung-10 pack
law, verbatim: byte-identical for the same project version,
fingerprint-pinned, and preview-fold-equal. A storefront construct the
renderer cannot express SHALL be refused by name (`venue15_unrenderable_construct`),
never silently approximated; a render that reads anything but the folded
state SHALL be refused by name.

#### Scenario: packed and pinned

- GIVEN the same storefront project version
- WHEN the site publishes twice
- THEN the artifacts are byte-identical and fingerprint-pinned
- AND the unpacked artifact folds to the previewed state

#### Scenario: unrenderable construct

- GIVEN a storefront construct the renderer cannot express
- WHEN the render runs
- THEN the construct is refused by name (`venue15_unrenderable_construct`)
- AND zero document bytes are appended

### Requirement: refusals are named and byte-neutral

A rendered site holding a second catalog model SHALL be refused by name;
a render that reads anything but the folded state SHALL be refused by
name; a published artifact that drifts from the preview SHALL be refused
by the shared `publish_preview_drift` law; an unpinned artifact SHALL be
refused by the shared `publish_fingerprint_mismatch` law. A refused act
SHALL append zero bytes and name the construct; the document stays valid
and replayable.

#### Scenario: byte-neutral refusal

- GIVEN a construct the renderer or pack refuses
- WHEN the construct is evaluated
- THEN the refusal names the construct and the rule
- AND zero document bytes are appended

## The refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| A storefront construct the renderer cannot express | `venue15_unrenderable_construct` |
| A rendered site holding a second catalog model | `venue15_second_model` |
| A render that reads anything but the folded state | `venue15_render_dependency` |
| A published artifact that drifts from the preview | `publish_preview_drift` (rung-10 law) |
| An unpinned artifact | `publish_fingerprint_mismatch` (rung-10 law) |

## The round trip (the gate)

1. The storefront document folds to grammar-valid state.
2. The emitted site is deterministic (twice, byte-identical).
3. The site publishes through the pack seam: byte-identical for the same
   project version, fingerprint-pinned, preview-fold-equal.
4. The rendered site's products/prices/motion read the folded state; no
   shadow catalog.
5. Each refusal above is enforced by name and byte-neutral.
6. A reload replays byte-identically and boots clean (T23).

## Precondition

Opens only after rung 12 is green (APP-LADDER). The renderer is a
projection — a construct the renderer cannot express is refused, never
silently approximated.
