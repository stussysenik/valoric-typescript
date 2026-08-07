# Proposal: media-factory

## Strongest objection

The strongest objection to this change is that the media vocabulary — ingest,
editorial, graphics, audio, review, playout, rights — is named before it is
typed: it reads as venue breadth ahead of a proven loop. The change answers by
making the typed generation round trip the first patient and every stage name
a projection contract that must earn a gate, not a label.

## Why

T34 names the destination: Valoric is the modern Quantel, an integrated media-
manufacturing system rather than a set of export-connected apps. The launch
surface must make that direction legible without pretending the whole venue is
already built.

## What changes

- Define a first generation round trip: chat brief, generate a typed project
  document, inspect the live visual projection, edit or propose a change, and
  publish a deterministic artifact that can be reopened.
- Treat generated projects and apps as the first patient. Media stages become
  the production vocabulary around that same document, not a separate import
  product that must be built first.
- Treat ingest, editorial, graphics, audio, review, coordination, playout,
  archive, rights, and quality control as projections over one typed document.
- Allow individual agent sessions to work at named stage boundaries. A session
  proposes typed operations; the core validates, appends, replays, or refuses.
- Make the workbench read as a media control room: source rail, live document,
  stage status, and provenance are visible together.

## What this refuses

- No second media schema beside the document core.
- No export/import bridge between stage projections.
- No model-specific runtime, Lisp, Haxe, Python, or unrestricted code execution
  in the fold. Rust remains the document core; TypeScript remains the surface.
- No fake breadth before one complete production round trip is gated.

## Scope

This change is a product and surface contract. Codec storage, rights policy,
real-time throughput, and production integrations remain explicitly open until
the generation loop identifies their typed boundaries.

## NOT PROVEN

Live-model generation quality (the frozen tape in `apps/media-factory/` is the
deterministic offline fallback, never live evidence), codec and storage
boundaries, rights policy, real-time throughput, the production integration
surfaces, and any claim that a media stage reads as a control room without a
user verdict. Each line flips only on a gate, never on intent.
