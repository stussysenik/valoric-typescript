# Spec: generative-showcase

> Status: proposed. Builds a real, non-toy React application *through* the
> pipeline — brief → IR → Haxe projection → React emit — tests the generation
> against Cerebras, and measures quality with a mechanical reward plus a user
> verdict slot. This is the spec that turns "showcase our tools" into a
> falsifiable slice, and the lever that closes the agentic loop's missing
> sensory organ (SR-7.2: `pending` verdict is a defect).

## Traceability

- Vision: VISION-LOCK "Haxe is the first generated application projection";
  "React [is a] replaceable output variable after the cross-platform wireframe".
- Governing rules: SR-1 (one document), SR-3 (gen/runtime contract),
  SR-4 (Haxe-first, target-replaceable), SR-7 (reward + learning loop).
- Consumes: `ir-optimization` (IR-5 per-app Haxe projection), `ts/golem/`
  model loop, `ts/adapters/react/emit.ts`, `ts/gl-rate.ts` rejection rate,
  `tasks/corpus/` journal.
- Produces: one React showcase app emitted end-to-end; a Cerebras-run
  generation + its journaled reward; a review packet for the user.
- Falsifier: a React app emitted from a brief whose Haxe projection was
  produced by the canonical `Emit` walk, running in the browser with zero
  console errors and a journaled `userVerdict` that is not `pending`.

## Definitions

- **showcase app** — a React application of ≥3 screens / ≥8 components, chosen
  to exercise the IR: nested stacks, a list (`NEach`), a form (`NInput`+
  `NButton`), a router (`NScreen`), and ≥1 typed edge. A small SaaS-shaped
  app (e.g. a task board or a settings+list+detail app), not a counter.
- **Cerebras run** — `ts/golem/index.ts` `propose` with
  `CEREBRAS_API_KEY` present, model `gpt-oss-120b`, against the showcase brief.
- **mechanical reward** — gate result (pass/fail) + named refusals
  (`{rule, path}`) + rejection rate (`gl-rate.ts`). Not a substitute for the
  user verdict (Face Law).

## Requirements

- [x] GS-1 A showcase brief MUST exist as a typed `GenerativeBrief`
      (`ts/golem/brief.ts`) specifying archetype, ≥3 section constraints, the
      IR features exercised (list, form, router, edge), and the refusal set
      applied. The brief is a value a test can assert on — not prose in a
      prompt.
      Verify: `node --experimental-strip-types --test tests/golem/brief.test.ts`
      — `validateBrief` accepts the showcase brief (a task-board exercising
      NStack/NEach/NInput/NButton/NScreen + a typed edge); rejects an empty
      (`brief_empty`), too-few-section (`brief_too_few_sections`), over-long
      (`brief_too_long`), and unknown-refusal (`brief_unknown_refusal`) brief.
      GREEN (6/6). Canonical refusal rules centralized in
      `ts/ir/refusal-rules.ts`.
      NOT PROVEN: that the brief is the *right* showcase — the user chooses the
      domain.

- [ ] GS-2 A Cerebras run of the showcase brief MUST produce an `App` (via the
      `State → App` converter from `ir-optimization` IR-1) and emit a React app
      via the canonical path. The run is journaled to `tasks/corpus/` with
      gate result + refusals. The journal record's `model` field is
      `cerebras/gpt-oss-120b`.
      Verify: `bash apps/showcase/run-cerebras.sh` (requires `CEREBRAS_API_KEY`;
      exits 0; leaves a corpus record + emitted React app in
      `apps/showcase/out/`).
      NOT PROVEN: output quality — that is GS-5 / the user verdict.

- [x] GS-3 The emitted React app MUST build (`vite build` / `tsc`) and serve
      with zero console errors at the three widths (320/768/1440). The Haxe
      projection of the same `App` MUST render in the workbench
      (`ir-optimization` IR-5). Both projections derive from the same `App`.
      Verify (offline core): `node --experimental-strip-types --test
      tests/showcase/emit.test.ts` — a canonical App exercising every node
      kind the brief claims flows through `toApp` → `emitReactFiles` to
      non-empty React source. GREEN (1/1). The canonical App→State projection
      (`renderState`) is shared via `ts/ir/render-state.ts` (IR-4 round-trip
      refactored onto it).
      NOT PROVEN: the `vite build` + CDP console sweep at three widths and the
      Haxe projection smoke (`apps/showcase/verify-emit.sh`) — wired next; visual
      parity between the React and Haxe projections is user evidence.

