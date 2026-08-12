# Proposal: generator-targets

> Status: proposed 2026-08-09.
> Owner: lane 04, output adapters.
> Depends on: `product-horizon`, `templates`, `representation-workbench`, and the
> existing adapter registry.

## Strongest objection

Multiple output targets may create the exact fragmentation the intermediate
representation is meant to remove. The target chooser is only valuable if source choice
changes the projection while preserving one canonical head and explicit capability gaps.

## Why

Frontend developers do not all want the same generated surface. A useful generative GUI
suite should let a person choose an output that fits the next step while preserving one
representation underneath. The choice is valuable only if it changes the emitted
projection, not if it forks the document model or hides unsupported behavior.

## Initial output set

- React with TypeScript/TSX: first-class launch target.
- Vanilla TypeScript: dependency-light reference output.
- Svelte with TypeScript: registered comparison target.
- Vue with TypeScript: registered comparison target.

Flutter and other registered targets remain outside the first JS/TS selection surface.

## Artifact

The target chooser is a typed registry projection. A selected target produces a
deterministic source package, capability report, refusal list, and preview metadata from
the same canonical state. It does not accept arbitrary generated source as canonical.

## What it refuses

- No arbitrary JavaScript execution inside preview or fold.
- No silent dropping of unsupported nodes, interactions, styles, or motion.
- No target-specific grammar branches or target names in `core/`.
- No claim that equal source bytes mean equal runtime behavior without a target fixture.
- No target multiplication before the first four contracts are green.

## Gate that matters

One fixture can be selected as React/TSX, vanilla TypeScript, Svelte/TS, or Vue/TS. Each
output is deterministic, names unsupported constructs, and can be traced to the same
canonical paths. The selected target is persisted as projection metadata and does not
alter document semantics.

## NOT PROVEN

- Runtime parity across frameworks beyond the declared fixture contract.
- Which output target users prefer in practice.
- Whether target choice improves completion time or willingness to pay.
