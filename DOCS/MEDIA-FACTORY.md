# MEDIA-FACTORY — generation is the first round trip

The falsifiable claim: **a person can describe a project or app in chat, receive
a typed document, inspect the live visual projection, make or accept a change,
publish it, and reopen the same state without an export handoff.** This is the
first proof of T34, not the whole media-manufacturing destination.

## Product shape

Valoric is the modern Quantel. Ingest, asset management, editorial, graphics,
audio, review, coordination, playout, archive, rights, quality control, and
delivery are future projections of one document. They are not separate products
joined by sync or export.

The launch patient is generated projects and apps. The first user loop is:

`chat brief -> typed generation -> live document view -> inspect/edit -> review -> publish -> reopen`

The GUI must make the document visible between every step. The preview is not a
demo image and the chat is not a separate assistant product. Both read and act
on the same folded state.

## Universal building

The media factory sits inside a larger ambition: Valoric can build the
production applications that studios and teams actually use. Notion-,
Airtable-, newsroom-, schedule-, asset-, review-, and coordination-class
applications are not separate categories at the document-core level. They are
typed projections, resource contracts, interaction graphs, and views over the
same replayable substrate.

This is the Xcode analogy. Xcode is powerful because project structure, source,
assets, previews, tests, signing, and shipping meet in one environment. Valoric
extends that model across the application itself: describe a system, generate
its structure, point at its views, wire its behavior, run it live, review it,
and publish it without exporting between tools.

The advantage is not that Valoric has a larger menu than every incumbent. The
advantage is that new tools can be made from the same primitives, and a tool
made for one stage can become a reusable projection for another. A production
app is a document with a durable contract, not a one-off generated screen.

### Application families

The factory should eventually support families of production applications:

- structured knowledge and publishing systems;
- tables, databases, forms, and operational views;
- editorial, newsroom, asset, and approval systems;
- schedules, call sheets, coordination, and resource planning;
- graphics, motion, audio, delivery, and quality-control tools;
- agent-built helpers created at any named boundary.

Each family earns its place through a complete round trip and a typed contract.
The family list is a destination map, not a claim that every application is
already built.

### The swallowing rule

“Swallow everyone” is useful as a strategic direction but not as an engineering
acceptance criterion. The falsifiable version is:

> If an application can be described as typed structure, content, resources,
> behavior, views, and delivery, Valoric should be able to build and operate it
> without creating a second document model.

The factory must prove this one production app at a time. A generated app is
not complete until its document can be edited, run, reviewed, published,
reopened, and extended by another session. Breadth without those proofs is
surface theater.

## Individual sessions

An individual session is a bounded proposal run against a named document head.
It has:

- a stage, such as `generation`, `editorial`, `graphics`, `review`, or `delivery`;
- a source head and a reproducible brief;
- typed proposed operations;
- a validation result;
- an accepted append or a named refusal.

Sessions may be run one at a time. They may also be resumed or compared later.
The session is not a second document and does not own canonical state. Rust owns
the document core and replay rules. TypeScript owns the surface and orchestration.
A model is a replaceable proposal source behind the existing seam.

## Model boundary

DeepSeek V4 Flash, or any other model, is an implementation choice, not a
correctness guarantee. Training quality may improve proposal quality, but it
does not replace typed validation, refusal, append-only history, deterministic
publish, or replay.

Model quality also does not replace product reasoning. Every session follows
`DOCS/AGENT-REASONING.md`: attack the strongest user, behavior, quality, infrastructure,
and economic objection before proposing implementation. The raw document-generation
boundary remains machine-only; commentary, inference, cost, and uncertainty belong in
the session review packet, never in canonical document state.

The session prompt is deliberately execution-shaped: inspect, state a falsifiable
hypothesis, write the failing gate, implement one vertical slice, verify, and run a
critic pass for user rejection, data loss, provider failure, cost, and payment. The
critic exposes conclusions and evidence, not private chain-of-thought.

The software factory should therefore optimize for repeated sessions rather than
one giant generation call:

1. Give the session a narrow stage contract.
2. Let it propose the smallest useful document operations.
3. Show the resulting fold immediately in the GUI.
4. Accept, revise, or refuse by name.
5. Reuse the resulting document and provenance in the next session.

The session is complete only when it names the user need it advanced, the artifact it
changed, the approval boundary it respected, the provider cost it incurred, and the
claim its gate proved. Valid ops without a user or business outcome are infrastructure
progress, not product progress.

This is how critical designer and developer judgment compounds into the corpus:
accepted work, rejected work, reasons, remixes, and review outcomes remain
attached to the document family tree.

## What the first gate proves

The first round-trip gate proves:

- a chat brief can generate a valid project document;
- the visual surface is a projection of the folded document;
- a human edit and an accepted proposal use the same append seam;
- a refusal appends zero document bytes and names its path and rule;
- publish is deterministic;
- reopen folds to the published state.

The gate does not prove that Valoric already has a complete newsroom, codec,
rights, playout, archive, or real-time production system.

## Explicit non-goals

- No new language runtime for agent sessions.
- No Lisp, Haxe, Python, or unrestricted code execution in the canonical fold.
- No second schema for generated apps or media assets.
- No fake integrations represented as complete stages.
- No claim that a model is fully RL-optimized without reproducible evidence.

## NOT PROVEN boundaries

The first generation round trip is gated (`apps/media-factory/test-media-factory.ts`,
task 1.1). Everything past that loop is a named boundary with a falsifying
experiment, not a roadmap claim:

| Boundary | Status | Falsifying experiment |
|---|---|---|
| Codec and asset storage | `NOT PROVEN` | Store a media asset (image, audio, clip) as document data without a second schema — if the asset cannot round-trip the publish artifact byte-identically, the boundary is real. |
| Rights and approval policy | `NOT PROVEN` | Two sessions propose conflicting publish actions on one project; if the fold cannot name one winner and keep the loser in provenance, policy is not document-native. |
| Storage layout at scale | `NOT PROVEN` | One project at 100k events folds and reopens under a second; if the store cannot hold a second project beside it without drift, the layout fails. |
| Real-time throughput | `NOT PROVEN` | A live editorial session edits while a generation runs; if the surface cannot render one fold per keystroke at 60 Hz on a laptop, throughput is not proven. |
| Minimum production surface set | `NOT PROVEN` | The workbench proves one complete generation round trip for a second venue; if no second venue completes, the surface set is too small to call a factory. |
| Session evidence quality | `NOT PROVEN` | Two sessions repair the same refused generation; if the second does not get cheaper or better from the first's provenance, session evidence is not compounding. |

Each boundary flips to `PROVEN` only through its experiment's gate. Until then it
is named, honest, and never simulated.
