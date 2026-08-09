# Haxe Unification

## Strongest objection

The product currently has a Haxe workbench in `~/Desktop/valoric` and a TypeScript/Rust
workbench in this repository. Treating both as products guarantees divergent UI state,
design language, and Git history. Copying either tree wholesale would lose provenance and
import assumptions that have not passed this repository's gates.

## Why now

The user has promoted one product with Haxe as the canonical GUI, Rust as the durable
kernel, and TypeScript as the web and adapter seam. The decision is recorded in
`DOCS/VISION-LOCK.md` and `DOCS/DECISIONS.md` T13.

## What this change makes true

The factory has an implementation-ready migration contract for one product repository:
the Haxe GUI and native host, Rust document kernel, TypeScript adapters, and Inertia
emitter have named ownership, stable boundaries, preserved history, and no second
document model.

## What it refuses

- a second GUI implementation becoming canonical by accident;
- a cross-repository build dependency before the boundary is tested;
- a fork of Origami, Penpot, or Onlook without a license and compatibility packet;
- a runtime language added for philosophy without a measured boundary;
- a migration that claims native parity without a build and launch gate;
- moving or deleting source history to make the tree look simpler.

## NOT PROVEN

The Haxe GUI is not yet migrated into this repository. Native/web parity, the Rust-Haxe
binding, the Inertia target, and the six-year-old creation benchmark remain unproven.
