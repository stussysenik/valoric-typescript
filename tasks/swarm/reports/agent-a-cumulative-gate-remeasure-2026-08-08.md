# Agent A — cumulative gate independent re-measure (green, corroborating)

- Date: 2026-08-08, ~20:50 CEST
- Slice: sixth agent-A pass. User goal: fully working demo + IR + environment that created value to charge for.

## The run

`./verify.sh` single full run, detached, output at `/tmp/valoric-verify-run-2130.log`.

- **EXIT 0 — 118 PASS leg lines, 73 PROVED lines, 0 FAIL**, final line `verify: PASS (bounded by the NOT PROVEN list above)`.
- All legs ran: wasm-pack, cargo workspace + per-crate suites, core TS battery, workspace/launch/templates/venues legs, check-legs/spec-contract/check-team/check-swarm.
- Ran the working tree: includes the launch-ten pin and the templates launch-six bytes (registry + 6 new templates, dirty, uncommitted — their lane's) — templates leg PROVED under them.
- Settle discipline at run time: `SETTLED: 4 tracked dirty paths` (session.log, budget agent-01.json, templates/registry.ts, templates/test.ts — all stable, none a gate input; grep-verified legs do not read session.log/state.json).

## Relationship to the 20:44 close

The register session's run (946b7a8, 112 PASS, committed 20:44:42) finished its final minutes while my run had already started (my start followed the last drained runner by ~1 min — its late cargo phase overlapped my early phase; the cargo lock serialized us, both green, zero FAIL). Honest line: **two full cumulative runs, both exit 0 / 0 FAIL, on the same tree within ~10 minutes; 112 vs 118 PASS = different leg-line counting (node suite runner lines vs gate lines), not a tree difference.** Not a single-runner claim; a two-run green corroboration bounded by the recorded collisions.

## Goal state after this slice

- Demo: three faces served 200 (:4173/:4184/:5175); demo/IR gates green standalone; crash class closed by construction (b3531ca).
- IR: five projections closed (cbacf5f); edit/read/rules/agentic-loop waves closed and committed.
- Charge line: model-contract 7.1 honest NOT PROVEN ledger (c45033f) — value event named (LAUNCH-01: import/describe → edit → publish), persona named, price/margin await the named user running it twice.
- Cumulative gate: CLOSED by two independent green runs (946b7a8 + this report's run).

## NOT PROVEN (unchanged, all user-gated)

- User's visual verdicts on the faces (Face Law) — design-system 5.2 / workspace 11.1 REVIEW verdict lines.
- Real-browser 320/768/1440 responsive leg.
- Live model leg (b3531ca refusal, zero-throw — unmeasured by design).
- Rung-04 first patient (user names one, WEEK-01 Tue Aug 11).
- Model-contract 7.1 price/margin (patient must publish an artifact twice).
- Signup/activation (no accounts platform — deliberately deferred).
- Rungs 09–12 + venues contracts frozen but NOT BUILT.

## Committed per T45

This report + the session.log line + the corpus reveal record. NOT committed: templates/registry.ts + test.ts + 6 untracked templates (templates-launch-six lane's finished bytes), budget agent-01.json (agent-01's), other sessions' reports.
