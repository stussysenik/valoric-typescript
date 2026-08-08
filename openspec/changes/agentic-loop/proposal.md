# Proposal: agentic-loop — the RL + dogfooding closing step

## Verdict

The strongest objection to the current system is that it is an **open loop**. The flywheel in
`DOCS/GENERATIVE-LOOP.md` is specified but not built: `tasks/corpus/` contains only a README
(zero outcomes), nothing reads an outcome before acting, and every conversation reveal lands
as prose — SESSION.md folds, swarm reports, parked items, DECISIONS entries sitting at
`proposed` — never as a change to the thing that shapes the next iteration. Each session
therefore starts exactly as smart as the last one. A loop whose learning is narrative is not
a loop; it is a diary.

The two cited strands of research say the same thing from different directions:

- **Sutton, The Bitter Lesson (2019):** methods that *learn from experience and scale with
  computation* beat hand-tuned knowledge over time. The hand-tuned artifact here is the
  prompt-brief-gate-spec set, re-derived by each session's writer from taste instead of
  from outcome data. That is the exact failure mode the lesson predicts.
- **Fei-Fei Li, spatial intelligence:** intelligence is learned by *acting in an environment
  and observing the consequence*, not by consuming static data. The environment here is the
  document + grammar + gates, and it is queryable at near-zero cost — fold 0.7ms, render
  1.4ms, solve <1ms, all headless. A nearly free environment is nearly unlimited rollouts,
  which is Sutton's "search and learning scale with computation" made concrete: the
  observation cost is the one thing this product already made cheap.

The repo already contains 80% of an RL scaffold by construction and never names it:
**state** = `fold(events)` (immutable, observable), **action** = one typed event,
**environment** = the grammar gate (deterministic, headless), **agent** = a replaceable
model (the model-agnostic discipline). "A model proposes and the type system disposes" *is*
action → environment → reward. The reward is simply never recorded and never used.

## Why

1. **Reward is unrecorded.** `tasks/corpus/` has no outcomes; `userVerdict` is never
   journaled; the acceptance rate across models and archetypes has never been measured
   (GENERATIVE-LOOP.md names all of this NOT PROVEN).
2. **Policy updates are prose.** The last three reveals (DECISIONS T40–T44, the investor
   sync, the swarm FINDING series) all landed as narrative with status `proposed`. None
   changed a gate, a requirement, a refusal rule, or a prompt. Learning that cannot be
   traced to a diff is not learning; it is context that dies with the session.
3. **No interaction.** Nothing emits → runs → measures → corrects. A generated artifact is
   judged by counts on disk, never by running it through the gates and reading the
   consequence. Dogfooding is absent: the factory does not build its own surfaces, so the
   loop never has to eat its own output.
4. **Planning is taste.** `tasks/state.json` `next[]` is ordered by the writer's reading of
   the tree, not by evidence — the refusal class that fires most, the NOT PROVEN item that
   blocks the vision chain, the gate class with the worst trend.
5. **Timing.** The read series (read-timing, read-golem) and `measure-hot-reload.ts` just
   landed the numbers a reward signal needs. The cheapest time to close the loop is before
   the next wave compounds on an unmeasured base.

## The decision being proposed

Four mechanical parts, each a separate task slice:

### 1. Reward journaling (experience replay)

Every generation **and** every conversation reveal writes one record to
`tasks/corpus/<timestamp>-<kind>.json` (kind: `generation` | `reveal`):

- `generation`: `gateResult`, named `refusals: {rule, path}[]`, `userVerdict`
  (accepted | refused | pending), events/components/bytes, model, archetype.
- `reveal`: the claim, and the **mechanism it changes** — one of
  `prompt | gate | spec-requirement | refusal-rule | brief`. A reveal that names no
  mechanism is refused by the journal with a named rule (`loop_unmechanized`); a reveal
  that names a mechanism but lands as prose is a defect.

The corpus is a replay buffer with a reward field, not a diary.

### 2. The lessons delta (policy update)

One headless script, `tasks/lessons.mjs`, folds the corpus since the last delta into a
structured delta: refusal classes ranked by frequency, acceptance trend per archetype and
per model, and each reveal routed to its named mechanism. Landing a lesson **is** a
red-first change to the named mechanism through the existing openspec machinery — a spec
requirement, a gate, a refusal rule, or a prompt — never a prose note. A DECISIONS entry
stays `proposed` until a lessons delta cites it as the diff that lands it. The delta is
checked by `check-spec-contract.mjs`'s discipline: every lesson must name the requirement
it changes and the gate that proves it.

### 3. The dogfooding rollout (interaction)

