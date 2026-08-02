# Proposal: verbs — wiring and motion join pointing

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.3.0 — "three verbs" (`DOCS/ROADMAP.md`).
> **Depends on:** `canvas` closed and gate-green. T6 (four layers, downward only).

## Why

This is the release where the product claim in `CLAUDE.md` §1 becomes falsifiable
instead of aspirational: **an edit made in any of the three verbs is the same event on
the same document, and the other two see it immediately.**

Figma, Origami, and Framer are three products because each built its own document. The
test of whether we avoided that is not that three panels exist — it is that **there is
no code between them**. So the gate here is unusual and deliberately hostile: a grep
test that proves the *absence* of a bridge, a sync call, and an export step anywhere in
the call graph. A feature that needs one to work is, by the law, not built.

## What Changes

Two more panels over the same log. No new core subsystem.

- **Wiring.** The user connects one path's field to another path's field. The connection
  is ordinary document data — a path carrying `from` and `to` — appended by the same
  `Set` events a drag uses. The fold gains no special case.
- **Motion.** The user describes motion over the document: a path carrying a start
  value, an end value, and a duration. Also ordinary document data, also `Set` events.
- **One fold, three readers.** Each panel reads the fields it understands from the same
  `fold(events)` result and ignores the rest. A wiring edit changes the canvas because
  they are reading the same value, not because anything notified anything.
- **The absence gate.** A test asserts that no module under `ts/` or `core/` exports or
  imports anything named `bridge`, `sync`, `export`, `serialize-to`, `adapter`, or
  `subscribe-to-panel`, and that no panel imports another panel.

## What This Change Does Not Do

- **No expression trees.** Wiring edges and motion curves are flat document data at this
  release. Generalizing them into a typed expression IR is v0.4.0's job, and v0.4.0 must
  do it **without breaking this format**. That constraint is the point of the ordering:
  the IR has to earn its way in against data that already works.
- **No easing authoring, no timeline scrubbing.** Refused by name (`DOCS/PRODUCT.md`).
- **No evaluation of wiring at runtime.** A wire is recorded and displayed; propagating
  a value through it is v0.4.0.
- **No model, no emit, no server.**

## Success criteria

- An op written by the wiring panel is visible in the canvas panel and the motion panel
  within the same fold, with no call between the panels.
- The absence gate passes: no bridge module, no sync call, no export step.
- Undo crosses verbs — an undo after a wiring edit and a drag reverses them in log
  order, because there is one log.

## Open questions for the user

- **What a wire means when its endpoints disagree in type.** Recommendation: at v0.3.0 a
  wire is a *recorded relation*, not an evaluated one, so the question is deferred to
  v0.4.0 where the grammar can answer it properly. *Confidence 0.85.*
- **Whether motion needs a clock cell now.** Recommendation: no. Record duration and
  endpoints; the clock becomes an expression input at v0.4.0 (`VISION.md` §3).
  *Confidence 0.9.*
- **Panel layout.** Three panels in one window, or one panel with a verb switch. This is
  a face decision and belongs to the user. *No recommendation — `REVIEW` sitting.*
