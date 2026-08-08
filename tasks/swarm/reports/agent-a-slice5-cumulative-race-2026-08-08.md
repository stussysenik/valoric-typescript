# Agent A slice 5 — cumulative re-measure attempt, race + probe blocker (2026-08-08 20:0x–20:4x)

Session: deepseek-v4-flash, user brief: "fully working demo + IR + environment
whose users can be charged; you're agent A". Slice 5 of the agent-A series;
slices 1–4 + the army closed every mechanical task in the wave (read 10/10,
projections 13/13, rules 5/5, agentic-loop 15/15 incl. 6.1, edit 9.1, model-
contract 7.1 with honest review). This slice's claim: attempt the cumulative
single-runner re-measure (the corpus lessons delta's #1 chain blocker) and
report exactly what it proves and what it cannot.

## What I verified green (independent, read-only)

All on the current tree; every tick I checked is an honest claim:

- Projections task gates 1.1/1.2/2.1/2.3/3.1/3.3/4.1/4.3/5.2 — PASS (static)
- Rules task gates 1.1/1.2/2.3/4.2 — PASS (static)
- Suites: svelte 8/8, vue 8/8, tokens 9/9, test-rules 7/7, test-curves 7/7
- `cargo test -p valoric-core --test expr` 12/12
- `pnpm check` GREEN at 20:31 (oxlint + tsc silent pass on the current tree,
  incl. the wave's six new templates: product/list/portfolio/marketing/
  import-demo/motion-showcase + registry/test.ts edits)
- check-legs: 91 wired / 24 unwired; verify.sh bash -n OK
- Wave closes on disk, all committed (cbacf5f projections, 8be5bc0 rules,
  4d9e879 agentic-loop 6.1, c45033f 7.1, 76963ed corpus + read)

## Cumulative attempt 1 (raced, killed)

`./verify.sh` at 20:15; killed at ~20:16 on live writers. Partial log
(/tmp/verify-cumulative-2026-08-08.log): 90 PASS lines; 5 FAIL legs:

| Leg | Verdict on the current tree |
|---|---|
| pnpm check (oxlint) | REAL red — 10 unused-import errors in 5 untracked scratch probes `apps/media-factory/probe-{a,b,c,d,verbatim}.test.ts` (writer idle since 20:03, self-declared temporary diagnostics) |
| motion typed timeline edits | Race artifact — re-run 7/7 green |
| adversarial seam browser leg | Race artifact — re-run 4/4 green |
| adapter registry | Race artifact (army's 6 templates + registry.ts landed MID-run) — re-run 9/9 green |
| media-factory generated contract | Race artifact — re-run 6/6 green |

The probe red was cleared by the parallel agent (moved to
/var/folders/.../T/opencode/probes-backup-2026-08-08/, report:
agent-a-pnpm-check-probe-clear-2026-08-08.md). Nothing here is a product
defect; every red is a race or scratch bytes.

## Cumulative attempt 2 (raced two other runners, killed my orphan)

At 20:31 the tree probed SETTLED (3 tracked dirty paths, stable) and my
runner-detection showed zero `verify.sh` processes — so I launched the
single-runner re-measure. **The detection was blind:** the wave's runners
are wrapped as `bash /tmp/valoric-verify-snap.*` (no `verify.sh` substring),
so `pgrep -f verify.sh` missed two live runs (PIDs 3840 @9:17, 8863 @6:30).
My run (15295, 145 PASS/PROVED / 0 FAIL at kill) raced them on the cargo
lock; per T38 §1.3 its lines are NOT evidence. Killed my orphan only;
their two runners untouched.

**Lesson (routed to the night loop + PM-01):** the single-runner condition
must check `pgrep -fl 'valoric-verify-snap|verify.sh'`, not `verify.sh`
alone. The settle probe alone cannot see wrapped runners.

## State of the goal

- Demo: three faces served (:4173/:4184/:5175, HTTP 200) — the wave's
  evidence; mechanical batteries green; verdicts are the user's (Face Law §9).
- IR: projections 13/13 + read 10/10 + rules 5/5 committed — the import
  lanes close the IR story.
- Charge line: model-contract 7.1 ticked with honest NOT PROVEN economics
  (price/margin = the user's named-value-event act); rung-04 patient =
  user-gated (Tue Aug 11); day pass on Vercel = user's act.
- Cumulative gate: the LAST mechanical act. NOT PROVEN until the final two
  runners exit AND a wrapper-aware probe shows CLEAN/SETTLED AND the probes
  stay out of the tree. Then a fresh single-runner re-measure is legal.

## Yields

Cumulative gate (runners live), SESSION.md + SESSION.json + corpus + state.json
(register/journal lanes), their runners, the wave's template files.

NOT PROVEN unchanged: user verdicts, real-browser 320/768/1440 leg, live model
leg, rung-04 patient, 7.1 price/margin, cumulative gate, desktop E2E.