A rollout pass emits a candidate from a brief, folds it, runs the full gate set, and
**measures** it — events, ops, emitted bytes, fold time, responsive solves at
320/768/1440 — and the measurement is the observation fed to the next proposal, not a
prose description of intent. The factory's own surfaces become the first dogfood:
the template registry gains the golem dock and the read docks (the workspace UI the loop
governs), so the loop is used to build the loop — the agent acts in its own environment
and reads the consequence, which is the Fei-Fei Li move: interaction over static data.

### 4. The planning policy (macro-level RL)

`tasks/state.json` `next[]` stops being writer's taste. The lessons delta proposes an
ordering: highest-signal first — the refusal class firing most, the NOT PROVEN item
blocking the vision chain (`ROADMAP.md` release gates), the gate class with the worst
trend. The user confirms; the ordering is reproducible and recorded, so two sessions
given the same corpus propose the same next slice.

## What this refuses

- **No gradient RL, no fine-tuning, no training runs.** The model is replaceable by
  design; the learning lives in the loop (docs, gates, prompts, ordering), never in the
  weights (Bitter Lesson, applied correctly: the method generalizes across models).
- **No LLM judging LLMs.** The reward is mechanical (gate results, named refusals) plus
  the user's verdict; there is no surrogate reward and no model-evaluates-model leg.
- **No automatic commits or decision promotion.** The delta proposes; the user promotes —
  the existing DECISIONS status vocabulary is unchanged.
- **No prose-only learnings.** A reveal without a named mechanism is refused
  (`loop_unmechanized`); a lesson that lands without a red-first diff is a defect.
- **No new canonical format, no new runtime, no network service, no browser evidence.**
  Everything is headless; visual claims stay the user's (law §9).

## Evidence today

- **FACT:** `tasks/corpus/` contains only `README.md` — zero outcomes recorded;
  GENERATIVE-LOOP.md's NOT PROVEN list states the flywheel has not been observed.
- **FACT:** GENERATIVE-LOOP.md:143 — "a session that generates without reading the corpus
  is guessing" — has no enforcement and nothing to read.
- **FACT:** DECISIONS T40–T44, the investor sync, and the swarm FINDING series all landed
  as prose at `proposed`; none changed a gate, requirement, refusal, or prompt.
- **FACT:** `read-timing`, `read-golem`, and `ts/measure-hot-reload.ts` (landed 2026-08-08)
  print the measurements a reward signal needs; fold 0.7ms / render 1.4ms / solve <1ms are
  headless and deterministic — the environment is queryable at near-zero cost.
- **FACT:** the read series gave the loop its own read of history (VISION §5): accepted and
  rejected proposals, with timing, in canonical format, from day one.
- **INFERENCE:** recording, replaying, and acting on outcomes compounds across sessions;
  prose does not (Sutton). Running output through real gates and measuring it produces
  observations no brief can hand the model (Fei-Fei Li).
- **HYPOTHESIS:** an evidence-driven `next[]` closes more slices per wall-clock hour than
  writer-taste ordering, because the highest-signal failure class is attacked first.

## The falsifiable gate — the exponential test

After **N ≥ 10 corpus records spanning at least two sessions**:

1. Every record carries `userVerdict` (zero `pending`), or the missing verdicts are
   named and counted in the delta.
2. Every refusal class either shrank or has a landed lesson citing the diff that
   addressed it — no class is flat-and-unattributed.
3. Every landed lesson is traceable to a requirement/gate/prompt diff, not prose.
4. Per-archetype acceptance is measurable and the trend is printed by the delta.

If the loop runs 10 cycles and the refusal rate is flat with zero landed lessons, the loop
is decoration — that finding ships as a decision, not a retune (the VISION §10 precedent).

## Open questions

1. Reward weighting: does a user refusal outweigh ten gate-green accepts? Proposed: yes —
   user verdict is primary reward, gate results are shaped reward.
2. Journal scope: reveals journaled automatically at session close (a fold of SESSION.md)
   or by explicit act? Proposed: session close, one file per session, mechanical.
3. Planning policy authority: does the delta rewrite `state.json` `next[]` or propose an
   ordering the user confirms? Proposed: propose — the user confirms.
4. Prompt ownership: `prompts/` has no lane owner (LAUNCH-01); PM-03 allocates, or the
   lessons delta creates `prompts/` as lane 12's file.

## NOT PROVEN

- That the loop improves per-session throughput — measured only after N cycles.
- That `userVerdict` will be filled — the user's act (law §9).
- That evidence-driven planning beats writer-taste ordering — needs two waves to compare.
- The whole flywheel: corpus, delta, rollout, and planning policy are all new; nothing
  exists to measure today.
- Every visual claim (law §9).

## Dependencies

- The read series (closed 2026-08-08) — the measurement surface this loop consumes.
- model-contract (T37) — the executable product truth this loop runs *over*, not instead of.
- PM-03 — lane allocation for `prompts/` and the delta's home file.
- DECISIONS status vocabulary — the delta's output is `proposed` until the user promotes.
