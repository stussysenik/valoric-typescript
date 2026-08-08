# Night brief — seeded 2026-08-08

Source of truth: `tasks/state.json` `next` (in listed order). The agent picks
the top actionable item each phase. User-gated items are refusals, not work.

## Priority for tonight

1. **PM-01**: wire `templates/leg.sh` residual check into `verify.sh`, confirm
   the sweep-11 FINDING 2 venue 13/14 dedupe, and clear the sweep-9 FINDING 3
   rung-14 lint (runtime.ts:126/173 useless spread fallbacks, test.ts:26/27/30
   unused imports) before `pnpm check` can be held. Re-measure the cumulative
   gate (last: 159 PASS/PROVED, EXIT 0).
2. **Templates dual-design reconciliation (PM-03)**: ONE registry design and
   ONE spec dir from the two survivors (`templates/hero-01/document.ts` +
   `specs/template/spec.md` vs the factory-closed registry of 4 templates).
3. **Text decision prep (PM-03)**: prepare the path-carried content shape as a
   proposed T-number for `DOCS/DECISIONS.md` — the promotion itself is the
   user's act. Prepare only.
4. **Workspace GUI hardening (the user's tonight priority — "a fully working
   GUI")**. Mechanical slice, night scope: (a) re-measure the workspace suite
   (49/49, 0 fail at 03:1x, 2026-08-08 — 9 suites incl. gate/statechart/scan);
   (b) build + serve the workspace face (vite dev `pnpm dev` :5175, or the
   repo's serve pattern), `curl` 200; (c) build the MVP hot-reload gate at
   320/768/1440px — the FIGMA-VS-VALORIC.md first falsifier — one gate, three
   widths, layout solve via `ts/layout/responsive.ts` + re-emit on change.
   Numbers, not adjectives: gate lines, width×height, PASS counts. Visual
   verdicts stay the user's act (`NOT RUN: user review required`).
5. **Lane 16 desktop E2E resume** (open_slice, single writer — tonight is
   single-session, allowed): drive scripts exist; dialog buttons + visual
   verdict stay NOT PROVEN (user review required).
6. Everything else in `next` is user-gated — refuse by name. The GitHub wedge
   (generate + work on any product website/app idea from a GitHub repo) lands
   through rung-04 FIRST PATIENT — user-gated until the patient is named; do
   not build it speculatively.

## Standing rules

- Phase 0 first if the tree carries tracked churn: settle per T38 §3 (verify
  gates, then ONE phase commit; red gates = park, never commit).
- One phase, one commit, one `tasks/session.log` line, one handoff.
- End every phase with `NIGHT_PHASE_DONE` or `NIGHT_REFUSED: <reason>`.
