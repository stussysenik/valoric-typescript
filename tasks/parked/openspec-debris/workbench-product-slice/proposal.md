# Proposal: workbench-product-slice

## Why

Valoric has many individually verified capabilities but no integrated canonical
workbench that a first-time builder can use. The current browser face therefore
reads as an early fixture even though the Rust kernel, event log, projections,
Golem rules, and editing seams exist.

The product is not a React demo and not a collection of panels. It is one
application-building workbench with web and iOS hosts: Haxe owns the GUI
direction, Rust owns the durable document, and every host reads the same folded
state.

## Decision

Build one canonical Haxe/Rust vertical slice that lets a person:

1. open a meaningful application document;
2. create and inspect components and first-class relationships;
3. directly change layout and content;
4. describe a change to Golem in a side panel and accept/refuse its proposal;
5. see the same document in a live canvas and device preview;
6. switch complete light/dark themes;
7. undo and inspect the event history; and
8. publish a local artifact while offline.

The web/TypeScript surface remains a replaceable adapter and evidence host, and
the iOS surface remains a native host of the same product. Neither may grow a
second workbench model or document schema.

## Architecture

```text
Haxe GUI and workbench
  -> shared command/path contract
  -> Rust document kernel (native + WASM)
  -> append-only event bytes
  -> fold(events)
  -> canvas, preview, inspector, graph, Golem, history, publish
```

Rust owns canonical bytes, validation, replay, merge, persistence, and
deterministic runtime boundaries. Haxe owns canvas, panels, interaction,
themes, accessibility, and native/web composition. TypeScript owns adapters and
generated runtimes only.

## Non-goals

- No second GUI architecture or React rewrite.
- No actual iOS simulator runtime inside the web preview; device frames are
  live responsive previews at named Phone/Tablet/Desktop dimensions. The iOS
  host is a separate platform surface with its own simulator/device gate.
- No multiplayer, accounts, plugins, server-owned documents, or billing.
- No keyframe authoring or timeline scrubbing.
- No hidden Golem mutation path or model-specific logic in Rust.

## Success signal

A stranger can open either supported host and complete create -> connect -> edit
-> preview -> Golem propose/refuse-or-accept -> undo -> offline publish without
reading documentation. Every document mutation is a named reversible event,
every relationship is inspectable, and light/dark plus device preview remain
the same application contract rather than separate mockups.
