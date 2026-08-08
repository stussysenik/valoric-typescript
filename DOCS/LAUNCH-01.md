# LAUNCH 01 — "Loops", end of August 2026 (locked 2026-08-07)

## One sentence
**"See it run while you make it. Draw a page, wire it, animate it, ship it — one
document, one loop, no handoff."**

## The primitives (second-nature vocabulary)
- **Create loop** — idea → document → it runs immediately.
- **View loop** — every edit instantly visible; the document is the preview.
- **Motion loop** — springs, tweens, timeline; animate, replay, export as living UI.
- **Ship loop** — publish: same document → real artifact on Vercel, byte-identical on reopen.

The verbs are point/wire/motion; the loop is the sentence they make. The loops are the
ladder rungs made visible as one gesture — the day-pass experience.

## Applications at launch
Landing pages, marketing sites, animated heroes, portfolios, product pages,
interactive demos, small tools (calculators, counters), data-backed lists — everything
rungs 01–08 prove — plus the first brownfield patient imported and re-shipped.
The claim: **if it's a page, you can build it here.**

## The depth guarantee (thousand-LOC class, by construction)
- **Templates are the substrate:** every creation derives from a template; the template
  library is the pre-solved knowledge (component trees, token systems, layout
  constraints, interactions, motion presets) — each template a gated document born from
  a rung. Generation = template skeleton + document events.
- **Depth by construction:** a generated site from a substantial template is
  500–2,000 LOC of emitted TSX — multi-component, token-driven, animated — before any
  prompt work happens.
- **The depth gate:** a generation passes only if it folds grammar-valid, emits ≥ N
  components, exercises the full ladder (structure → content → design system → style →
  motion), and reports zero unnamed refusals. LOC is the proxy for "not a toy";
  templates make the proxy deterministic.
- **First ten templates ship with the day pass** (hero/landing/product/list/tool/
  portfolio/dashboard-lite/marketing/import-demo/motion-showcase).

## Factory capacity
Standing swarm A–F: one agent per rung slice, one on gates, one on the launch face.
More agents = more scheduled slices per day; the merge discipline (gates, registers,
weekly merge, one tree) is what keeps parallel safe — proven by the relay swarm.

## August close (Aug 31)
Day pass live on Vercel with the four loops; rungs 01–04 green; first patient
imported; Paper diff v1 published; the launch face judged by the user — never
self-certified.

## Derivation doctrine (from CLAUDE.md §12, 2026-08-07)
Every creation derives from something — template, import, or remix; never a blank
slate. The derivation chain is journaled in the log (an artifact's history names its
source); remix, rethink, and reimagine are first-class verbs; depth is inherited from
the source. The corpus is the weight update — every accept, refuse, and remix tunes
the next generation. Templates and the family tree are the launch's compounding engine.

## Audit — state of the packet (2026-08-07, lane 31, mechanical only)

Each line's status is what a gate or a file system proved, never what a sentence
claimed. `PROVED` lines cite the verify.sh leg that ran green; `NOT PROVEN` lines name
the gate that does not exist yet; `BLOCKED` lines name the user act that stands in the
way. The face is never self-certified (law §9). Refresh 2026-08-07 evening: the paper
diff (lane 30) and the deploy spec lane (routed to lane 31, 5/5 closed) moved from
`NOT PROVEN`/unlisted to `PROVED`; rungs 05–08 added to the ladder line with their
own-gate closures and wired legs.

