# Proposal: representation-workbench

> Status: proposed 2026-08-09.
> Owner: lane 03, workbench projections.
> Depends on: `product-horizon`, `workspace`, `design-system`, and `launch-demo`.

## Strongest objection

The workbench may expose the IR more clearly to its builders while making the product
harder for the intended frontend user. The first slice therefore proves shared-head
behavior and one meaningful edit per representation before adding depth.

## Why

The IR is the product's durable advantage, but an ordinary frontend developer should not
need to read Rust or a raw event log to understand it. The workbench needs a visual and
structural vocabulary that makes the same document useful from both doorways: canvas
first for intent, inspector and representations for precision.

## Artifact

The workbench adds a coherent representation rail for one selected document: Design,
Logic, Motion, Layers, Inspector, History, and Code. These are projections and typed
editors over the existing document. The first version makes the representations
inspectable and supports one meaningful edit per representation; it does not attempt to
be a full IDE.

## What it refuses

- No editable projection that invents state outside the log.
- No raw JSX, CSS, or provider output in the canonical log.
- No separate undo store or representation-specific history.
- No graph or motion runtime beyond the bounded evaluator already specified.
- No panel proliferation without a named user action and a headless contract.

## Gate that matters

For one fixture, an edit made from Design, Logic, Motion, Inspector, or Code changes the
same folded document, is visible in the other projections, is undoable, and survives
reopen. The representation labels and paths are understandable enough for the user to
judge without the agent claiming visual quality.

## NOT PROVEN

- That developers prefer this representation model to existing devtools.
- That every IR construct can be made approachable in one surface.
- Visual polish, information scent, and accessibility until human review.
