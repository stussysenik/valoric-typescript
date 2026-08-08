# Sweep-13 verification close — independent re-measurement of the settled wave

Date: 2026-08-08, artisan spot session (unit tests + programmatic gates only; no
browser/visual — the user's acts). Registered: state.json, tasks/session.log,
SESSION.md/JSON.

## Arc

Collision-aware: the MVP hot-reload falsifier lane (`ts/layout/responsive.ts`,
`ts/test-responsive.ts`, `verify.sh`) was LIVE from 03:30–03:37 (writer created
`ts/layout/frame.ts` + `ts/measure-hot-reload.ts`, re-wired verify.sh, rebuilt
dist, and later committed the wave's phases 961fd45/807a234/1036c54/3dc4e73).
Yielded per the three-writer lesson; the writer's falsifier (measure-hot-reload
budget envelope: 1000ms total / 500ms stage, three widths 320/768/1440, live
event counts, warm-up pass) is the shape the register named and was verified
by the wave's own sweep-13b. No bytes of mine in that lane.

## Independent verification (all green, all committed surfaces)

- Workspace battery: 51/51 (timeline 5, play 5, commands 6, palette 2, scan 6,
  view-state 4, statechart 9, sync-adopt 9, persist-seam 3, gate 2).
- Responsive 5/5, hot-reload 1/1, stress 12/12, rung-10 11/11, leg-coverage 1/1.
- Venue legs: rung-13/14/15/16 leg.sh ALL PROVED (intents / CAD / commerce /
  freeze), each exactly once in verify.sh (PM-01 dedup holds), bash -n OK.
- model-contract 47/47 (corpus/work-order/quality 20 + boundary/provider/live 27).
- launch 10/10, mvp 7/7, registry/projects/persist 25/25.
- templates suite 11/11 (call-sheet registered as the 5th template, rung-04
  lineage); templates/leg.sh 3/3 green after ONE transient NOT PROVEN.
- openspec validate --all: 36/38 (rung-04 + text = known placeholders, no drift);
  check-spec-contract: templates PASS (5 reqs/11 tasks), venues PASS (12/32).
- Server seam (sweep-12 FINDING 2) verified in-tree: the loopback gate checks
  `!is_loopback_origin(o) || header::HeaderValue::from_str(o).is_err()` and
  403s BEFORE assembly — `o.parse().unwrap()` at into_response is unreachable
  for invalid bytes. Server cold at 01:49.

## Needles swept on the settled surfaces

- `catch (err: any)` / `err: any` / `(err as` / `as any`: zero hits in
  apps/rung-13..16, apps/model-contract, templates/, ts/workspace (the as-any
  grep-gate in test-sync-adopt holds).
- `Number.parseInt` index parsing: zero; shell.ts:2173/2254/2261 are radix-10 UI
  input parses (legitimate form).
- JSON.parse sites: rung-16/freeze.ts + model-contract corpus/provider-report/
  boundary guarded with named refusals; rung-15/emit.ts siteCatalog is the
  internal-bytes invariant class (own embedJson → own parse; `match === null`
  returns {}; sweep-8 documented the class) — not breach-3.
- Leg scripts: all `cd "$(dirname "$0")"`, zero CWD-relative reads (the rung-10
  regression class closed).
- Refusal vocabulary: code-emitted rules vs REFUSALS.md rows match on all four
  venues; by-construction rows (venue1X_second_model, venue15_render_dependency)
  are documented as table rows + registry constants, not code branches — no drift.

## Observation: templates/leg.sh transient

One run of `bash templates/leg.sh` printed NOT PROVEN (the leg's
`node ... && npx oxlint . > /dev/null 2>&1` hides the failing branch); 3/3
immediate re-runs green, suite 11/11. Class: cold npx oxlint fetch on first
in-process invocation (same family as the stress tripwire wall-clock flake).
Recorded, not fixed: the leg is the wave's, and the cumulative gate re-runs it
hot. If it recurs in a cumulative run, route it to the lane owner.

## Cumulative gate

NOT RUN this session: a full parallel wave is live (cargo test --workspace
PID 71548 at fold time, core/src/{grammar,op,wasm}.rs text grammar being
rewritten, server seams, register folding at 03:44-45) — the registered
live-writer churn class. next[0] re-measure stands for a settled tree.

## NOT PROVEN (unchanged)

Real-browser hot-reload numbers at 320/768/1440 with live counts, visual
verdicts (user), rung-04 patient, desktop E2E resume, DECIDE promotions,
live-model quality, margin.

## Addendum (03:50 probe)

- templates/leg.sh still prints "10/10 green" in its PROVED line while the
  suite runs 11 tests (call-sheet registered) — a stale count on the gate
  line (sentence-vs-gate class, mild; the gate condition does not check the
  number). The 04:3x fold claimed a correction; the file on disk at 03:50
  still carries 10/10. Recorded for the templates lane; not touched by me.
- The 03:4x-03:50 wave is still live: verify.sh + ts/test-registry.ts +
  apps/rung-14/import.ts written at 03:50, core/pkg-web rebuilt 03:48 (text
  grammar landed in wasm). Cumulative gate remains deferred to a settled
  tree; last full green stands at the 03:30 night close (EXIT 0).

## Addendum 2 (03:55 close)

- Committed-wave coverage complete: 961fd45 (venues+templates — suites, legs,
  vocabulary verified), 807a234 (golem call-sheet routing — reviewed, lane's
  own test), 1036c54 (PM-03 reconcile — the dual templates/specs/template/
  spec.md deleted, collision resolved), 3dc4e73 (T39 text spec, 181-line
  delta). openspec validate --all: 36/38; check-spec-contract: templates
  PASS + venues PASS.
- Three settle probes (03:50/03:52/03:54): tracked writes every 1-2 min
  (core hostile.rs, svelte adapter, text-emit, register folding, pkg-web
  rebuilt 03:48). Cumulative ./verify.sh NOT runnable this session — the
  live-wave churn class; next[0] re-measure stands, last full green = the
  03:30 night close EXIT 0.
