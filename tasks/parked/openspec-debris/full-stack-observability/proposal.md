# Proposal: full-stack observability and bridge proofs

## Strongest objection

The repository has many green headless legs, but those legs do not yet prove that one
user action is the same fact in the GUI, event log, persisted storage, replayed state,
native surface, and web surface. Adding a broad telemetry framework would create another
model and another failure surface. This change therefore adds a narrow trace contract and
tests existing seams before adding infrastructure.

## What this makes true

For one supported vertical action, a developer can replay an executable storyboard in the
browser and in a bundled macOS target and inspect one correlation id from the visible
window through the canonical append-only log, persistence bytes, fold, publish artifact,
and projection. A failed step names the bridge and leaves zero invalid event bytes.

## Scope

- A typed trace envelope and correlation id at the command boundary.
- A deterministic storyboard format describing windows, actions, expected state, and
  evidence paths.
- Red-first bridge tests for command -> log -> persistence -> replay -> projection.
- A Haxe GUI adapter contract using the same command and folded-state seams. Dear ImGui is
  a rendering choice, not a second kernel.
- A thin macOS WebKit target with a reproducible Haxe/resource build and one FlowDeck
  scheme. The target owns windowing only; Rust/WASM remains the document core.
- A FlowDeck discovery, build, run, log, accessibility-tree, and storyboard capture gate.
- A web/native parity fixture over the same typed commands, event bytes, refusals, folds,
  persistence fingerprints, and publish bytes.
- A web stress journey covering rapid repeated interaction, reload, undo, and refusal.

## Non-goals

- No second database or mutable UI authority.
- No replacement of the Rust kernel with Haxe or TypeScript.
- No visual quality verdict by the agent.
- No guessed Xcode target, simulator, or FlowDeck configuration; the target is built as
  an explicit repository artifact and then discovered by FlowDeck.
- No production analytics vendor or uncapped agent reward system.

## NOT PROVEN

The current tree does not yet contain the migrated Xcode target, a configured
Xcode/FlowDeck workspace, or browser/native parity for the same live document. It also
does not prove a real user value event or commercial reward model. The target and parity
work are implementation gates below; economics and visual judgment remain user gates.
