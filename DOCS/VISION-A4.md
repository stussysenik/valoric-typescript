# VALORIC — the final vision (2×A4)

Status: the hard lock, 2026-08-07. This paper is the contract: **what is stated here is
what will be built; until it is built, it says `NOT BUILT`; when the tree proves it, the
`NOT BUILT` line is struck with a gate, never with a sentence.** It supersedes nothing —
it is the check against which VISION.md, the factory, and every session are measured.
Where this paper and CLAUDE.md disagree, CLAUDE.md wins and this paper is the bug.

---

## 1. The one sentence (falsifiable)

**An idea, at any hour, in any mood — proposed, typed, judged, and shipped to every
lane — by one document and a factory that never sleeps.**

The falsifiable form: *an edit made in any of the three verbs is the same event on the
same log, and the other two see it immediately.* If a feature needs a bridge, a sync,
or an export to make that true, it is not built. `NOT BUILT` until the round-trip gate
proves it on disk.

## 2. The product — one document, three verbs

- **Point** (Figma), **wire** (Origami), **motion** (Framer) — three verbs, one typed
  document. No handoff between them: the handoff *is* the work, and it is eliminated.
- The document lives on the user's disk. All mutation is an **append-only event log**;
  state is `fold(events)` — pure, deterministic, replayable. Undo is a first-class read
  of the log. `NOT BUILT` until the replay gate (shuffle ≡ ordered) is green in both
  native and WASM legs.
- **Constructive modeling:** types represent only valid states; invalid states are
  unrepresentable by construction. Boundaries parse; downstream assumes structure.
- **The refusal culture:** the model proposes, the type system disposes. Every invalid
  edit is refused with a name before it can damage the document; the refusal is shown
  before the append, and the log records that it was refused.

## 3. The machine — memory, not programs

- The **log is the memory**; the kernel is the processor; projections (canvas, code
  view, emitted output, CAD viewport) are **registers** — derived, disposable, always
  recomputable from memory. Users bind to memory at any node path: read, propose,
  replay. Smalltalk made everything live; Valoric makes everything *replayable*.
- **The cold/hot law:** cold code (kernel, grammar, the three-verb instrument) is never
  generated; hot code (everything emitted) is never hand-edited. The cold GUI *is* the
  runtime: the document plays itself in the preview; published artifacts are
  projections, never rewrites.
- **The kernel stays small because it is the invariant:** target ≤ 5k LOC Rust,
  verified once (the Lean venue), frozen format (v0.x contract). Domains are
  vocabularies on the same VM, never new engines.
- **The matrices:** layout is solved — a few constraint types (equal, proportional,
  padding, min/max, align, distribute) as sparse linear systems per projection.
  Constraints are events; the solver is cold; matrices are derived.
- **Memory discipline (the performance creed):** be in charge of memory (ownership,
  arenas, no GC pauses); resolve it (the log is the only persistent memory; projections
  flush on invalidate); don't run longer than it needs (lazy replay); always close
  after yourself (RAII, bounded lifetimes). The machine stays fast at decade scale
  because it is memory-shaped, not feature-shaped.

## 4. The factory — Golem and the farm

- **Golem** is the third creator: the agent that proposes edits to the same log the
  human trusts. The human reviews in minutes; the work arrives as a proposal, never as
  a surprise.
- The **agentic software factory**: design consultation and creation, remote, at any
  time, with the human's mood and energy as the scheduling constraint. The farm works
  while the human sleeps; the human engages when sharp. This is the 24/7 Pentagram.
- **The behavioral contract:** the farm receives a named need, creates a bounded work
  order, proposes against a named document head, runs its gates, and returns a review
  packet. It may prepare work while the user is away, but it never silently publishes,
  spends uncapped budget, changes protected decisions, or destroys history. `NOT BUILT`
  until queue durability, idempotent retries, cancellation, cost accounting, and a real
  return-to-review behavior are proven.
- **Quality is gate-shaped, not hand-shaped:** every lane ships with its provisioned
  eval suite the way every `verify.sh` leg ships with its test. A green gate beside an
  honest `NOT PROVEN` is worth more than a green gate that implies more than it tested.
