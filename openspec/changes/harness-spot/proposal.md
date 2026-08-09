# Proposal: harness-spot — the agentic infrastructure as a sellable spot

## Verdict

The strongest objection to selling the harness is that the harness has no front door. The
machinery exists — `tasks/factory.ts`, `tasks/*.mjs`, `verify.sh`, `night.sh`, the
four-role loop (`DOCS/FACTORY.md`), the mode contracts (`tasks/modes.ts`) — but every
piece is shaped to build Valoric, and none is shaped to be entered by an outside user
with their own API keys. A user who brings their own inference has no surface where an
utterance becomes a named intent, no process log to inspect, and no stage delivery to
hold. Selling a loop nobody can enter is selling a door that opens onto a wall.

## The claim

A user on the harness reaches a **verified stage delivery** — stage assets plus a gate
report that prints what it did not prove — and every utterance they make maps to a named
intent or a named refusal. If any utterance produces behavior outside the named intent
vocabulary, or a delivery lands without its gate report, the claim is false and the
feature is not built.

This extends the document claim (CLAUDE.md §1: an edit made in any of the three verbs is
the same event on the same document) with a fourth verb: **talk**. The NLPCLI is not a
second model — it is a boundary parser (CLAUDE.md §4) that maps natural language onto the
existing verb vocabulary (`verify`, `deliver`, `review`, `promote`) or refuses by name.
No freeform behavior.

## Why now

- The vision lock already names the consumers: "GUI, CLI, agent, native host, browser
  host, and generated output consume projections of the same folded state"
  (VISION-LOCK.md, user-promoted 2026-08-09). The CLI and the agent are locked product
  surface; only the seam is missing.
- The expectation contracts already exist: `tasks/modes.ts` declares purpose, loss,
  writes, and stop for plan/build/autoresearch/ralph/agent/parallel/concurrent. "Modes
  show the expectations" is law, not a plan.
- The learning loop is specced (`openspec/changes/agentic-loop/`, T46) and waits on the
  user's promotion; the harness product consumes the corpus reward once it lands — it
  does not require it.
- The sibling Haxe tree (wave 4) proves the rhythm the harness must sell: small verified
  swaps, attended gates, user acts at every boundary. The harness product is built the
  same way it is sold — slice by slice, gate by gate.

## Scope

Slice 1 (this change): the NLPCLI wedge over existing machinery — a closed-vocabulary
intent parser, an append-only process log, the mode contract, and dispatch onto existing
verbs. It adds a seam, not a phase, and touches no document behavior.

Out of scope: pricing, the NL/LLM boundary, the recipes registry, the stage-delivery
pack, and the BYO-key seam — named as sequenced follow-on deltas in `design.md`.

## Refusals (stable names)

- `intents_unknown` — utterance outside the closed vocabulary.
- `intents_ambiguous` — utterance underspecified; one clarifying question, no action.
- `log_readonly` — attempted rewrite of an existing process-log entry.
- `mode_unknown` — session opened with an undeclared mode.

## Dependencies

- `tasks/modes.ts` (read): the mode profiles are the expectation contracts.
- `tasks/factory.ts`, `verify.sh`, `night.sh` (read/dispatch): the verbs the intents
  map onto.
- `agentic-loop` T46 promotion (user act): unblocks corpus rewards; not required for
  slice 1.

## Open decisions (the user's one-way doors)

- **Pricing.** BYO keys leaves no token margin; the open repo leaves no code sale.
  Recommendation: the NLPCLI is the free funnel; the spot-in-the-harness sells per
  verified stage delivery — the invoice prints only where the gate printed. NOT PROVEN
  until the rung-04 first patient (2026-08-11) completes the value event twice
  (model-contract 7.1 economics).
- **Design-tree seeding.** The first recipes are the ladder rungs; the tree grows from
  outcomes (CLAUDE.md §15). No separate designer-team act is required before slice 1.

## NOT PROVEN

- Pricing economics — per-verified-stage value is unmeasured until the first patient
  repeats the value event (model-contract 7.1 ledger).
- Freeform utterance understanding — slice 1 is a closed grammar; natural-language
  parsing is a follow-on delta and stays NOT PROVEN.
- Design-tree completeness — "every UI class has a tree path or a named refusal" is NOT
  PROVEN until the recipes registry exists and the first unseeded class refuses by name.
- Visual final confirm — the NLPCLI delivers stage assets and gate reports; the face is
  judged by the user (Face Law §9). No visual gate is ever self-certified.
