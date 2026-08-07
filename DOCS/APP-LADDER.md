# APP LADDER — the specs that build the vision

Status: 2026-08-07. The building method: **no features, only full round trips.** Every
rung is a tiny, progressively harder application that must complete the whole loop —
idea/import → document → point/wire/motion edits → emit → run → review → publish —
with tests red-first and a `verify.sh` leg. Supplementary infrastructure is not built
unless a rung needs it; a rung that cannot be finished is a smaller rung, not a feature.

Each rung ships in the tree as a real project folder (e.g. `apps/rung-04/`), a named
refusal list, and a gate. The ladder is the spec set: a rung's spec IS the app's
contract. The ladder is complete when rung 12 is green; rungs 13–16 are venues that
open after, on the same method.

## The round trip (every rung)

`input (blank | prompt | codebase) → document events → fold → projections (3 verbs) →
emitters → running artifact → review (accept/refuse) → publish → reopen identical`

## Rungs

| # | App | Difficulty | Verbs/lanes exercised | Gate (red-first) |
|---|---|---|---|---|
| 01 | **Static landing page** | trivial | blank doc → point → emit react → run → publish | fold validates; emitted react runs in browser; publish byte-identical on reopen |
| 02 | **Interactive counter card** | easy | wire: button events, state nodes, expression refs | clicks journal events; folded state agrees; undo replays to start |
| 03 | **Animated hero** | easy | motion: timeline, playhead, `expr/clock` | playhead drag journals valid clock ops; boot clean (T23 rule); emit matches timeline |
| 04 | **Brownfield import: existing todo app** | medium | import lane: JSX/CSS → IR → re-emit | import refuses nothing representable; round trip = same doc events; 1–2k LOC per session |
| 05 | **Data-backed list (resource seam)** | medium | resource node, fetch, loading/error states | offline default; data failure refuses named; replay identical |
| 06 | **Multi-surface doc** | medium | same doc → react + svelte + vue emitted | all three emit deterministically; leaf round trip re-imports to same events |
| 07 | **Two-device convergence** | medium | relay: full-log exchange, offline edits, merge | `replay(shuffle) == replay(ordered)`; LWW named; losing write stays in log (T20 contract) |
| 08 | **Agent-built app from a prompt** | hard | Golem proposes full app; accept/refuse loop | rejected proposals leave bytes unchanged; accepted folds grammar-valid |
| 09 | **Constraint-layout form** | hard | matrices: equal/proportional/min-max constraints | layout solved deterministically per projection; constraint refusals named |
| 10 | **Published artifact** | hard | publish gate: deterministic pack, runnable artifact | same project version → byte-identical publish; artifact state agrees with preview |
| 11 | **Generated review (Braintrust slice)** | hard | evals: critique proposal, name violations, offer fix | eval suite ships per lane; review is a typed proposal, never prose |
| 12 | **Game lane: Haxe emit** | hard | doc → Haxe → Lua/OpenFL runnable | emitted game runs; events drive state; refusal list named (T24 contract) |

## Venues that open after the ladder (same method, rung-shaped)

| # | Venue | First rung shape |
|---|---|---|
| 13 | Apple lane | doc → App Intents surface; agent acts through intent, same log |
| 14 | CAD/BIM viewport | geometry + constraint nodes; STEP/DWG import lane, named refusals |
| 15 | Commerce lane | rendered unreal-class site as a published artifact (WebGPU-first) |
| 16 | Hardware | opened only when the document is frozen enough to survive physical embodiment |

## Rules

- A rung's gate must fail red before its code lands (repro first, smallest fix, green).
- Every rung writes its refusal list: constructs refused by name — never guessed.
- The ladder is the backlog: no openspec change exists unless it is a rung or a rung
  named it. Supplementary work (tuning, refactors) only inside a rung's slice.
- Each rung strikes a `NOT BUILT` line in `DOCS/VISION-A4.md` when its gate is green.
- The decent state = rung 08 green: the factory's first full loop — prompt to document
  to shipped app — proven on disk.

## Timing — LOCKED 2026-08-07: the proof plan (beat Paper, end of August–November)

The decade is deepening, not building; the horizon is the **proof plan** — beat Paper
($34M Series A, Accel/ICONIQ, canvas+agents+MCP, shipping monthly) at the four things
their model structurally cannot do: **import > connect, history > undo, judgment >
tokens, factory > tool.** Never canvas-fight a funded canvas; fight the document.

| Locked horizon | Deliverable |
|---|---|
| **Aug (now–Aug 31)** | Rungs 01–04 green; Paper-vs-Valoric diff file v1 (public-facing, weekly); first brownfield slice — import a real medium codebase |
| **September** | Rungs 05–08; day pass live on Vercel; factory loop proven (prompt → document → shipped) |
| **October** | Consultations/Braintrust product live; first paying patients; public gate ledger |
| **November** | Rungs 09–12 firsts; first 100 projects; public position: "we don't compare with Paper — we import it" |

Weekly cadence: every Friday = full `verify.sh`, register update, Paper diff refresh,
week report with honest `NOT PROVEN` lines. User's standing role: face judge + the
decisions only a human can make (fuel, patient selection, pricing).

Competitor doctrine (2026-08-07): all competitors are one-verb tools (Figma=point, v0/Lovable/Reflex=generate, Penpot=open point) with no document — no log, no provenance, no corpus, no lanes. We are the substrate; their file formats are import patients. Never fight a canvas; fight the document.
