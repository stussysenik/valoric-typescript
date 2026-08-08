# Proposal: templates

## Verdict

The strongest objection to the depth guarantee is that it has no first instance.
`DOCS/LAUNCH-01.md` promises 500–2,000 LOC of emitted TSX from a gated template,
yet no `templates/` directory exists, no lane owns one, and every creation still
derives from a blank log. The launch's compounding engine is a contract without a
single template.

## Why

`CLAUDE.md` §12 makes derivation the law: every creation derives from a template,
an import, or a remix — never a blank slate. A template is the pre-solved
knowledge (component trees, token systems, layout, motion presets), and each
template must be "a gated document born from a rung". The tree has twelve closed
rungs (01–12), each a real project folder with a green gate, but nothing packages
a rung's document as a reusable, gated starting point. The first templates close
that gap: a `templates/` registry of documents, each with a depth gate that proves
fold-valid, derived, deep, deterministic, and fully named — the first instance of
the depth guarantee.

## What this changes

- Adds a `templates/` registry: typed template records, each a canonical document
  (log events) born from a closed rung, derivation journaled in the document
  itself (`meta/template/<id>` node, `CLAUDE.md` §12 — the lineage rides in the
  log like any other fact).
- Adds the depth gate (`templates/gate.ts`): every template folds grammar-valid,
  emits ≥ `MIN_COMPONENTS` components, records its ladder coverage (structure,
  content, design system, style, motion), emits byte-deterministically, and
  carries zero unnamed refusals.
- Ships the first three templates, one per verb family: `landing` (born rung-01,
  point), `tool` (born rung-02, wire), `hero` (born rung-03, motion).

## What this refuses

- No template without a `meta/version` node (rung-10 law: version is document
  data, never caller data) — `template_missing_version`.
- No template whose fold fails `validateState` — `template_folds_invalid`.
- No template without its lineage node (a blank slate is a refusal, §12) —
  `template_not_derived`.
- No template below the depth floor — `template_below_depth`.
- No template whose emit is not byte-deterministic — `template_deterministic_drift`.
- No template that enters the registry unregistered — `template_not_registered`.
- No refusal without a name anywhere in the gate — `template_unnamed_refusal`.

## Evidence today

- **FACT:** `DOCS/LAUNCH-01.md` lists "First ten templates ship with the day pass"
  as `NOT PROVEN` — "no template library exists — `templates/` is not in the tree".
- **FACT:** the same document names templates "the launch's compounding engine and
  the widest gap in this packet", and "the only line on this board with no lane of
  its own yet".
- **FACT:** every rung document in `apps/rung-01..12/` builds its log from
  `LogEngine` gestures with integer fields only; the IR refuses text
  (`ts/adapters/markup/read.ts:251` — "text nodes are not representable").
- **INFERENCE:** templates must live in the numeric IR like every other document;
  a template that needed a new field type would be a grammar decision first.
- **HYPOTHESIS:** three templates born from rungs 01–03, gated on the depth
  contract, make the tenth-template promise a packaging task instead of a design
  question.

## Open questions

1. Template count and cadence: the day-pass promise is ten; this change ships
   three and defines the gate every further template must pass (proposed answer:
   ship as count grows, gate unchanged — confidence 0.8).
2. Text: landing and marketing templates want headlines the IR cannot carry.
   Text-in-document is a grammar decision with its own change; until it lands,
   templates express content as integer data rendered through display
   expressions, and the text gap stays `NOT PROVEN` (confidence 0.6).
3. Generation from templates (template + prompt → deeper artifact) belongs to the
   model-contract wedge; this change proves the substrate, not the generator
   (confidence 0.9).

## What closes it

All tasks in `tasks.md` green on their headless gates: the registry, the depth
gate, and the first three templates fold valid, derive from their rungs, emit at
or above the depth floor, and re-emit byte-identically. `NOT PROVEN` after close:
text content, the tenth template, generation depth beyond a single template's
emitted tree, and every visual verdict (the user's).

## NOT PROVEN

Visual quality of any template's emitted surface (Face Law — the user judges).
Text-in-document. The 500–2,000 LOC depth claim: the gate proves component count
and emitted LOC per template and records them; the thousand-LOC class is reached
by generation from templates, which is model-contract's wedge, not this change's.
