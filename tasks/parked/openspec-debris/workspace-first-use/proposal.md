# Proposal: workspace-first-use

> **Status: SUPERSEDED.** This browser-first proposal was written before the
> canonical ownership decision was re-applied. See
> `openspec/changes/workbench-product-slice/` for the governing proposal.

## Why

The current `:5175` face opens as an internal fixture: raw `box-*` names, an
unfitted coordinate space, no meaningful selection, and an empty Inspector.
The behavioral gates are green, but the first-use product gate is not. The
workspace does not currently communicate GUI programming or prove that its
canvas and rendered output are the same document.

## Decision

Make the Design page a first-use vertical slice for GUI programming:

1. Open a small but complete mini-app document, not a blank canvas or isolated
   counter.
2. Show the structural canvas and live rendered preview simultaneously.
3. Let the user insert an action button, edit it, wire it to an existing value,
   and press it in the preview.
4. Make every visible result derive from the same append-only document/runtime
   seams already in the repository.

The counter is only the behavior inside the mini-app. It is not the product's
visual scope.

## Scope

This change owns the served TypeScript workspace face at the repository root.
It does not redefine the Rust document grammar, add a second document model, or
claim that the Haxe workbench migration is complete.

## Non-goals

- No motion/timeline redesign.
- No media-factory or checkout surface in the first-use Design page.
- No backend, account, sync, or publish workflow.
- No new UI framework or dependency.
- No visual self-certification by an agent; screenshots remain user evidence.

## Success signal

A new user can identify the canvas/preview relationship without narration and
complete Insert -> Edit -> Wire -> Preview in one uninterrupted session. The
same state is visible in Layers, Inspector, canvas, and preview; Undo restores
the prior document state.
