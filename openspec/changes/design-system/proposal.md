# Proposal: design-system — the face earns its tokens

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.2.x — "the face is designed, not styled" (sits beside `canvas`).
> **Depends on:** `canvas` (the first face exists), `ledger` (the fold it renders).
> **Ladder justification:** APP-LADDER rungs 01–03 and the canvas face name the
> design system; no rung is reviewable against CLAUDE.md §9 without it. This change
> exists because the ladder named it.

## Why

The face is served and the user's first verdict is in: "there's no product." The kernel
is real and gated; the face is a `style.css` plus judgment, and `GEMINI.md` — the
instruction any agent building UI must obey — demands a local `DESIGN.md` with design
tokens, and none exists. Face Law (CLAUDE.md §9) binds today: held beside Figma, a
screenshot that reads as a generic web page has failed regardless of green gates.

This is also where the product's core claim about power becomes visible: the whole
architecture exists so that **power lives in the document and simplicity lives in the
surface** — a child should be able to drive an AWS-grade system because every hard
decision was already made and gated below the surface. That is the design principle,
and it is a *gate*, not a slogan: nothing in the face is invented at render time.

## What Changes

- **`DESIGN.md`** — the design system, in the tree, read before any UI task:
  token scales (color, type, spacing, radius, motion), the component inventory, and
  every component's named interaction states.
- **Tokens as document data.** A `theme:` node in the log holds the parametric token
  map (`UI = f(theme, document)`, PRODUCT-FULL #13). Switching theme is an op:
  journaled, undoable, replayable — not a CSS swap.
- **The surface consumes tokens, never literals.** A grep gate proves no surface
  hardcodes a color, size, or radius.
- **Interaction states are named** (hover, selected, dragging, pressed, disabled) and
  ephemeral view state — never document state.

## What This Change Does Not Do

- **No new verbs.** Point, wire, motion stay the only three.
- **No new document kinds beyond tokens.** No component library as code; the
  inventory is a named list, the components stay emissions of the document.
- **No CSS framework.** Tokens, no hand-maintained stylesheets (UnoCSS/Tachyons
  discipline, PRODUCT-FULL #13).
- **No visual self-certification.** The user judges the face; that judgment is a
  `REVIEW` sitting, never a green gate.

## Success criteria

- `DESIGN.md` exists, states token scales + component inventory + interaction states,
  and is the first file a UI task reads (it is named in this change's spec).
- A theme node folds, themes switch as undoable ops, and `replay(shuffle) == replay`
  holds with tokens in the log.
- A grep gate fails on any hex/`px`/radius literal outside the token seam.
- The user looks at the served canvas and says the face is *designed* — or the review
  names what is not. Either verdict is a `REVIEW` line in `tasks/session.log`.

## Open questions for the user

- **Where tokens live.** Recommendation: a `theme:` node in the log, parametric maps
  as fields — the same positive-space data the rest of the document uses.
  *Confidence 0.85.*
- **`DESIGN.md` scope.** One file, scales + inventory + states, no prose about the
  philosophy beyond the one principle above. *Confidence 0.8.*
- **First palette.** Recommendation: neutral base + one accent, dark-first,
  measured against the Figma bar (§9). *Confidence 0.7 — this is a user act.*
