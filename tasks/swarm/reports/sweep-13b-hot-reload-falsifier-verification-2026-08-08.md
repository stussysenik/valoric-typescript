# Sweep-13b — the hot-reload falsifier verified; cold battery re-measured (2026-08-08)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic verification only, visual verdicts yours".

## The claim

The wave's own reports marked the responsive orphan-constraint change and the
hot-reload measurement gates `NOT PROVEN` ("tests were not run"). This session
ran them, independently and read-only, on the current tree state: **every one
is green, and the falsifier's measurement line matches verify.sh's regex shape
exactly.** The tree's cold battery is also re-measured green (363 tests + 5
legs PROVED). No new defect class was found — sweep-13's clean bill holds on a
later tree state.

## The falsifier stack, verified (the wave's files — zero bytes of mine)

- `ts/test-responsive.ts` 6/6 — the orphan-constraint refusal case
  (`layout_constraint_malformed` at the layout path when no scene box
  renders) is in and passes; 320/768/1440 fitting unchanged (the wave's
  responsive-orphan-constraint.md NOT PROVEN is now mechanically closed).
- `ts/test-frame.ts` 8/8 — one log, three widths, live event/op counts,
  refusals named (verify.sh:167, PROVED line present).
- `ts/test-measure-hot-reload.ts` 4/4 + `ts/workspace/test-hot-reload-gate.ts`
  5/5.
- The measurement leg itself (verify.sh:681): `node ts/measure-hot-reload.ts`
  prints `MVP Hot Reload: 129 events / 44 ops, fold 0.7ms, render 1.4ms, solve
  320px 0.5ms / 768px 0.9ms / 1440px 0.6ms, re-emit 0.7ms` — byte-shape
  matches the gate's regex. The FIGMA-VS-VALORIC §4 speed falsifier is
  mechanically closed; the real-browser measure stays NOT PROVEN by design
  (VISION §11 — the user's act).
- verify.sh's 03:38 rewiring (the wave's) kept sweep-13's responsive PROVED
  printf and added the frame-gate PROVED line — the cumulative gate stays
  honest. bash -n clean.

## Cold battery, re-measured on the current tree (wave-untouched paths)

- model-contract 47/47 (corpus 6, work-order 8, boundary 6, provider-report 7,
  live-loop 14, quality 6) — persist seam at live-loop.ts:381 still the
  sweep-7 shape (persist_failed named, log authoritative).
- media-factory 12/12 (roundtrip 6/6 + breadth 6/6).
- rungs 05/06/07/08/10/12/13/14/15/16: 124/124 (10+11+15+9+11+15+13+12+16+12);
  all four venue legs PROVED (13 intents, 14 STEP/CAD, 15 storefront, 16 freeze).
- TS seam 13 suites: 96/96 (launch 9, checkpoint 4, persist 10, projects 6,
  publish 8, relay 11, relay-clone 4, store 3, rung-01 6, rung-02 9, rung-03 9,
  rung-08 7, rung-09 10).
- workspace 50/50 (9 suites incl. the sweep-8 as-any hygiene gate) — the wave's
  03:16 shell/03:58 canvas edits introduced no regression on the cold suites.
- templates leg PROVED (10/10, registry union, four negative probes).
- inventory 6/6 + leg-coverage 5/5: 10 legs wired, 0 unwired; all 50 test
  references verify.sh names resolve to files.

## Re-checked clean (mechanical, the class list sweep-13 ran, re-run)

- server lib.rs + store.rs — the sweep-12 origin gate holds; store unwraps
  test-scoped; torn-file property gate present.
- model-contract parse seams (corpus loud-by-field, boundary
  model_untyped_output, provider-report named refusals) — all guarded.
- launch-demo main.tsx try/finally is safe by construction: sweep-12's
  roundtrip fix means `runMediaRoundTrip` never rejects.
- core/src unwraps (wasm.rs:295 saturating, grammar.rs strip_prefix
  starts-with-guarded); src-tauri unwraps test-scoped only.

## Live lanes observed, not raced

core/src/grammar.rs + text tests, server lib/store/merge-gate/relay, adapters
(svelte/vue/react/flutter/markup), workspace shell, layout frame/responsive,
verify.sh (03:38 wiring) — all the wave's. Zero product bytes written by this
session. Per T38 §1.3 the cumulative `./verify.sh` was NOT run (the 03:38
rewiring + live writers are the documented race class); PM-01 re-runs it on a
settled tree.

## NOT PROVEN (unchanged)

user verdicts; rung-04 patient; desktop E2E; the text change's own gates
(in-flight under the wave); real-browser hot-reload measure; live-model
quality; margin. Nothing committed — the commit is the user's act.
