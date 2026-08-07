# PRODUCT STRATEGY

Status: proposed, 2026-08-07

This document turns the broad Valoric vision into a product boundary and staged
specification. It does not supersede `CLAUDE.md`, `DOCS/PRODUCT.md`, or agreed
entries in `DOCS/DECISIONS.md`.

## Product sentence

Valoric is a visual-first application workbench where a person can describe,
draw, wire, animate, inspect, and publish one typed application document. The
canvas, node graph, motion editor, code view, running preview, history, and
agent panel are projections of that document. Every accepted action is a typed
event; every invalid action is refused before it can damage the document.

The first customer-visible promise is narrower:

> Turn an idea or an existing frontend project into a live, editable app whose
> visual, behavioral, generated, and published states stay aligned.

## Product layers

| Layer | Responsibility | First implementation |
|---|---|---|
| Document | Canonical typed data and append-only history | Rust core, WASM, durable local log |
| Algebra | Fold, graph checks, expressions, motion, replay | Rust pure functions |
| Workbench | Design, Logic, Motion, Code, Run, History, Agent views | Strict TypeScript |
| Adapters | Import/export and runtime integrations | TypeScript or Rust seams |
| Edge | Relay, project storage, publish, auth later | Rust server, never canonical |

## MVP: the compelling vertical slice

The launch demo is one project in one served workbench. A stranger can:

1. Start from a prompt or an imported React project.
2. See a device-framed running preview update without save or refresh.
3. Edit a property on the canvas and see the same event in the graph, code,
   history, and preview.
4. Ask the agent for a change and inspect a typed diff before accepting it.
5. See malformed or impossible proposals refused by path and reason.
6. Undo, branch, and scrub any distance through infinite history.
7. Publish a self-contained binary artifact and a live preview URL.

MVP is not a promise to support every framework, database, language, or hosted
workflow. It is proof that the shared document survives every surface.

## Surface specification

### Design

Layers, device frame, selection, direct manipulation, snapping, alignment,
property inspector, assets, and accessible DOM projection. The first hard gate
is gesture -> typed op -> fold -> visible frame in one interaction frame.

### Logic

A tldraw-style graph surface with typed nodes, ports, wires, selection, zoom,
pan, minimap, and a running preview. Nodes are document data, not a second
runtime. The graph editor is a projection and writes only through the event
table.

### Motion

A timeline and state/transition view with typed duration, easing, spring,
physics, and trigger tokens. GSAP, Motion, and Origami are backend or adapter
inspiration, never raw strings stored in the document. Motion must replay from
the same log and land on a real folded state.

### Code

Readable source and generated-source projections for supported targets. Code
editing is an import proposal or a typed document edit; it cannot silently
become a second source of truth. Unsupported syntax is retained as an explicit
refusal or opaque boundary, never silently discarded.

### Run and publish

Run is the same evaluator used by the workbench. Publish packages the canonical
document, required runtime, assets, and target metadata into a deterministic
binary artifact. Human-readable source and the event log remain available for
inspection, diffing, recovery, and future migration.

### Agent

The sidepanel is a ledger projection: prompt, context, proposal, gate trace,
repair attempts, accept/reject, cost, and outcome. The model emits typed IR
only. Human and agent actions use the same gates and event path. Refused work is
not billable and does not mutate the document.

## Project, app, and data model

- A **workspace** contains projects and session chrome.
- A **project** owns one canonical document, event log, assets, target profiles,
  and publish history.
- An **app** is a document profile that can run and publish. It is not a second
  persistence model.
- A **resource** is an external database, API, file tree, or connector schema
  represented by typed capability metadata and versioned snapshots.
- A **publish** is an immutable binary artifact derived from a project version.

The local log is the source of truth. A server database may index, relay, cache,
or host artifacts, but it must be reconstructible from the log. Per-project
databases are therefore adapters and deployment concerns, not replacements for
the document ledger.

### Responsive output is a product guarantee

Responsive behavior is solved in the IR and layout algebra before an output reaches
the browser. A generated project is not complete because its desktop frame looks right.
The document must express composable constraints for container context, flow, alignment,
and size bounds; target adapters then project those constraints into native responsive
primitives.

The minimum release fixture is evaluated at 320px, 768px, and 1440px. Each size must
retain readable content, reachable actions, and no accidental horizontal overflow. If
the source cannot satisfy its constraints, the system emits a named refusal rather than
silently clipping the result. Tachyons is inspiration for a compact composable
vocabulary, not a dependency or a second schema.

## Universal target strategy

