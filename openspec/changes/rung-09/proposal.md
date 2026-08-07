# Proposal: rung-09 — constraint-layout form, layout as document law

> **Status:** proposed 2026-08-07 — spec + tasks below (spec-only lane; the
> build is a later lane — MANIFEST lane 10).
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — November: "Rungs
> 09–12 firsts".
> **Language:** TypeScript + Rust — T1 agreed. The constraint node is
> document data (T14, T30), so it touches the grammar (Rust → WASM); the
> solver is a pure read beside it. Every other surface reads the solved
> projection.
> **Depends on:** expr (closed — expression trees as document data, T10:
> layout rules are pure trees over the document), canvas (closed — the scene
> renderer whose geometry the solver must replace at the seam), merge
> (closed — T12 LWW: constraints are ordinary ops and converge like any
> event), emit-react (closed — the first projection target), T14 (proposed —
> responsive by construction: layout belongs to the IR), T30 (proposed —
> every format is a projection, never storage), T28 (proposed — the
> constraint-solver prototype is a named R&D question in the Clojure lab;
> proven ideas land as Rust/TS).

## Why

The ladder gate line for rung 09 is the contract: **"layout solved
deterministically per projection; constraint refusals named."** T14 says
fixed coordinates remain valid document data but are not sufficient; VISION-A4
names the doctrine: **the matrices — layout is solved, a few constraint types
(equal, proportional, padding, min/max) as sparse linear systems per
projection; constraints are events; the solver is cold; matrices are derived.**

The falsifiable claim: **a document declares constraints over its boxes
(equal, proportional, min/max — the ladder's set); every projection of it —
the face at any size, the emitted app, the published artifact — solves the
same layout deterministically (same document + same projection size = same
solved geometry, every time); a constraint outside the closed set, or a
system with no solution, is refused by name with zero bytes; and the log
carries constraint events only — solved geometry is derived, never stored.**

This is rung 08's "agent builds an app" promise carried to the layout verb:
a proposal can now write *laws*, not just coordinates. And it is T14's
responsive-by-construction made mechanical: the same document yields
phone/tablet/desktop geometry from one solve, so a "responsive pass" is a
second drawing of the document — refused.

## Strongest objection

T14 says fixed coordinates remain valid document data but are not
sufficient — yet fixed coordinates are the only layout the tree has. Every
projection of a document (the face at any size, the emitted app, the
published artifact) re-derives geometry by hand. Until constraints are
document data and a cold solver derives every projection deterministically
with named refusals, layout is a drawing, not document law — and the
ladder's gate line ("layout solved deterministically per projection;
constraint refusals named") is a sentence.

## What it refuses

- **Constraint kinds outside the closed set.** The ladder's set is equal,
  proportional, min/max; VISION-A4 additionally names padding (and, on the
  far horizon, align/distribute). A kind the solver does not know — a
  spring, a physics joint, a tween-as-constraint — is refused by name
  (`rung09_constraint_kind`) and byte-neutral. The ladder wins; the longer
  list is `NOT BUILT` and said so.
- **Solved geometry in the log.** A resolved x/y/w/h written as events is a
  second definition of the document (T30) and a merge hazard (T12). Matrices
  are derived: the log holds constraint events only, and a write of derived
  geometry is refused (`rung09_solved_geometry`).
- **An unsolvable system.** A projection whose matrix has no solution
  (over-constrained: equal width on siblings that must also be min-bound
  against each other) refuses by name (`rung09_layout_unsolvable`). The
  document stays valid and replayable; the projection reports the refusal.
  The log never silently drops a constraint.
- **Physics in the document.** Constraints are static layout law, never
  simulation. Motion stays the closed easing set (rung-03's `expr/clock`
  law); an animated constraint is refused (`rung09_physics`).
- **A solver that mutates.** The solver is cold (VISION-A4): it reads the
  folded state and returns geometry; it never journals. A solver-driven
  write would be the mutation the cold/hot law forbids.
- **A second model of the document.** The solver reads the folded state
  through the typed seam, like every projection; it holds no parallel
  document and no hidden layout tree.
- **CSS as the layout law.** An emitted target's CSS is a projection of the
  solved geometry (T30), never the definition; determinism belongs to the
  solve, not to the browser.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-09.ts` fails red
before the rung's code lands, then proves: constraint declarations fold to
grammar-valid state; the solver is deterministic — same document + same
projection size solves to the same geometry twice, byte-identical; different
projection sizes (phone/tablet/desktop, T14) solve to different geometry
from the same document; a kind outside the closed set is refused by name and
byte-neutral; an unsolvable system is refused by name and the document still
replays; the log carries constraint events and no derived geometry; reload
replays byte-identically and boots clean (T23).

The browser mount is not self-certified: the session serves the app and
probes it in a real browser, records the probe as evidence, and prints
`NOT PROVEN` where unproven (`CLAUDE.md` §5). The face verdict is the user's.

## Open questions

1. **Where the solver lives.** VISION-A4 makes the solver cold, not its
   home. Recommendation: core Rust — T1's one-implementation argument
   (deterministic across native and wasm32, one solver, no second model);
   the Clojure lab's constraint-solver prototype (T28) is the R&D venue, and
   proven ideas land in the ship as Rust/TS. Confidence 0.8.
2. **The rung's closed set.** The ladder names equal/proportional/min-max;
   VISION-A4 names padding and names align/distribute at the horizon.
   Recommendation: the ladder's three kinds for the rung, with padding
   admitted if the solver's tests stay deterministic without extra laws —
   the rest `NOT BUILT`. Confidence 0.8.
3. **Under-determined systems.** A constraint that leaves a degree of
   freedom (equal widths, no size) must still answer deterministically.
   Recommendation: named defaults chosen once and documented (the
   face's box law), so a matrix with no solution is a refusal, not an
   accident of order. Confidence 0.7.
4. **Interaction with the theme node.** design-system's `theme:` node
   (proposed) carries spacing tokens; constraints may name them.
   Recommendation: the rung does not require it — a constraint names boxes,
   not tokens; token wiring is design-system's slice (lane 03). Confidence 0.9.

## What closes it

1. `openspec/changes/rung-09/` ships proposal + spec + tasks (this lane).
2. `apps/rung-09/` ships: a constraint-declaring document, the solved
   projections at three sizes, refusal list, host page, gate leg (the build
   is a later lane — the spec freezes the contract first).
3. `ts/test-rung-09.ts` is the red-first gate; the solve is deterministic
   under node.
4. The rung leg is delivered to PM-01, who wires it into `verify.sh`
   (PROTOCOL §3) with `PROVED: rung 09 —` quoted; the browser probe is
   session evidence and the verdict stays the user's (Face Law).
