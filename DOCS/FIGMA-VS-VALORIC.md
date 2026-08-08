# FIGMA-VS-VALORIC — the market, read honestly

Status: internal working doc, 2026-08-08. Sources: Figma 10-K/IPO coverage
(Wikipedia comp., fetched 2026-08-08), The Verge Config 2025 coverage (fetched
2026-08-08), DOCS/VISION.md, DOCS/PRODUCT-STRATEGY.md, DOCS/PAPER-VS-VALORIC.md.
Every claim about Valoric names its gate or prints `NOT PROVEN`. The one-line
thesis: **Figma is widening its surface to stay standing; Valoric is deepening
one document. The market is opening for a document that treats the model as a
first-class writer — and Figma cannot retrofit that on a canvas.**

---

## What Figma is (facts, sourced)

- **Financials (10-K, FY2025):** revenue $1.06B, operating income **–$1.29B**,
  net income **–$1.25B**, 1,886 employees, 13M users. Public (NYSE: FIG) since
  July 31 2025; opened at $85 (~$56B market cap), **below $20 (<$10B) by June
  2026** — a >80% drawdown in eleven months. Figma paid $1B to end the failed
  Adobe acquisition (Dec 2023); the IPO filing promised "take big swings" on
  acquisitions (Oct 2025: Weavy, $200M+).
- **Product strategy = widen the surface.** Config 2025 (May 2025) shipped four
  new product lines in one year: **Sites** (website builder + CMS, directly
  attacking WordPress), **Make** (prompt-to-app, Claude 3.7, attacking AI code
  tools), **Buzz** (marketing assets, attacking Canva), **Draw** (vector
  illustration, attacking Illustrator). Plus Dev Mode (2023), FigJam (2021),
  Figma Slides (2024), 3,000+ plugins, Community (2019).
- **Agent story:** Feb 2026 — MCP integrations with both Claude Code and
  OpenAI's Codex ("iterate between design and code without leaving your
  tools"). April 2026 — Anthropic CPO Mike Krieger left Figma's board after
  reports that Claude Opus 4.7 ships design tools competing directly with
  Figma's core.
- **Architecture:** browser-first WebGL/WASM renderer (C++ core, original
  "Skew" viewer language), multiplayer since 2015. Offline desktop support and
  sync arrived as a retrofit (2024-2025), i.e. server-first DNA.
- **The founder's compass:** Dylan Field (CEO since 2012, Thiel Fellow, Brown):
  "Google Docs for design" — browser-native, multiplayer, zero-install. The
  2025 Config keynote throughline: "in an AI world, design matters more than
  ever" — design remains the human act, AI does the tedious.

## What Valoric is (claims, each with its gate)

- **One typed document, three verbs.** Point (Figma), wire (Origami), motion
  (Framer) are three products today because each built its own document. One
  document collapses them into three verbs on one log. PROVED: rungs 01–03
  legs in verify.sh (pointed doc folds grammar-valid, reopens byte-identical;
  wired click journals one typed event and undoes through the DAG; motion
  play/scrub journals typed ops with evalAt readback).
- **A model proposes ops through the same grammar gate as a human.** Accepted
  and refused proposals are ordinary events on the same log; refusals are
  byte-neutral and journaled as corpus; undo crosses the model boundary. PROVED:
  launch-loop leg (acquire → fold → preview → edit → propose → accept/refuse →
  publish → reopen; refused steps byte-neutral and named). NOT PROVEN: a real
  model running the loop end-to-end (the live-model leg — August-close line).
- **Local-first is the default path.** The document is on the user's disk; the
  server relays and caches, never the source of truth. No outage can lose
  work; the paid tier is the log replicated. PROVED: durable log + relay legs
  (shuffle-replay, byte-identical reload, two-device convergence over live
  valoricd). This is the one Figma cannot retrofit — it is architecture, not a
  feature.
- **A factory, not a roadmap.** Gates (`verify.sh`, 159-161 PASS/PROVED
  lines), red-first discipline, dated decisions. The moat is velocity that
  compounds instead of decaying (VISION §9).

## Where they overlap