| Checklist line | Status | Evidence / the gate that would prove it |
|---|---|---|
| Four loops: create, view, motion, ship | **PROVED** | create = rung 01 leg (pointed doc folds, emits deterministically, builds, serves, reopen byte-identical); view = workspace shell legs (timeline panel, play); motion = rung 03 leg (play/playhead drag journal motion ops, evalAt readback, undo, reload byte-identical); ship = launch-loop leg (acquire → fold → preview → edit → propose → accept/refuse → publish → reopen, one typed packet, byte-deterministic publish, fold-equal reopen) — all green in verify.sh, 51 PROVED lines total as of the 2026-08-07 evening fold |
| Rungs 01–04 green | **PARTIAL** | rungs 01 (7/7), 02 (9/9), 03 (9/9) closed on green gates; rung-04 is proposal-only — spec and implementation wait on the patient, a user gate (WEEK-01: Tue Aug 11 "CHOOSE THE PATIENT"). The rung-04 line proves nothing until the patient is named. The ladder extends past the launch gate: rung 05 (data-backed list), 06 (multi-surface emit), 07 (two-device convergence) and 08 (prompt→app) closed on their own gates, each with a leg wired into verify.sh — the last cumulative run's reds were diagnosed live-writer contamination, zero gate defects (PM-01 record) |
| Deploy spec lane (eventual architecture) | **PROVED** (spec-only) | openspec/changes/deploy closed 5/5 on green gates (proposal: four tiers T0–T3, local-proof gate, refusal list; spec: tier contract + gate ledger metrics; tasks: build-lane slices each with a Verify command), and the change's own close condition holds: `openspec validate deploy` PASSes (delta-shaped requirements with scenarios). The build lane opens only when the local-proof gate is green — that gate is `NOT PROVEN` here, and no VM is rented before it. **NOTE:** `openspec validate --all` now passes 35/36 — the prose-spec changes this note once named (venues, rung-07..12, golem, design-system) all PASS after lane-01's delta-shape conversion (2026-08-07); the sole FAIL is rung-04, deliberately spec-free until the patient is named (its own proposal freezes that). Re-measured 2026-08-08. |
| First patient imported | **NOT PROVEN** | no import report exists; the report template is lane 22's first slice, BLOCKED on the same user gate. The honest line: `NOT PROVEN: no patient, no import, no re-ship` |
| Day pass live on Vercel, four loops | **NOT PROVEN** | no Vercel project or deploy config exists in this tree; DOCS/DECISIONS.md T24 rules Vercel hosts the publish lane and the day-pass demo face, but nothing is deployed. This is the August-close line |
| First ten templates ship with the day pass | **NOT PROVEN** | no template library exists — `templates/` is not in the tree. The depth guarantee (500–2,000 LOC emitted from a gated template) is a contract without a first instance. Templates are the launch's compounding engine and the widest gap in this packet |
| Paper diff v1 published | **PROVED** (presence + lane gate) | DOCS/PAPER-VS-VALORIC.md exists on disk (draft v1, dated 2026-08-07) and lane 30 closed its gates on it (two PASS sessions). The diff's *judgment* — whether the surface comparison stays honest at launch — is a reading, not a gate; a verify.sh leg does not exist for it and none is owed (it is a document, not a behavior) |
| Launch face judged by the user | **BLOCKED** | the face is served (:4173) and the rung apps serve as session evidence (:4185 rung-05 reload E2E, :4186 rung-06 react host mounts; the launch-loop demo served on :4184); the visual verdict is the user's (CLAUDE §5), and no verdict has been recorded in tasks/state.json |
| Factory capacity (standing swarm) | **PROVED** | the 12-lane board is gated: `node tasks/swarm/check-swarm.mjs` PASS (12 lanes, cap 150000, disjoint owned paths, acyclic deps, every open/parked change has a custodian) |

**The packet's honest close:** the four loops, the factory, the deploy spec lane, and
the paper diff are proved; the revenue contract (Vercel day pass), the depth engine
(templates), and the patient (rung-04) are not — each is gated behind a named
deliverable or a user act. The next three moves that unblock the August close, in
order: (1) user names the patient (Aug 11); (2) a template lane ships the first ten
templates — the only line on this board with no lane of its own yet; (3) the deploy
build lane opens on the local-proof gate (full `./verify.sh` PASS, the live-model
leg, rung 08, the user's face verdicts, and the two-device relay E2E), then the day
pass is a Vercel wiring task, not an architecture question.