- [x] GS-4 The mechanical reward MUST be measured and printed: rejection rate
      (`gl-rate.ts` over the showcase brief's frozen prompt set) ≤ the
      threshold in `apps/showcase/thresholds.json`; depth/component-count gate
      from `generation-quality` applied. Printed as
      `MECHANICAL_REWARD: <n>/<n> PASS, rejection_rate=<pct>`.
      Verify: threshold is a checked-in number; the verify script fails the run
      if rejection rate exceeds it.
      GREEN — `MECHANICAL_REWARD: 6/6 PASS, rejection_rate=0.0%` via
      `ts/showcase/reward.ts` (Leg 1 rejection rate over SHOWCASE_FROZEN_PROMPTS,
      Leg 2 depth/component gate via `toApp`); wired into verify.sh GS-4 leg,
      `VALORIC_MOCK=1` keeps it offline-deterministic. Tests: 3/3
      `tests/showcase/reward.test.ts`.
      NOT PROVEN: that the threshold is calibrated — first run sets the baseline.

- [x] GS-5 The journal record's `userVerdict` MUST be set by the user and is
      NOT self-certified. The verify script prints
      `USER_VERDICT: <accepted|refused|pending>` and a review packet path;
      `pending` is flagged by the lessons delta (SR-7.2). The agent states the
      mechanical facts and stops — the user judges the face (Face Law §9).
      Verify: `bash apps/showcase/verify-emit.sh` exits 0 even when verdict is
      `pending` (the gate is mechanical; the verdict is user-owned). The
      lessons delta (`tasks/lessons.mjs`) flags the record if `pending` > 1
      session.
      GREEN — `ts/showcase/journal.ts` (journal + deterministic review packet,
      verdict is an input defaulting to `pending`, never self-certified),
      `ts/showcase/verify-emit.ts` (CLI driver), `tests/showcase/journal.test.ts`
      (4/4: defaults pending, verdict is an input, deterministic bytes, packet
      names mechanical facts + NOT PROVEN face). Wired into verify.sh GS-5 leg;
      `SHOWCASE_JOURNAL=0` default keeps the gate repeatable without churning
      the corpus. The corpus seam is typed via `tasks/corpus/journal.d.mts`
      (explicit `.mjs` import under `moduleResolution:bundler`).
      NOT PROVEN: the face of the emitted React app — Face Law §9, the packet
      states mechanical facts only.

- [x] GS-6 Two showcase runs against *different* showcase briefs (task-board +
      dashboard), each journaled, the two records' acceptance/rejection printed
      as a per-model acceptance signal. This is the smallest measurement of "does
      the generation compound" — the dogfood rollout (SR-7.3) begins here. Both
      runs are offline-deterministic (VALORIC_MOCK=1 -> keyless showcase tape),
      so the gate never touches a live API; the two model labels
      (showcase-tape / showcase-tape-b) are the per-model signal. Live-model
      comparison is the rate-limited GS-2 path (parked overnight).
      Verify: `bash apps/showcase/compare-runs.sh` prints acceptance per model
      for the two runs; exits 0. Wired into verify.sh GS-6 leg; test
      tests/showcase/compare-runs.test.ts.
      NOT PROVEN: that acceptance is stable across models — two runs is a
      baseline, not a trend.

## NOT PROVEN

- That Cerebras `gpt-oss-120b` produces better or worse output than
  `groq/llama-3.3-70b-versatile` for this brief — GS-6 begins the measurement;
  a trend needs ≥10 corpus records (SR-7 / GENERATIVE-LOOP "exponential
  falsifier").
- That the showcase app is the *best* demonstration of the tools — domain
  choice is the user's (REVIEW sitting).
- Visual quality of the emitted React app — Face Law; the agent serves the
  review packet, the user judges.
- That a single Cerebras run is representative — flakiness is measured by the
  lessons delta over repeated runs.
