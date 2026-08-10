# VISION LOCK

Status: user-promoted direction, 2026-08-09. This file prevents the product vision from
being re-derived or diluted between sessions. It is a direction lock, not a claim that
every target below is built.

## The product

Valoric is one application-building workbench. A person creates, understands, changes,
and ships an application through one typed document. The native and web surfaces are
hosts of the same product, not competing applications.

The first user outcome is concrete: a builder can import or create an application,
inspect its components and relationships, change layout or behavior, undo the change,
and publish a local artifact while offline. A six-year-old benchmark is a design north
star: ordinary creation should be discoverable through direct manipulation, clear text,
visible relationships, and reversible actions. It is not a substitute for an executable
acceptance gate.

## Canonical ownership

- **Haxe owns the GUI and workbench.** Canvas, inspectors, command palette, graph, motion,
  typography, accessibility, cross-platform wireframe, and native/web surface composition
  are one Haxe surface. Haxe is also the first projection emitted for every generated
  application, so the workbench can explain a style before a target runtime is selected.
  **Haxe is also an IR output** — every generated application carries a Haxe-readable
  projection (the "Haxe IR"), so a project can be authored, read, and reasoned about
  entirely in Haxe before any target runtime is chosen.
- **Rust owns the durable kernel.** Canonical bytes, fold, validation, replay, merge,
  persistence, and WASM/native performance boundaries live here.
- **TypeScript owns replaceable adapters.** Browser integration, generated-runtime
  adapters, CLI seams, and provider bridges may use strict TypeScript. TypeScript is not a
  second workbench implementation and a target change must not rewrite the IR.
- **Haxe is the first generated application projection.** React, Flutter, Svelte, Vue,
  Inertia, and future targets are replaceable output variables after the cross-platform
  wireframe. Each application carries a Haxe-readable projection or a named refusal.
- **The append-only document is the source of truth.** GUI, CLI, agent, native host,
  browser host, and generated output consume projections of the same folded state.

### The one-language thesis (the Lean-level standard)

The sell, stated so it can be falsified: **a builder's project is created in one
manageable language, and that is enough.** One spec, one set of proofs, native-quality
projections to every target — and the builder never rewrites the document to change
platforms. This is the "Lean-level standard" for cross-platform: Lean proved that a
single language can be a specification language, a proof assistant, *and* a real
programming language (half a million lines of Lean power an AWS AI compiler; de Moura,
Peterman Pod 2026-08-10). Haxe is Valoric's Lean for application generation — one
language that is the GUI, the workbench, the IR output, *and* a projection target.

- **One spec, every target.** The IR is target-agnostic by law. React, Flutter, Svelte,
  Vue, Swift, Kotlin, C/C++, and future targets are replaceable output variables after
  the cross-platform wireframe. Switching one never rewrites the document or discards
  the Haxe understanding of it.
- **Native quality, not web-wrapped quality.** Meta's iOS apps are good because they are
  built with the platform's native language (Objective-C/Swift) — native fluency is the
  product. Valoric matches that bar by compiling Haxe to native-quality output per
  platform, not by wrapping a web view and calling it cross-platform. The projection
  boundary is where platform-native fidelity lives; the spec stays clean.
- **The pitch to a builder:** "Describe your app once. Get a Haxe-readable, provably
  correct projection you can read and audit today, and ship native builds for every
  platform tomorrow — without rewriting the spec." Greenfield or brownfield, the entry
  is the same spec, the proofs are the same gates, the face is held to the same bar.
- **Compliance and systems targets.** Because the IR is a real language projection,
  emitting to C/C++, Swift, or Kotlin is a projection decision, not a rewrite. Safety-
  critical and systems targets (the Lean use case — "prove the array access is always
  in bounds") are first-class, not afterthoughts.

### Learning placement

The product has three learning layers. **Atomic learning** is what must remain true across
every runtime: grammar, replay, convergence, type boundaries, and refusal behavior. It is
encoded in Rust, the format, specs, and gates. **Workbench learning** is how a person
understands and shapes a treatment: layout patterns, interaction grammar, style treatments,
and cross-platform wireframe conventions. It belongs in the versioned Haxe workbench and
its projection fixtures. **Runtime learning** is what happened after an emitted application
ran: acceptance, latency, broken states, recovery, and target-specific gaps. It belongs in
the corpus and runtime evidence gates, then changes a prompt, spec requirement, refusal rule,
or projection policy through a traced diff.

Books and external systems can seed any layer as research. They do not become hidden runtime
semantics. A learned rule becomes product law only after a named requirement, deterministic
fixture, and falsifier exist.

## Borrowed philosophies, bounded runtimes

Valoric may learn from a language or tool without adding it to the production artifact.

- MoonBit informs agent-friendly, compact, verifiable generation.
- Elixir and OTP inform supervision, restartability, and observable failure handling.
- Gleam informs typed functional boundaries.
- Phoenix LiveView informs reconnectable relay and live projection patterns.
- Nim informs fast native experiments when a benchmark justifies them.
- Ruby and Lua may automate development tasks, but cannot own document semantics.

The production runtime does not add MoonBit, Nim, Gleam, Elixir, Phoenix, Ruby, or Lua
without a named boundary, a falsifiable benefit, an owner, and a dedicated gate. A
philosophy must become a measurable behavior before it becomes a dependency.

## Interaction contract

- `Cmd+K` is the universal command and locator doorway.
- Native GUI, web GUI, CLI, tests, and agents consume one command registry.
- Component identity is typed internally and serialized as a stable string path.
- Relationships are first-class data: parent, child, dependency, event, motion,
  projection, documentation, and ticket edges are inspectable and searchable.
- Presentation is a `presentation` namespace in the same document: windows, visibility,
  layout, responsive rules, and panel composition are editable and replayable.
- Raw IR and event log are the second doorway, never a requirement for ordinary work.

## Factory contract

Every product change must trace:

```text
vision lock -> decision -> product/project spec -> task -> gate -> artifact -> review
```

The factory refuses work that adds a language, fork, provider, or surface without naming
the user outcome, canonical state, approval boundary, refusal behavior, deterministic
gate, and rollback path. Agents may draft tickets and proposals. The user accepts
product direction, destructive changes, publication, billing, and permission changes.

## Fork policy

Origami, Penpot, Onlook, and similar projects are references or possible upstreams,
not automatic code to copy. Before importing or forking one, the factory must record:

1. license and attribution obligations;
2. the exact capability Valoric needs;
3. the boundary where the code would live;
4. why an adapter or clean-room implementation is insufficient;
5. maintenance cost and an exit path;
6. a headless compatibility gate against the canonical document.

Until that packet exists, mine their public ideas and APIs through a scholar reading,
but do not pollute the product repository with a speculative fork.

## Current truth

- **PROVEN:** the TypeScript/Rust tree has a deterministic append-only document core,
  projections, local persistence, and named refusals.
- **INFERRED:** the Haxe GUI and macOS host are the strongest canonical surface because
  they already express the intended workbench and native packaging shape.
- **NOT BUILT:** the Haxe GUI migration into this repository, the unified native/web
  source tree, the per-application Haxe projection, the Inertia emitter, and the
  six-year-old creation benchmark.
- **NEXT:** write the product/workbench migration spec, then build the smallest native
  Haxe slice against the existing Rust kernel contract.