Canvas-first UI design; agents as first-class participants; tokens/styles as
shared vocabulary; code as a deliverable; anti-slop positioning ("agents do
the tedious, humans decide"). On this surface Figma is 10 years and 13M users
ahead — anyone who reads only the surface should use Figma today.

## Where they differ (the document)

| Axis | Figma | Valoric |
|---|---|---|
| Source of truth | the canvas + token sync + integrations — kept current by sync; Sites/Make/Buzz/Draw are separate surfaces with handoffs between them | one append-only event log; every view (canvas, code, emitted app, agent ledger) is a projection of fold(events); no sync to get right because there is one log |
| Agent role | MCP bolt-ons (Claude Code, Codex) let agents read/write the canvas; Make generates artifacts from prompts | a model proposes ordinary typed ops through the same grammar gate a human's edit faces; the accept/refuse ledger is the product's memory and corpus |
| History | undo + version tooling | history is the log: undo is a DAG read, replay is a pure function, corrupt tails refused by name, byte-identical reopen is a gate |
| Offline | desktop app with sync (retrofit, 2024-25) | offline is the default path; relay is cache, never truth (day-one architecture) |
| Motion | prototype mode + Framer ecosystem | a third verb: motion ops on the same log, timeline as a document read (rung-03, PROVED) |
| Publish | Sites ships designs to the web via its own CMS layer | same document → deterministic artifact + live URL, byte-identical on reopen (launch-loop, PROVED; Vercel day pass NOT PROVEN) |
| Verdict on edits | the team decides | the type system decides; invalid edits refused by name with zero bytes, refusal recorded |
| Profit shape | $1.25B annual loss, expansion funded by public markets | no revenue yet; the paid tier is the replicated log — chargeable day one by architecture, NOT PROVEN until a payer |

The falsifiable one-liner, same shape as PAPER-VS-VALORIC: **Figma adds
products; Valoric adds verbs. Every Figma product is a new surface with a
handoff; every Valoric verb is a read of the same log.** If Valoric ever needs
a bridge, sync, or export to make the three verbs agree, it is dead on arrival
(CLAUDE.md §1). If Figma ever ships a replayable provenance log with named
refusals where the model writes through the same gate as the human, the
document axis closes — watch their roadmap for "history" growing teeth and
for Sites/Make converging on one file format.

## What the market is doing right now (the opening)

1. **Figma is bleeding value publicly:** –$1.25B net income, stock below $20
   from an $85 IPO. A pressured public company widens its surface; it cannot
   simultaneously deepen a document model. The next two years are the window.
2. **The model vendors are attacking the design surface:** Anthropic (Opus
   4.7 design tools, per April 2026 board resignation) and OpenAI (Codex
   integrations) are entering from above. The canvas is being commoditized by
   the model layer — which is exactly the layer Valoric's document was built
   to host (the model proposes, the type system disposes).
3. **"Figma is too slow" is the user's thesis — mark it HYPOTHESIS, not
   fact:** the known complaints are large-file fold latency and the browser
   canvas ceiling. Valoric's law already carries the 12ms coalescing rule and
   fold-from-genesis; the honest test is a real served page at real size. The
   headless half of the falsifier exists: the MVP hot-reload gate
   (`ts/workspace/test-hot-reload-gate.ts`, wired into verify.sh) solves one
   canonical document at 320/768/1440px, proves the re-solve deterministic,
   the artifact byte-identical across widths (the view is a projection), and
   the live event/op counts width-invariant (a resize journals nothing). The
   mechanical half is fully wired as of PM-01 (2026-08-08 15:2x): the frame
   gate (`ts/test-frame.ts` — one log, three widths, live counts) and the
   measured latency leg (`ts/measure-hot-reload.ts` — fold/render/solve/
   re-emit ms, the exact gate line, the budget envelope asserted in-script)
   both run under the cumulative gate. The
   browser half — a real served page at the three widths with live event
   counts — stays NOT PROVEN until the user's run. The gate is the speed
   claim's first falsifier.

## Honest asymmetries

- **Shipment.** Figma ships to 13M users with $1.06B revenue. Valoric has no
  deployed product; the Vercel day pass is `NOT PROVEN`.
- **Velocity of polish.** A 1,886-person team will out-polish us on the canvas
  for a long time. The defense is not polish — it is that the canvas is a
  projection of the log, and a projection can be rebuilt; provenance and
  replay cannot be added to a canvas later.
- **The thesis is unproven in public.** A real model proposing real edits on a
  real patient, accepted and refused through the gate, published, reopened
  byte-identical — that is the first public proof (rung-04 patient, WEEK-01
  Tue Aug 11), and it is the wedge before any Figma messaging.

## What would make this diff false

- Valoric ships a bridge/sync/export between verbs → the central claim dies
  (law makes it a refusal, not a feature).
- Figma ships a replayable, gate-proven provenance log with model writes
  through the same gate → the document axis closes.
- The model loop is more annoying than magical (grammar rejects so often the
  loop stalls) → "the type system disposes" is a slogan (VISION §10).
- The first real patient takes more than a week to import, edit, and publish
  → the brownfield door is a plan, not a door.

## Next refresh

Weekly (APP-LADDER cadence), aligned with PAPER-VS-VALORIC. v2 (Fri Aug 14)
must print: the patient's name and import report status; the first template's
emitted-LOC count; the day-pass deploy URL; and the live-model leg's first
real gate line — each as a gate line or a `NOT PROVEN`, never a sentence.
