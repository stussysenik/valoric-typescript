# Proposal: model-contract

## Verdict

The strongest objection is that Valoric is currently proving the machinery around a
factory faster than it is proving that a real person can finish useful work with it.
DeepSeek V4 Flash is not the root problem. A model cannot rescue an underspecified
wedge, a tape-backed generation path, or a surface that asks the user to understand
the IR.

## Why

The product needs a durable contract for model-assisted building. The current law says
the model proposes and the grammar disposes, but it does not yet specify the model's
actual job, the user-visible loop, the proposal packet, the approval boundary, or the
quality and economics gates. That leaves a model free to produce plausible but shallow
work and lets internal activity look like product progress.

## Product decision being proposed

For model-assisted building, this change is the **only executable product specification**.
Future implementation tasks, provider prompts, evaluation reports, and model instructions
MUST point here. `CLAUDE.md` remains repository law; `DOCS/AGENT-REASONING.md` remains
the execution protocol; vision and comparison documents are context only. If another
document conflicts with this change, stop and update the decision before building.

The first wedge is **brief to a runnable, editable, publishable small web artifact**.
The named user is a solo creator or small production team who needs a landing page,
interactive demo, portfolio, or small internal tool finished faster than a handoff
between design, code, and motion tools allows.

The model is a bounded proposal worker, not an autonomous builder:

`brief -> inspect source/head -> propose typed change -> validate -> human review -> accept/refuse -> preview/publish`

The model must work in small stages and show its work in the document. It must not
invent a second schema, silently mutate files, publish, spend uncapped budget, or claim
quality it did not test.

## What this changes

- Defines a user-facing work order and model session contract.
- Separates model commentary from canonical document operations.
- Replaces the narrow prompt-to-numeric-IR demo as the primary product test with a
  natural-language brief that produces a useful artifact through staged proposals.
- Requires a real-provider evaluation against a frozen corpus, with the tape retained
  only as a deterministic offline fallback.
- Adds artifact-quality, return-to-review, cost, and refusal-repair gates beside core
  grammar gates.
- Makes `NOT PROVEN` explicit for live model quality, user value, visual quality,
  payment, and production-media breadth.

## What this refuses

- No claim that a named model is aligned because it is newer, larger, or faster.
- No single giant prompt-to-app call as the product contract.
- No generated LOC target as a proxy for user value.
- No autonomous acceptance, publish, external side effect, or uncapped retries.
- No model-generated canonical state, prose, JSX, CSS, or executable code in the log.
- No expansion into media stages, sixteen venues, or a generic project-management
  surface before this wedge has repeat usage and a paid value event.

## Evidence today

- **FACT:** `apps/media-factory/roundtrip.ts` explicitly says live-model generation is
  not proven and uses a frozen tape.
- **FACT:** `openspec/changes/rung-08` constrains prompts to a numeric IR with at most
  one wire and one motion.
- **FACT:** the repository has no deployed product, first real patient, or payment
  evidence recorded in `DOCS/LAUNCH-01.md` and `DOCS/PAPER-VS-VALORIC.md`.
- **INFERENCE:** the current build queue is over-weighted toward platform breadth and
  under-weighted toward validating a painful user job.
- **HYPOTHESIS:** staged typed proposals can make a real brief materially faster to
  finish while preserving trust.
- **NOT PROVEN:** model quality, artifact quality, retention, willingness to pay, or
  gross margin.
