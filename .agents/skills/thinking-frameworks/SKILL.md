---
name: thinking-frameworks
description: Apply the decision framework canon (Farnam Street / Shane Parrish: inversion, second-order thinking, premortem, expected value, regret minimization, opportunity cost, calibrated confidence, first principles) plus the recency read (rules vs information vs stale information) to any technical or product decision. Use when weighing options, before a DECISIONS entry, when a one-way door is approached, when asked "what do you think", when grilling a plan, or when the staleness of a fact matters. The mechanics are gated in ts/thinking/decide.ts and exposed as the thinking-decision MCP tools.
---

# Thinking frameworks — thesis, falsifier, confidence

Every decision in this tree is a thesis with a confidence, not a verdict. The
status quo is a hypothesis: re-read, never re-derived, re-testable by its
named falsifier, never reopened by taste (CLAUDE.md §17).

## The frameworks (the Farnam Street canon, mechanized)

| Framework | The question it answers | Tool |
|---|---|---|
| Inversion | What would guarantee failure — and what refuses it? | `decide.inversion` |
| Second-order thinking | The consequence of the consequence, named | `decide.second_order` |
| Premortem | The decision already failed — why? | `decide.premortem` |
| Expected value | Integer-math EV across outcomes, verdict pursue/skip/test | `decide.ev` |
| Regret minimization | Which act do you wish you had taken, at eighty | `decide.regret` |
| Opportunity cost | What does this spend, in days, off the next ten changes | `decide.opportunity` |
| Calibrated confidence | A claim, a P(0-100), the evidence, the updates | `decide.calibrate` |
| First principles | Decompose to fundamentals, rebuild the claim | `decide.first_principles` |
| Recency read | Rules never decay; information has a half-life | `decide.recency` |

## The recency read — the epistemic hygiene rule

Before relying on anything a session or doc said:

1. **Rules** (law, gates, D/T-numbers): never decay. Re-read, never re-derive.
2. **Information** (measurements, statuses, tool availability): decays. If a
   fact is past its half-life, it is not evidence — it is a claim to re-prove.
3. **A verdict with no gate and no user act is a guess** (CLAUDE.md §17).

When in doubt, `decide.recency` the facts with today's date explicit.

## Workflow

1. **State the decision** as one sentence: what is being chosen, reversibility
   (reversible | one-way), stakes, calibrated confidence 0-100, assumptions,
   alternatives. Run `parseDecision` shape mentally or via any tool — a
   decision that cannot be stated is not a decision.
2. **Falsify before you choose**: `decide.inversion` then `decide.premortem`
   — if the safeguards cannot be named, the decision is not ready.
3. **Price it**: `decide.opportunity` (the velocity moat, §10) and
   `decide.ev` when outcomes are countable.
4. **Commit to a confidence**: `decide.calibrate` — the updates that would
   move the probability are the decision's falsifier.
5. **Land it**: the DECISIONS entry cites the frameworks used and the
   falsifier; a decision without a falsifier stays `proposed`.

## Repo integration

- The mechanics are `ts/thinking/decide.ts` (pure, deterministic, gated by
  `ts/thinking/test-decide.ts` — 13 tests, no wall-clock, no network).
- The transport is the `thinking-decision` MCP server
  (`mcp/thinking-decision/server.ts`, registered in
  `.opencode/opencode.json`) — every framework is one tool call.
- A skill invoked without its gate is decoration; run the test file when the
  library changes, and wire the leg through PM-01.

## Refusals (named, zero bytes)

- `thinking_empty_statement` — no decision, no framework.
- `thinking_confidence_out_of_range` — confidence must be an integer 0-100.
- `thinking_bad_reversibility` — reversible or one-way, nothing else.
- `thinking_ev_probability_sum` — EV rows must sum to exactly 100.

## Sources

Shane Parrish, *Clear Thinking* and *The Great Mental Models* (Farnam
Street); Annie Duke, *Thinking in Bets*; Kahneman, *Thinking, Fast and Slow*;
Charlie Munger's decision checklist. The canonical of this repo is §17 and
the gate — the books are the origin, never an override.
