# Demo readiness measurement — agent A (2026-08-08 20:0x)

## The claim

The user's goal: a fully working demo, the IR proven, and an environment that
has created value users pay for. This session's falsifier: **the demo faces are
served and every demo+IR gate is green** — or the report names what is not.

Verdict: the three faces are served and mechanically verified; the demo and IR
gates are green; the charge line (model-contract 7.1) is ticked by the parallel
session with an honest `NOT PROVEN` review — no user value event exists yet.

## What was measured (evidence lines)

- Tree probe at start: `CLEAN` (settle-probe exit 3); ports 4184 + 5175 already
  served by the parallel session (python `:4184`, vite `:5175`), launch app
  `:4173` down. I served `:4173` from `apps/launch/dist` (python http.server,
  PID 38395).
- Serve probe: `curl :4173` = 200 (`<title>Valoric — Media Factory</title>`),
  `curl :4184` = 200 (launch checkpoint demo, `id="root"`), `curl :5175` = 200
  (workspace face, `id="wb"` present).
- Launch loop (the demo's journey): `ts/test-launch.ts` + `ts/test-launch-
  checkpoint.ts` — pass, 0 fail (1.8s).
- IR proof (one document, four projections): `ts/test-registry.ts` +
  `ts/test-svelte-vue.ts` — pass, 0 fail; `apps/rung-06/test.ts` +
  `ts/test-text-emit.ts` + `ts/test-text-undo.ts` — pass, 0 fail (react/
  flutter/svelte/vue emitters deterministic, re-import round trips hold).
- Workspace (the product GUI): `ts/test-frame.ts` + `ts/workspace/test-gate.ts`
  (GATE OK per criterion, ran with :4173 down — its guard) + `test-hot-reload-
  gate.ts` + `test-fit.ts` — 21 pass, 0 fail (the 320/768/1440 falsifier widths
  included).
- Media workbench: `apps/media-factory/test-media-factory.ts` + `test.ts` —
  pass, 0 fail.
- Build determinism: `apps/launch` app.js `5672433d…` ×3 builds identical;
  `apps/launch-demo` app.js `94fb9b38…` ×2 identical. The wasm copy tracks
  `core/pkg-web`; the source wasm was rebuilt mid-measurement (mtime 20:00:12,
  the parallel session's cargo), dist re-matched it (`48928da8…` both) — the
  copy is deterministic on a settled pkg-web, not nondeterminism.

## NOT PROVEN (honest remainder)

- Visual verdicts on all three faces — the user's act (Face Law §9).
- Real-browser journey run (boot, gesture, reload, undo at 320/768/1440 with
  live counts) — the frame gate's browser leg; no browser tool in this
  session's set.
- Live model leg — the journey runs the frozen tape, not a provider.
- Commercial value event, price, provider cost, margin — model-contract 7.1's
  review file says exactly this (see below).
- Cumulative `./verify.sh` on a gate-settled tree — the parallel session's
  close is in flight (staged rules ticks, corpus + session writes at 20:00:31);
  I ran the target battery, not the cumulative gate.

## The charge line (model-contract 7.1) — observed, not mine

The parallel session ticked 7.1 with `tasks/model-contract-review.md` (non-
empty, the `test -s` gate holds). The file is honest: "Written by agent A… the
value event is named, not yet run… no user value event has been observed;
price, provider cost, compute, storage, review cost, and gross margin are NOT
PROVEN." The tick records the experiment's honest state; the named user event
remains the user's act.

## Reveal journaled (mechanism: gate)

The demo readiness battery itself is the reveal: every served face and every
demo/IR gate is green — the demo is servable and mechanically sound; the
remaining demo gaps are the user's verdicts, the browser leg, and the live
model. The lessons delta (rollout session's lane) can cite this report.

## Session end

Parked with handoff, not committed: my bytes are gitignored `dist/` rebuilds +
one untracked report; the tree carries the parallel session's in-flight churn
(model-contract/rules tasks ticks, corpus records, session records) which is
not mine to commit. Next action for the close: the parallel session's commit,
then the user's verdicts on :4173/:4184/:5175, then the cumulative `./verify.sh`
re-measure on the settled tree.
