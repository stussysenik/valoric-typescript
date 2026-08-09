# Proposal: treatment-workbench

> Status: proposed 2026-08-09.
> Owner: workspace projections.
> Depends on: `representation-workbench`, `workspace`, `design-system`, and `launch-demo`.

## Strongest objection

A phase rail can become project-management chrome that describes work without improving the
document. This change only earns its place if each treatment points at the active IR head,
the handoff packet is generated from that same head, and navigation never creates fake
document events.

## User and job

The first user is a frontend designer who needs to turn a rough interface direction into an
engineering-ready artifact without translating visual intent into a second specification.
The return trigger is reviewing or revising a treatment and seeing the same decision in the
canvas, inspector, and handoff packet.

## Recommended direction

Organize the workbench around four explicit phases: **Frame**, **Explore**, **Resolve**, and
**Handoff**. A phase is a bounded view over one document, not a second document model.
Treatment cards are proposals and decisions that carry an IR path, status, rationale, and
evidence. Accepting a treatment dispatches an existing typed document intent; switching phase
or selecting a card is view state and appends zero document events.

### Wireframe contract

```text
┌ project / active head · VALID · [publish] ┐
│ Frame  Explore  Resolve  Handoff           │  <- phase rail
├──────────────────────┬────────────────────┤
│ treatment board       │ IR inspector       │
│                       │                    │
│ [selected treatment]  │ path               │
│ title + rationale     │ current value      │
│ status / evidence     │ proposed change    │
│                       │ refusal / diff     │
│ [another treatment]   │                    │
├──────────────────────┴────────────────────┤
│ live canvas / selected representation      │
└ head fingerprint · events · next action ───┘
```

The board is the creative surface. The inspector is the structural doorway. The canvas is
the visual proof. Handoff is a packet over the same head, never an export that becomes a new
source of truth. Generative treatments are many projections of the same IR fixture; they are
not many independent app documents. The Haxe projection is the cross-platform wireframe
reference, while React, Flutter, Svelte, Vue, and other outputs remain replaceable target
projections after it.

## What it refuses

- No phase-specific document store or parallel undo stack.
- No treatment card without an IR path or explicit `unresolved` status.
- No phase advance that silently accepts unresolved treatments.
- No handoff packet built from stale or untracked state.
- No visual quality claim from a headless gate; human review remains required.

## Gate that matters

For one fixture, the user can create and compare treatments, resolve one typed change, move
through all four phases, and produce a handoff packet whose head fingerprint equals the
canonical folded document. View changes append zero events; invalid treatment changes are
named and byte-neutral.

## NOT PROVEN

- That frontend designers prefer phases to the existing Design / Logic / Motion pages.
- That treatment cards improve completion time versus direct editing.
- Visual hierarchy, accessibility, and professional quality until human review.
- Pricing or repeat usage.
