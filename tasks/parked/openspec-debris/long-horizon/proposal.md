# Proposal: long-horizon

> Status: proposed 2026-08-09.
> Goal: turn Valoric into a Product Hunt launchable love letter to frontend work.
> This is a planning change. It does not authorize implementation by itself.

## Strongest objection

The product can become a beautiful tour of an intermediate representation that no
frontend developer needs. More targets, more panels, and more generated files do not
prove a user can finish a useful artifact faster. The first falsifier is therefore not
component count or generated LOC. It is whether a developer can describe or import a
small interface, understand the representation, make one meaningful edit, choose a
reasonable output, and publish a result without a handoff.

## User and job

The named first user is a frontend developer, designer who codes, or small product team
that repeatedly turns visual intent into a working web interface. Their job is to move
between design, behavior, motion, and implementation without losing the shared model or
rewriting the same UI for every target.

## Product thesis

Valoric is a local-first frontend workbench where one typed document can be viewed as a
visual composition, a structural representation, a behavior graph, a motion timeline,
and a selected implementation output. A bounded model proposes changes. The grammar
disposes of invalid changes. The user remains in control of acceptance and publish.

## The smallest launchable loop

`brief or import -> inspect representations -> edit -> choose output -> preview -> publish -> reopen`

The existing `launch-loop` change owns the typed journey. This horizon adds the public
demo and the workbench surfaces that make the journey understandable to a frontend user.

## Planned child changes

1. `launch-demo`: package one polished, shareable, Product Hunt-ready proof of the loop.
2. `representation-workbench`: make Design, Logic, Motion, Inspector, Layers, History,
   and Code projections legible and visibly derived from one document.
3. `generator-targets`: let the user select a bounded JavaScript/TypeScript output
   target and prove the selected output remains a projection, not a second model.

## What this refuses

- No feature-parity race with Figma, Framer, Lovable, v0, Penpot, Origami, or GSAP.
- No blank-canvas product before derivation from a template, import, or brief.
- No autonomous model mutation, raw code execution, silent import loss, or uncapped spend.
- No target-specific branches in `core/` and no canonical schema per output language.
- No public launch claim based on screenshots, generated LOC, or green internal tests alone.
- No analytics or payment infrastructure before the value event and privacy boundary are
  specified by a child change.

## Dependencies

- `product-horizon`: existing platform direction and target-blind document law.
- `launch-loop`: typed prompt/import to publish/reopen journey.
- `model-contract`: staged proposals, approval, refusal, provider, and economics law.
- `templates`: derivation sources for the first public artifacts.
- `design-system`: closed token vocabulary and component rules.

## Open questions

- Which single launch artifact is the canonical Product Hunt story: landing page, small
  tool, portfolio, or motion showcase? Default: a small interactive landing page with one
  visible behavior because it demonstrates structure, behavior, responsive layout, and
  publish with the least domain baggage.
- Is the first public demo anonymous and local-only, or does it persist a shareable
  artifact? Default: anonymous local-first demo plus deterministic downloadable artifact;
  hosted persistence is deferred.
- Which output targets receive first-class polish? Default: React/TSX first, vanilla
  TypeScript second, Svelte and Vue as registered comparison targets.

## NOT PROVEN

- Product Hunt conversion, retention, willingness to pay, and provider gross margin.
- That the representation model is understandable without documentation.
- That output choice saves time compared with hand-editing one target.
- Visual quality at the Face Law bar until the user reviews a served build.
- Production-grade live provider quality; tape evidence remains offline evidence only.
