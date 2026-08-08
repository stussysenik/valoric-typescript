# Venue 15 (Commerce) built and closed — tasks 15.1–15.6 (spot session, 2026-08-08 00:5x)

## The claim, stated falsifiably

A document declares a rendered storefront; the commerce lane emits an
unreal-class site as a published artifact — WebGPU-first — and the artifact
is the preview, not a second drawing of it; a construct the renderer cannot
express is refused by name, zero bytes.

## What shipped (apps/rung-15/)

- `test.ts` — the red-first gate, 15 tests, every round-trip clause of
  `specs/commerce/spec.md` §4 mapped to an assertion.
- `document.ts` — the storefront document: products/pricing (integer cents)/
  layout/motion over one root, `meta/version` (the pack law), the
  `gateStorefront` closed-construct gate (refuses
  `venue15_unrenderable_construct`), the closed easing set.
- `emit.ts` — the PURE renderer: deterministic site (twice byte-identical),
  catalog == fold (no shadow catalog), CSS keyframes are the document's
  motion tokens; `siteCatalog`/`siteAnimations` extractors prove the
  projection mechanically.
- `emit-build.ts` — the node-side build (build.sh runs this): renders and
  packs `dist/venue15.vpk1` (3042 bytes) through the rung-10 seam.
- `runtime.ts` — boot (load → replay → DAG), `setPrice` (one gesture,
  standard writer), `publish` (pack seam verbatim; the pack's named throws
  become named refusals, byte-neutral).
- `main.tsx` + `index.html` + `REFUSALS.md` + `build.sh` + `leg.sh` + dist.

## Gates

- 15/15 tests green under node, deterministically.
- Tasks 15.1–15.6 Verify commands all exit 0 (run verbatim).
- `pnpm typecheck` exit 0 on the whole tree; oxlint clean on rung-15 files.
- VISION-A4 emit-lanes line struck with the gate (rung-12 precedent).

## For PM-01

- `apps/rung-15/leg.sh` is DELIVERED, NOT wired into verify.sh (live-lane
  file; the wave is churning rung-13/14/16 — wire after they settle).
- Cumulative `./verify.sh` re-measure stays deferred until the wave's lanes
  settle (protocol §5: measure a settled tree).

## NOT PROVEN (printed by the gate, never claimed)

- The WebGPU rendering verdict — the visual face is the user's (Face Law).
- Real storefront corpora — products here are numeric document data.
- Live commerce — payment, catalog sync, retention.

## Collision record (three-writer lesson)

- venue 13 (Apple): my red-first build was overwritten by an unallocated
  wave session (00:46–00:47, root `rung13`, golem writer). YIELDED; zero
  bytes of mine remain. The wave is live on rung-13/14/16; rung-15 was free
  at 00:51 and stayed exclusively mine to close.
