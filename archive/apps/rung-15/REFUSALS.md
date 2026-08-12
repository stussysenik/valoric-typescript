# rung 15 — the commerce lane: refusals (named, never guessed)

`apps/rung-15/` is the build lane (openspec/changes/venues,
specs/commerce/spec.md). A refused act appends zero bytes and names the
construct; the document stays valid and replayable.

| Construct | Refusal | Where it fires |
|---|---|---|
| A storefront construct the renderer cannot express (a node kind under `rung15/` outside product/shelf, or a motion curve outside the closed easing set 0..3) | `venue15_unrenderable_construct` | `document.ts gateStorefront` — the kind gate runs on the CANDIDATE state; the write that introduces the construct refuses |
| A rendered site holding a second catalog model | `venue15_second_model` | by construction — the site's catalog is derived from the fold at emit time (emit.ts); the only model on the page is the fold |
| A render that reads anything but the folded state | `venue15_render_dependency` | by construction — `emitStorefrontSite(state)` is a pure function of the state; the renderer reads nothing else |
| A published artifact that drifts from the preview | `publish_preview_drift` | the rung-10 pack law (ts/publish.ts), caught by name at `runtime.ts publish` — zero bytes |
| An unpinned artifact | `publish_fingerprint_mismatch` | the rung-10 pack law (ts/publish.ts) — FNV-1a over the canonical log, checked at unpack |
| A rejected store write (shared seam law, sweep-7) | `persist_failed` | `runtime.ts persist` — every write incl. the boot seed (sweep-13 FINDING 1) goes through the seam; the in-memory log stays authoritative; the store keeps its last settled snapshot; the next act retries |

## The round trip (the gate list)

1. The storefront document — products, pricing, layout, motion — folds to a
   grammar-valid state, and the project version lives in the document
   (`meta/version`, the pack law — a version-less document refuses
   `publish_version_not_document_data` at publish).
2. The emitted site is deterministic (twice, byte-identical) and renders the
   folded state's products, prices, layout, and motion — no shadow catalog,
   no server round trip for the render.
3. The site publishes through the rung-10 pack seam verbatim: byte-identical
   for the same project version, fingerprint-pinned, preview-fold-equal —
   the artifact's log is the document's log.
4. The rendered site's animations are a read of the document's motion tokens
   (the closed easing set, never a simulation).
5. Every refusal above is enforced by name and byte-neutral.
6. A reload replays byte-identically and boots clean (T23 — a corrupt log
   refuses `corrupt_log_line` by name, never kills the boot).

## NOT BUILT (named, said so)

- Any shadow catalog or server-side catalog — the render reads the folded
  state or it refuses.
- Physics/motion beyond the closed easing set — the site's animations are a
  read of the document's motion tokens.
- Real commerce — payment, catalog sync, and retention are NOT PROVEN (the
  ladder's economics gate is the user's).

## NOT PROVEN (printed by the gate, never claimed)

- The WebGPU rendering verdict — the visual face is the user's (law §9).
- Real storefront corpora — products here are numeric document data.
- Live commerce — payment, catalog sync, and retention.