The IR is universal by being small, typed, and projection-oriented, not by
pretending every language has identical semantics.

| Target or language | Role | Order |
|---|---|---|
| React | first web import/emission target | MVP / current |
| Expo | React Native runtime adapter and mobile preview | next after web slice |
| Flutter | second UI family proving target blindness | current roadmap |
| Svelte, Vue, Next | registry adapters over shared web IR | post-MVP |
| Haxe | read-only kernel authority and future IR research source | no dependency from this repo |
| Python | provider, data, and tooling adapter boundary | post-MVP, explicit wire contract |
| Lua | optional sandboxed edge extension only | not in canonical core |
| Other languages | importer, emitter, or provider registry entries | evidence-driven |

No adapter may add a second fold, schema, or canonical history. An adapter is
successful only when import, edit, publish, and replay remain target-blind in
the core.

## Turing-complete logic

The core starts with a total expression algebra: typed values, references,
composition, conditionals, iteration over bounded collections, and explicit
step or resource budgets. A graph may be computationally expressive, but every
preview and publish evaluation is deterministic and bounded.

Unbounded recursion or arbitrary user code is a later sandboxed edge capability.
It must have a capability manifest, resource limits, versioned inputs/outputs,
and a replayable result or an explicit non-replayable boundary. “Turing
complete” is not allowed to become an excuse for hangs, hidden state, or a
second document language.

## Reliability and quality bar

- Every mutation follows `input -> command -> typed op -> gate -> append -> fold -> project`.
- Every projection is pure and can be exercised headlessly.
- Every layout projection is checked at phone, tablet, and desktop widths; responsive
  behavior is an IR invariant, not shell polish.
- Every release has a real gate for replay, parity, persistence, and the user
  journey it claims.
- Every important interaction has a visible response within 100ms where the
  interaction is local; provider latency is shown honestly.
- Every pane has history by default; history is a read of the event log, not a
  separate undo stack.
- Every visual state has a complete preview or a named refusal. Broken partial
  output is not a product state.
- Microinteractions follow trigger, rule, feedback, and loop; motion tokens are
  typed and measurable.

## Explicit deferrals

The following are important but not launch blockers: multiplayer presence,
account and billing systems, arbitrary backend databases, native code export,
full Svelte/Vue/Next parity, unrestricted scripting, plugin marketplaces,
WebGPU-first rendering, and replacing every professional tool.

They become roadmap work only after the launch slice has evidence that users
care and the existing gates remain fast.

## Success measures

Launch is successful when a new user can complete the following without agent
assistance: prompt or import -> visual edit -> logic edit -> motion edit ->
agent proposal -> accept/refuse -> undo -> publish. The gate records:

- zero stale projections after 100 scripted mixed-surface edits;
- byte-identical reopen and deterministic publish from the same project version;
- rejected proposals leave document bytes unchanged;
- React and Flutter or Expo use the same core without target branches;
- browser preview and published artifact agree on state and interactions;
- a user can identify what changed, who proposed it, and why anything was refused.

## Open questions

1. Is Expo the first mobile target, or does Flutter remain the second target for
   the IR proof? The answer affects the first publish gate.
2. What binary container is acceptable for launch: a deterministic Valoric pack,
   a WASM bundle, or both?
3. Which single database-backed archetype proves the resource seam without
   pulling hosted multi-tenancy into MVP?
4. What is the first real brownfield import fixture, and which unsupported
   constructs must be refused visibly?

## Studio operating context — the 24/7 design studio (dated 2026-08-07)

This section records the operating context the product is built inside of; it does
not change the product sentence or the falsifiable claims above.

The studio's standing: a 24/7 design studio operating at the level of Pentagram and
the top agencies — fast, typed, no handoff. Valoric is the studio's own instrument:
one typed document edited by pointing, wiring, and motion, with a model proposing
and the type system disposing.

The studio's portfolio is three commitments, all outside the document core:
1. **A new commerce of rendered sites** — unreal-engine-class web rendering
   (WebGPU-first, per the roadmap) as a first-class published artifact, not a
   tech demo.
2. **Mobile games** — game clients are auxiliary surfaces with their own stacks
   (T24); they consume Valoric's emitted artifacts and sync protocol across a
   named contract and never define the document.
3. **Agency-level delivery cadence** — the gate discipline (`verify.sh`, dated
   decisions, red-first) is what makes 24/7 delivery safe; the moat is velocity.

Boundary rule: any surface that must add a node type, a rule, or a refusal reason
to the core has lost the boundary and is rejected until the core says it can
(decision T24). The studio builds wide; the document stays one.
