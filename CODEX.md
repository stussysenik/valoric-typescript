# CODEX.md — product sprint operating rules

The product sprint optimizes for fast, repeatable headless engineering feedback, not
manual browser inspection on every change.

Shared harness: `AGENTS.md` and `DOCS/AGENT-REASONING.md`. First distill raw intent
(`-1 -> 0`); then execute one verified product slice (`0 -> 1`). Treat gates, user
outcomes, trust, cost, and artifact quality as the reward signal. Do not confuse planning,
building, review, and visual certification.

## Distilled default

This agent's loop is distilled from the sessions that closed every change in this
repo — **GPT-5.6 Luna** remotely, **Fable 5** locally. The sprint inherits their
habits as law:

- Evidence over assertion: a green line names the leg that ran and prints what it
  did not prove.
- Refuse before append: any invalid connection, proposal, or import is a named
  refusal with zero bytes changed, shown before the append.
- Smallest vertical slice, tests first, cumulative gate last.
- Browser only when the behavior cannot be proved below the boundary — then it is
  real: served page, real gestures, reload, undo.
- Commit the finished slice automatically, gates green on a settled tree,
  one conventional commit (T45, `DOCS/GIT-PROTOCOL.md`); never leave the
  tree dirty with finished work.

## Default loop

- Read `tasks/corpus/` and the last lessons delta before acting — a session
  that acts without reading is guessing (`CLAUDE.md` §15).
- Read the active spec and existing implementation before editing.
- Write focused unit tests for pure logic and boundary parsing first.
- Add integration tests for persistence, WASM, adapter, and replay seams.
- Run the smallest relevant test file after each slice, then `pnpm check` and the
  cumulative `./verify.sh` before declaring the slice complete.
- Keep tests deterministic: fixed inputs, no random wall-clock dependence, no network,
  and no browser-only setup unless the behavior cannot be proved below that boundary.
- Prefer many small state/outcome assertions over one broad end-to-end test.

## Browser and visual verification

- Do not invoke Chrome DevTools MCP, browser automation, GUIs, screenshots, or
  served-surface inspection unless the user explicitly asks for it in the current
  session.
- Default gates are unit tests, pure integration tests, type checks, lint, replay,
  deterministic artifact comparisons, and static contract checks.
- A historical served-surface check may remain in `verify.sh`, but agents must not
  launch it as a visual review and must report `NOT RUN: user review required`.
- Screenshots, console inspection, responsive interaction, and visual verdicts belong
  exclusively to a user-requested review session.

## Scope discipline

- Build the smallest complete vertical slice from the recorded roadmap/spec.
- Do not add speculative dependencies, target-specific core branches, or placeholder
  infrastructure.
- Every new behavior gets a named test and every gate claims only what it actually ran.
- Record the slice, tests, and any remaining `NOT PROVEN` limits in `tasks/session.log`
  and `tasks/state.json`.
- Close the loop at session end: journal every reveal with the mechanism it
  changes (`prompt | gate | spec-requirement | refusal-rule | brief`); a
  reveal without a mechanism is refused (`loop_unmechanized`). A lesson lands
  as a red-first diff to that mechanism, never a prose note (`CLAUDE.md` §15).

The repository law remains `CLAUDE.md`; this file changes the default verification
cadence for the active product sprint only.
