# Proposal: venues — rungs 13–16, the same method past the ladder

> **Status:** proposed 2026-08-07.
> **Release:** post-ladder — each venue opens only after the rung that
> names it is green (DOCS/APP-LADDER.md "Venues that open after the ladder").
> **Language:** TypeScript + Rust — T1 agreed. Emitted targets are data the
> document writes, never a new toolchain language.
> **Depends on:** the ladder rungs 01–12 (APP-LADDER), the import lanes, the
> emit lanes, the publish seam. Nothing else.

## Why

The ladder's method is "no features, only full round trips" (APP-LADDER
status line). The venues are the same method pointed at four domains the
product claim must survive: an OS surface, a geometry profession, a
rendered artifact, and physical embodiment. The falsifiable claim is one
line, unchanged from rung 01 (CLAUDE.md §1): **an edit made in any verb is
the same event on the same document, and every other view sees it** — a
venue is a view. If a venue needs a bridge, a sync, or a second model of
the document, it is not built; it is named and refused.

The ladder is the backlog (APP-LADDER Rules): no openspec change exists
unless it is a rung or a rung named it. This change is the specification
for the four venue rungs — written now, implemented after rung 12 is
green, so the contract exists before the build and the build lanes have a
document to verify against, not a wish.

## The strongest objection

The venues are a breadth trap: four domains of tooling with no first
patient is exactly the "breadth across venues hides the absence of one
paying wedge" failure this repo refuses. The only thing that keeps these
rungs honest is the precondition law — no venue opens before its rung is
green, and hardware never opens before a freeze suite that is a property
test, never a date. A venue contract without that gate is a roadmap with
a title.

## NOT PROVEN

No venue has a user, an artifact, or a payment event. The intent surface,
the CAD viewport, the rendered storefront, and the physical embodiment
are each `NOT PROVEN` until its build lane is green and a named user
verdicts the surface; hardware additionally stays `NOT PROVEN` until the
freeze suite passes. This change closes nothing but the contracts.

## The four venues

| # | Venue | First rung shape (APP-LADDER) |
|---|---|---|
| 13 | Apple lane | doc → App Intents surface; agent acts through intent, same log |
| 14 | CAD/BIM viewport | geometry + constraint nodes; STEP/DWG import lane, named refusals |
| 15 | Commerce lane | rendered unreal-class site as a published artifact (WebGPU-first) |
| 16 | Hardware | opened only when the document is frozen enough to survive physical embodiment |

Each venue is a vocabulary on the same VM, never a new engine (VISION-A4
§5 "The lanes — one roof, many venues"): the log, the grammar, the gates
are shared; the glue between venues is the document.

## What it refuses

- **No venue before its rung.** A venue with a green ladder prerequisite
  is the only kind that opens; the order is the ladder's, not the
  calendar's. Rung 12 green is the precondition for venue 13's build; a
  venue that cannot open stays a spec (hardware is this, by design).
- **No second document model.** A venue's import writes document events,
  its emit reads them. STEP/DWG bytes in, document events out; intent
  definitions out, events in. No venue owns a parallel state.
- **No new toolchain language.** Emitted targets are data (the rung-12
  T24 contract, extended): the Apple lane emits intent metadata the OS
  speaks; it never writes Swift tooling. This repo stays TypeScript +
  Rust (T1 agreed).
- **No unrepresentable import.** A CAD construct with no document node
  is refused by name, zero bytes (import law, unchanged — VISION-A4 §5
  "every unmappable construct is a named refusal").
- **No hardware before the freeze.** Hardware is the last venue, opened
  only when the document is frozen enough to survive physical embodiment
  (VISION-A4 §5). The freeze is a named test, not a date; until it
  passes, hardware is a spec that refuses to build.

## The gate that matters (red-first)

This change is spec-only: its gates are the venue specs' own Verify
commands, each written red-first in tasks.md and run by the venue's build
lane when it opens. The one mechanical gate here is the openspec
validation of this change (`openspec validate --change venues`) and the
swarm checkpoint leg. The venue contracts are the deliverables; the build
lanes verify against them, and the face verdicts stay the user's.

## Open questions

1. **Venue 13:** does the intent surface bind to the relay seam or to
   the local log only (a document's intents are per-device, the log is
   shared)? Draft answer: intents are projections of the folded state —
   they ride the same events; a device bound to the relay serves its
   intents from its local copy (0.8).
2. **Venue 14:** which geometry node set is canonical before the first
   CAD rung — the existing constraint matrices (rung-09) extended, or a
   new geometry vocabulary? Draft answer: extend the matrices; no new
   engine (VISION-A4 §5) (0.7).
3. **Venue 16:** what does "frozen enough" measure — format version,
   replay determinism, or a corpus of replayed documents? Draft answer:
   all three, as one named property test suite (0.75).

## What closes it

1. `specs/apple`, `specs/cad`, `specs/commerce`, `specs/hardware`: one
   spec per venue — falsifiable claim, first rung shape, named refusals,
   its own red-first gate — written in this change, one slice at a time.
2. `tasks.md` with the venue gate commands, so the build lanes open on
   tasks they can verify.
3. The ladder's `NOT BUILT` lines in DOCS/VISION-A4.md flip only when a
   venue's build lane is green — never here.
