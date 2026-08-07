# Proposal: product-horizon

## Why

The repository has the document kernel, event log, expression work, emitters,
and a locked MVP proposal, but the larger product direction is scattered across
the TypeScript, Haxe, and Clojure proof benches. This change records a staged
specification for the visual-first workbench without making every future
integration an MVP requirement.

## What changes

- Define the launch vertical slice: hot reload, projects, agent sidepanel,
  Design/Logic/Motion surfaces, infinite history, and deterministic publish.
- Define the stable seams for React, Expo, Flutter, Svelte, Vue, Next, database
  resources, provider languages, and binary artifacts.
- Define the boundary between total core computation and later sandboxed
  Turing-complete extensions.
- Define quality gates that prove shared-document behavior rather than merely
  rendering a convincing screenshot.

## What this refuses

- No new canonical schema per target.
- No Python, Lua, Haxe, or other runtime fork inside this TypeScript/Rust repo.
- No unrestricted code execution in the fold or preview evaluator.
- No hosted database as the source of truth.
- No promise that the MVP replaces Lovable, v0, Penpot, Onlook, Origami, GSAP,
  Motion, or Figma feature-for-feature.

## Source evidence

- `DOCS/VISION.md`, `DOCS/PRODUCT.md`, and `DOCS/ROADMAP.md` define the current
  TypeScript/Rust law and MVP.
- `~/Desktop/valoric/DOCS/VALORIC.mdx` and `DOCS/DEMO-2026-08-02.md` are read-only
  Haxe product and demo evidence.
- `~/Desktop/clojure-valoric/SPECS/03-workbench.md`, `SPECS/05-golem.md`, and
  `WAVES.md` are read-only web-workbench proof evidence.
