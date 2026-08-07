# PAPER-VS-VALORIC — an honest diff, v1

Status: public-facing draft, 2026-08-07. The falsifiable claim up top: **Paper and
Valoric share a surface and diverge at the document. Paper is a connected canvas —
a design tool with code flowing in both directions. Valoric is one typed document
with three verbs — point, wire, motion — where design, code, and behavior are
projections of the same event log. The diff that matters is not features; it is
where the truth about a product lives.** Where this file claims something about
Valoric, the claim names the gate that proves it or prints `NOT PROVEN`.

Sources: paper.design (live site, fetched 2026-08-07), DOCS/VISION-A4.md (the
hard-lock vision), DOCS/APP-LADDER.md (the rung method), `verify.sh` (44 PROVED
lines as of 2026-08-07).

---

## What Paper is (facts from the live site, 2026-08-07)

- **The connected canvas for teams shipping with agents.** HTML/CSS-native
  canvas — "design exports as code; nothing gets lost in translation."
- **Design ↔ code loop, closed by agents:** sync design tokens, styles, and
  components between codebase and canvas; "one source of truth, always current."
- **MCP server + desktop app + web app** (tools: Paper Web, Desktop, MCP,
  Snapshot, Shaders).
- **Real data in layers:** pull content from files, CMS, databases into the
  canvas; update copy on canvas and ask the agent to write it back to the
  codebase.
- **Anti-slop positioning:** agents handle responsive variants, style
  variations, consistency checks; humans make the creative calls.
- **Funding and shipped scope:** $34M Series A (Accel + ICONIQ); June 2026
  shipped design tokens, pen tool & vector editing, folders; Compare pages vs
  Figma and "Pencil"; production users include Vercel, Perplexity, Lovable,
  PostHog (agent Y's competitor landing, session.log 2026-08-07).

## What Valoric is (claims, each with its gate)

- **One document, three verbs.** A person edits one typed document by pointing
  at it (Figma), wiring it (Origami), and describing motion over it (Framer);
  an edit in any verb is the same event on the same log, and the other two see
  it immediately. PROVED: rungs 01–03 legs in verify.sh (pointed doc folds
  grammar-valid and reopens byte-identical; wired click journals one typed
  event and undoes through the DAG; motion play/playhead-drag journals typed
  motion ops with evalAt readback).
- **The document is an append-only event log; state is fold(events).** Undo is
  a DAG read, replay is a pure function, convergence is full-log exchange.
  PROVED: durable log, merge engine, relay legs in verify.sh (shuffle-replay
  properties, byte-identical reloads, two-device convergence over live
  valoricd).
- **Brownfield import is the front door.** Any codebase is a projection into
  document writes through a typed importer, with everything unrepresentable
  refused by name. PROVED: emit-react import/round-trip leg; svelte/vue
  importers (leaf re-imports to the same document events); NOT PROVEN: a real
  patient — the first import of a real medium codebase waits on the user's
  choice (rung-04, WEEK-01 Tue Aug 11).
- **A factory, not a roadmap.** Proposals are judged against grammar and
  disposals are logged as corpus; the generation loop accepts/refuses/remixes
  with named refusals, and the corpus tunes the next generation. PROVED:
  launch-loop leg (one typed packet: acquire → fold → preview → edit →
  propose → accept/refuse → publish → reopen; refused steps byte-neutral and
  named). NOT PROVEN: the live-model leg — no real model has run the loop end
  to end.

## Where they overlap (the surface)

Both are: canvas-first design tools; agents as first-class participants; tokens
and styles as shared vocabulary; code as a deliverable, not a side effect;
anti-slop as positioning (agents do the tedious, humans decide). On this surface
Paper is ahead: funded, shipped, installed, desktop-native, with a visible
roadmap and a team. Anyone who reads this file and sees only the surface should
buy Paper today.

## Where they differ (the document)

| Axis | Paper | Valoric |
|---|---|---|
| Source of truth | the canvas + token sync + the repo — one source of truth "always current", kept current by sync | one append-only event log; every view (canvas, code, emitted app) is a projection of fold(events); there is no sync to get right because there is one log |
| History | undo, change log (snapshot tooling) | history is the log: undo is a DAG read, replay is a pure function, a corrupt tail is refused by name, byte-identical reopen is a gate |
| Import | connect: pull content/data into layers | import: any codebase is a projection into document writes, unrepresentable constructs refused by name, the import report is a deliverable |
| Agents | read/write the canvas, sync tokens to code | propose ops on the same document, validated before append, refusals journaled as corpus (accept/reject is the product's memory) |
| Offline | desktop app | offline is the default path; the server is a relay and a cache, never the source of truth |
| Motion | roadmap | a third verb: motion ops on the same log, timeline as a document read (rung-03, PROVED) |
| Publish | export as code | same document → artifact on Vercel, byte-identical on reopen (launch-loop, PROVED; Vercel day pass NOT PROVEN — nothing deployed yet) |
| Verdict on edits | the team decides | the type system decides; an invalid edit is refused by name with zero bytes, and the refusal is recorded |

The one-line difference, stated so it can be falsified: **Paper syncs a canvas
and a repo; Valoric is one log that both are reads of.** If a feature on either
side needs a bridge, a sync, or an export to make "one source of truth" true, it
is on Paper's side of the table.

## Honest asymmetries (what we do not have)

- **Shipment.** Paper ships today with users inside Vercel, Perplexity, Lovable,
  PostHog. Valoric has no deployed product; the day pass on Vercel is
  `NOT PROVEN`.
- **Templates and depth.** Paper's roadmap is real. Valoric's depth guarantee
  (a generated site of 500–2,000 emitted LOC from a gated template) is a
  contract with zero templates in the tree: `NOT PROVEN`.
- **Velocity of polish.** A funded team will out-polish us on the canvas for a
  long time. The defense is not polish; it is that the document is the product
  and the canvas is a projection of it — a projection can be rebuilt; a log with
  provenance and replay cannot be added to a canvas later.
- **The thesis is not yet proven in public.** The launch loop has run on tapes
  and memory stores; a real model proposing real edits against a real patient
  codebase is the first public proof, and it is the August-close line.

## What would make this diff false

- If Valoric shipped a bridge/sync/export to make the three verbs agree, the
  central claim is dead on arrival — the law says such a feature is not built,
  it is a refusal (CLAUDE.md §1).
- If Paper shipped provenance — a replayable log of who proposed what and why
  the grammar accepted or refused it — the document axis closes. Watch their
  roadmap for the word "history" growing teeth.
- If a real patient imported and re-shipped inside a week, the brownfield door
  is proven; until then it is the plan, not the fact.

## The next refresh

Weekly (APP-LADDER cadence). v2 (Fri Aug 14) must print: the patient's name and
import report status, the first template's LOC count, and the day-pass deploy
URL — each as a gate line or a `NOT PROVEN`, never a sentence.