- **The corpus is the moat:** every generation, every refusal, every acceptance is
  journaled preference data that compounds per project. The moat is the log, the gates,
  and time — not the language, and not secrecy.
- **The generation ladder:** structure → content → design system → style → motion.
  Each layer machine-verifiable (grammar, text, tokens, CSS, timeline events). Less is
  more: ship the first three layers correctly; the last two are parameter functions.

## 5. The lanes — one roof, many venues

- **The building:** one platform, sixteen venues, each with a versioned contract and
  tests at its boundary, sharing the building's infrastructure — the log, the grammar,
  the gates. The glue between the venues is the document.
- **The dental procedure (universal IR):** import lanes process greenfield and
  brownfield codebases — TS/JSX, Vue, Svelte, HTML/CSS, Dart/Flutter today; game
  assets, CAD (STEP/DWG), Unreal scenes as venues. Hard limit: up to ~50k LOC / ~400
  files / ~200 components per import. Every unmappable construct is a named refusal.
  Every studio's codebase is a patient; the patient's mouth is the market.
- **Emit lanes:** react, flutter, svelte, vue (built); game lane via Haxe (rung 12 built —
  deterministic target-blind emit, gate-green 4.1–4.6; OpenFL-on-HTML5 run and the
  visual verdict NOT PROVEN — user gates; Haxe → Lua/Unreal `NOT BUILT`, ladder wins);
  Apple lane via App Intents (the farm's hands inside the OS); commerce lane of
  rendered, unreal-class sites (venue 15 built — the site is the preview, pack-law
  publish 15.1–15.6 gate-green; WebGPU rendering verdict and the visual verdict NOT
  PROVEN — user gates; real storefront corpora NOT PROVEN); CAD/BIM viewports for
  architects and engineers.
- **Every output is a function call:** artifacts are typed contracts with versioned
  signatures — callable by agents, lanes, and users; the farm's tools speak MCP.

## 6. The economics — a gym for creators

- **Chelsea Piers model:** nobody buys the building; everyone buys access to capacity.
  Day pass (free, everything visible, one agent session) → membership (working
  creators) → coaching (agent-hours and farm capacity, priced by usage, not by entry).
- **Sell judgment, not just production:** the expensive tier is the Braintrust — 24/7
  peer-grade review of the work, accepted/refused, all of it tracked.
- **Revenue → philanthropy:** the moat is velocity, not secrecy. Once the corpus and
  the gates are entrenched, the IR and the corpus become public goods — like LLVM,
  like the web. You don't donate money; you donate the machine that makes creation
  free.

### Economic hard lint

The tier names are a hypothesis, not revenue evidence. Before expanding venues, the
factory must name the first paying wedge, the value event that causes payment, the unit
that is metered, the provider-cost ceiling, and the expected gross-margin floor. The
first experiment should test whether a user pays for a completed artifact, reliable
overnight progress, or expert judgment. `NOT PROVEN` until a real user completes and
repeats one of those value events.

## 7. The discipline (unchanged from the law)

- TypeScript + Rust, closed set for the core (T1, amended by contract per T24).
- Gates, not sentences; red before green; one atomic batch ≤ 100 LOC per unit.
- Nothing load-bearing lives in chat; directions go to disk the same session, dated.
- The face is never self-certified: build, serve, state what was verified mechanically,
  stop. The user judges.
- The endgame — hardware — is the last venue, opened only when the document is frozen
  enough to survive physical embodiment; hardware is where a second definition of the
  document fossilizes.

## 8. The completion contract

The paper is done when every `NOT BUILT` above is struck by a gate in `verify.sh`, and
the tree answers the falsifiable form: *an edit made in any verb is the same event on
the same log, and the other two see it immediately.* The factory is not commercially
proven by internal gates alone: one named user must complete, repeat, and pay for a
value event, with queue reliability and gross-margin evidence. Until then, this paper
is the check: every session works toward it, and nothing ships that fights it.

**The decade closes with the sentence this paper opens with — proposed, typed, judged,
shipped, by one document and a factory that never sleeps.**
