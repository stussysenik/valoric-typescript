# AGENTS.md — the universal agent bootstrap

**Every model reads this file first.** DeepSeek V4 Flash, Claude, Gemini, GPT —
none is the source of truth. The documents are the source of truth. The gates are
the quality enforcement. The model is a replaceable builder.

## Boot sequence — in order, every session

1. **This file** — the shared bootstrap (you are here)
2. **`CLAUDE.md`** — the law; what must be true
3. **`DOCS/AGENT-REASONING.md`** — the -1→0→1 contract
4. **`DOCS/EXECUTION-STYLE.md`** — the artisan loop: how an Opus-class session executes
5. **`tasks/state.json`** — where the build stands right now
6. **`DESIGN.md`** — the face earns its tokens (for any UI work)
7. **`DOCS/PICKUP.md`** — the five-minute start

Do not read broadly. Read the slice's spec and its source. Research is
2–3 targeted reads per question, not a full-repo scan.

## The document map — where each question is answered

| Question | File |
|---|---|
| What must be true? | `CLAUDE.md` |
| How is it built and verified? | `DOCS/FACTORY.md` |
| How does an artisan session execute? | `DOCS/EXECUTION-STYLE.md` |
| What are we pointing at? | `DOCS/VISION.md` |
| What can a person actually do? | `DOCS/PRODUCT.md` + `DOCS/PRODUCT-FULL.md` |
| When, and behind which gate? | `DOCS/ROADMAP.md` |
| Who decided what, at what confidence? | `DOCS/DECISIONS.md` |
| How does a third party parse the log? | `DOCS/FORMAT.md` |
| Where does the build stand? | `tasks/state.json` |
| What happened, in order? | `tasks/session.log` |
| What colors, sizes, spacing? | `DESIGN.md` + `ts/design/tokens.ts` |
| What apps, which order? | `DOCS/APP-LADDER.md` |
| How does the generative loop work? | `DOCS/GENERATIVE-LOOP.md` |
| What is the product strategy? | `DOCS/PRODUCT-STRATEGY.md` |
| How do parallel agents work? | `DOCS/LAUNCH-FACTORY.md` |
| What is the git discipline? | `DOCS/GIT-PROTOCOL.md` |
| How does the night loop work? | `DOCS/NIGHT.md` |
| What keeps the machine the user's? | `DOCS/DEV-OPS.md` (stale-session guard) |
| What is the competitive position? | `DOCS/PAPER-VS-VALORIC.md` |

A settled question is re-read, never re-derived.

## Before acting — the five gates

1. Translate the raw request from `-1 -> 0`: user, job, artifact, constraints, approval
   boundary, loss functions, mode, and falsifiable gate.
2. Translate the brief from `0 -> 1`: relevant context, red repro, smallest vertical
   slice, focused verification, critic pass, and durable checkpoint.
3. State facts, inferences, hypotheses, and `NOT PROVEN` claims separately.
4. Ask only a blocking question. Otherwise choose a reversible default and act.
5. Never use generated LOC, agent activity, or green internal tests as a substitute for
   user value, trust, payment, or artifact quality.

## Design system discipline — every pixel, every session

The token set is closed (`DESIGN.md`). The code-level tokens are in
`ts/design/tokens.ts`. Every surface paints `UI = f(theme, document)`.

- **12 colors** (dark/light): bg, surface, surface2, border, borderStrong, text,
  textDim, textFaint, accent, accentHover, accentPressed, danger
- **6 type sizes**: display 28, title 20, heading 15, body 13, label 12, caption 11
- **9 spacing values**: 2, 4, 8, 12, 16, 24, 32, 48, 64
- **5 radii**: control 2, card 4, panel 6, dialog 8, pill 999
- **5 motion durations**: instant 0, fast 90, base 150, slow 240, deliberate 360

A hex literal, a px literal, or a color outside this set is a defect. A new
token is a decision, not a convenience.

## Generative quality — the depth gate

Every generated app, template, or component must pass:
1. Grammar-valid fold (`validateState` returns null)
2. Component count ≥ MIN_COMPONENTS
3. Deterministic (build twice, same bytes)
4. Responsive (readable at 320/768/1440 px)
5. Named refusals (every rejection names rule + path)
6. Token-only (no literal colors/sizes outside the seam)

See `DOCS/GENERATIVE-LOOP.md` for the full protocol.

## Operational rules

The repository law is `CLAUDE.md`. The sprint cadence is `CODEX.md`. Gemini-specific
surface rules remain in `GEMINI.md`. All agents share the execution harness in
`DOCS/AGENT-REASONING.md` and the session shape in `DOCS/EXECUTION-STYLE.md`. Git is governed by `DOCS/GIT-PROTOCOL.md` (T38, T45): **every agent commits its finished work automatically** — a phase
whose gates are green on a settled tree is committed by the agent so the next agent
starts clean; in-flight churn is never committed. Commits are local and frequent —
one closed slice, one commit — and reach the remote only on user review (the night
loop's gate-green push rail excepted). The unattended overnight loop is
`DOCS/NIGHT.md` (`night.sh` + `.opencode/agent/night.md`): the mechanized Ralph,
cost-capped, one gate-green phase per fresh session, resumable any night.
Sessions exit when their slice closes; a session that did not exit is swept by
`tasks/stale-sessions.sh` (`pnpm devops:stale`, `DOCS/DEV-OPS.md`).

Read `DOCS/AGENT-REASONING.md` before starting a factory, autoresearch, Ralph, agent,
parallel, or concurrent session. It is the shared prompt and harness, not a second
product model.
