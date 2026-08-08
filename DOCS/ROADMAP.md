# ROADMAP — semantic releases, with dates

Written 2026-08-02. `DOCS/VISION.md` is where we are pointing; this file is *when*, and
how much has to be true before a version number is allowed to change.

Every release below now has a specified change under `openspec/changes/` — proposal,
requirements with scenarios, and numbered tasks each carrying its own gate. `DOCS/PICKUP.md`
maps release → change directory and is where a fresh session starts.

**A version is not a mood.** Every release below names a gate — a script that exits
non-zero — and the release does not happen until that gate is green in `verify.sh` and
the NOT PROVEN list no longer contains the thing the release claims. Dates are targets;
gates are conditions. A date slips before a gate does.

Semver here reads: **minor = a new verb the document can be edited with, or a new leg it
can be emitted to. Patch = the same verbs, more correct. Major = the format is frozen.**

---

## Build position, re-baselined 2026-08-08

The dates below are targets; the gates are conditions. The statuses were audited
against the tree on 2026-08-08 (changes ticked, verify.sh legs, openspec 43/43,
cumulative gate green — 119 PASS + 73 PROVED lines, 0 FAIL). The build is ahead of the
dates: every version's mechanical gate exists or is within a handful of in-flight
tasks. What the statuses below cannot say is user-verdict; every line that needs a
human eye says so.

| Version | Gate | Status 2026-08-08 |
|---|---|---|
| v0.1.0 "the log holds" | fold, invert, DAG, canonical, capacity | **CLOSED** — ledger 29/29, durable 11/11, merge 12/12, removal 16/16, clock 9/9; FORMAT.md third-party parseable; fold/replay/invert/capacity legs green in the cumulative gate |
| v0.2.0 "one panel" | TS binding + first panel, pnpm check zero | **BUILT** — canvas 13/13, workspace 42/43, mvp 12/12, nav 9/9, verbs 10/10; gesture→op→undo→redo through WASM wired; face served, verdict is the user's |
| v0.3.0 "three verbs" | no bridge/sync/export in the call graph | **CLOSED** — verbs 10/10, workspace statechart; the falsifiable claim is a mechanical grep, per the verbs change's gate |
| v0.4.0 "IR is document data" | expr trees in the log, deterministic native+wasm32, v0.1.0 format still parses | **PARTIAL** — expr 12/12 closed (core/src/expr.rs), clock trees closed; rules 5/10 in flight (layout rules + motion curves as expr trees) |
| v0.5.0 "first emit: React" | import, edit, emit, undo across the boundary | **CLOSED** — emit-react 9/9; ts/adapters/react/ import+read+emit+roundtrip; react-reader leg green; rung-06 multi-surface |
| v0.6.0 "second emit: Flutter — the IR proved" | one document, two emits, no target branch in core | **CLOSED mechanically** — emit-flutter 12/12; `Flutter emit (always)` leg green in verify.sh; target-blindness absence greps wired (core/ contains neither react nor flutter); real `flutter build bundle` NOT PROVEN — toolchain absent on this machine |
| v0.7.0 "the golem proposes" | proposals as w:golem ops, rejection readable, rate measured | **CLOSED mechanically** — golem 11/11; rate suite (test-gl-rate.ts) wired; the "grammar too tight → decision" finding rides on the corpus (agentic-loop), not yet measured |
| v1.0.0 "arbitrary applications" | five panels, format frozen, replication as paid tier | **PARTIAL** — see the v1.0.0 section for the exact remainder |

The Haxe adapter is a fourth emit (target-blind, six named refusals, absence-grep
wired) — past the Flutter proof, every further emit is a projection lane, not a
milestone.

---

## The through-line: the IR is the product

The panels are not five features. They are five *views of one intermediate
representation* — a typed AST that lives in the log as ordinary document data. Point at
a box, wire a signal, describe a curve, generate with a model, emit a React tree: each
is a different projection of the same expression graph, which is why they compose
instead of integrating.

That is the whole bet, and it is why the emit targets are on this roadmap rather than
after it. **A second emit target is the only honest proof that the middle is an IR and
not a React app in a trench coat.** React alone proves nothing — the IR could be a thin
wrapper over JSX and no gate would notice. Flutter is a different widget model, a
different layout algebra, and a different runtime; if the same document drives both, the
IR is real. That is why v0.6.0 exists and why it is not optional.

The lambda-calculus / category-theory framing is not decoration either — it is the
reason the panels commute. An expression tree with pure evaluation gives you
substitution (generation), inversion (undo), and composition (wiring) as *one*
mechanism. Most tools have three subsystems there. We have one, and the cost of adding
the fourth verb is a projection, not a product.

---

## v0.1.0 — "the log holds" — target 2026-08-30

**Headless. No face. Nothing to demo and nothing claiming to be.**

The whole of `openspec/changes/ledger/` §1–§9: fold, coalescing, invertible ops, the
version DAG, canonical serialization, the timing read, the 36,000-event capacity bound.

- **Gate:** `./verify.sh` exit 0 with `cargo test` covering the 10,000-pair invert
  property test, the drag→one-op scenario, undo-restores / sibling-on-edit / redo-
  impossible-after-fork, byte-identical round-trip, and a printed fold time under 6s for
  36k events on native *and* wasm32.
- **Also required:** `DOCS/FORMAT.md`, one page, sufficient for a third party to parse
  the log without reading Rust.
- **Status:** CLOSED — see the re-baseline table above; the old §4–§9 were delivered
  by the ledger/durable/merge/removal changes.

## v0.2.0 — "one document, one panel" — target 2026-09-27

The TypeScript binding (§10) and the first canvas panel. One verb only — pointing.

- **Gate:** `pnpm check` at zero, and a TS test driving gesture → op → undo → redo
  through the WASM binding with no state held on the TS side.
- **Face:** the first screenshot the user judges. `CLAUDE.md §9` applies from this
  release forward; there is no "it's early" grace period.

## v0.3.0 — "three verbs" — target 2026-10-25

Wiring and motion join pointing. Three panels, one log.

- **Gate:** the falsifiable claim from `CLAUDE.md §1`, mechanized — an op written by the
  wiring panel is read by the canvas and the motion panel in the same fold, with no
  bridge module, no sync call, and no export step anywhere in the call graph. A grep
  test proves the absence.

## v0.4.0 — "the IR is document data" — target 2026-11-22

Expression trees stored *in* the log: layout rules and motion curves as pure trees over
the document, evaluated by the core. `VISION.md §3` stops being `NOT BUILT`.

- **Gate:** an expression tree round-trips through canonical serialization; evaluation is
  deterministic across native and wasm32; **and the v0.1.0 format still parses** — this
  release adds a node kind, it does not break the format.

## v0.5.0 — "first emit: React" — target 2026-12-20

Document → a running React application. Adapter in, adapter out, both writing ops
through the same path a human drag takes.

- **Gate:** import a React tree, edit it in all three panels, emit it, and the emitted
  app renders the edits. Undo works across the import boundary because the importer
  wrote ops like everyone else.

## v0.6.0 — "second emit: Flutter — the IR proved" — target 2027-01-31

The same document drives a Flutter app. This is the release that falsifies or confirms
everything above it.

- **Gate:** one document, two emits, no target-specific branch inside the core. A grep
  test proving `core/` contains neither `react` nor `flutter` is part of the gate — if
  the IR needs to know its target, it was never an IR.

## v0.7.0 — "the golem proposes" — target 2027-02-28

Model proposals as ordinary ops tagged `w: "golem"`, through the identical grammar gate
a human's edit faces. The accept/reject record is already in the log by construction
(`VISION.md §5`).

- **Gate:** a rejected proposal leaves the document byte-identical and the rejection
  readable from the log. Plus the honest one: measure the rejection rate. If the grammar
  rejects so often the loop is annoying, `VISION.md §10` says the grammar is too tight,
  and that finding ships as a decision, not as a hidden retune.

## v1.0.0 — "arbitrary applications" — target 2027-04-30

Five panels. Format frozen. Local-first replication as the paid tier.

- **Gate:** the format is frozen — a v0.1.0 log opens in v1.0.0 unchanged — and a
  document authored offline on two machines converges without a server round-trip, under
  a property test, not an assertion.
- **Remainder, re-baselined 2026-08-08 — what actually stands between this tree and
  the gate:**
  1. **The freeze discipline.** The v1.0.0 gate is a property, and properties are
     bought by discipline, not by the date: a standing leg folds the oldest committed
     fixture (a v0.1.0-era log) on every `./verify.sh` run, and every canonical-format
     change from this re-baseline on is a format delta recorded in `DOCS/FORMAT.md` —
     appended, never rewritten. The text, rules, and read changes in flight are the
     last node kinds that may land before the freeze is declared.
  2. **The fifth panel: the time read.** `openspec/changes/read/` 2/10 — history as a
     pure query beside the fold (VISION §5). The history timeline dock exists in the
     shell; the read lanes (read-timing, read-golem) are the mechanical remainder.
  3. **The projection lanes' close.** `openspec/changes/projections/` 0/13 (import
     svelte/vue/tokens + registry), `edit/` 23/24, `workspace/` 42/43,
     `design-system/` 9/10, `model-contract/` 6/7. All red-first in their lanes.
  4. **The user gates.** The patient (rung-04, WEEK-01 Tue Aug 11); the face verdicts;
     the day pass live on Vercel (LAUNCH-01); the commercial gate (model-contract
     7.1 — the paid tier's price/margin, or an honest NOT PROVEN).
  5. **The learning loop.** `agentic-loop/` 0/15 — CLAUDE.md §15 law without the
     corpus (one record today). The law makes a session that acts without reading a
     guess; the loop is `next[0]` and the release chain's named blocker.
- **Replication half, already green:** relay 16/16 + relay-clone 8/8 closed —
  concurrent sync serialized per project, `replay(shuffle(events)) == replay(events)`
  property wired. The paid tier is a seam with a gate, not an architecture question.
- **NOT PROVEN:** the format-freeze property itself (no fixture predates the current
  format), real `flutter build` (toolchain), the user verdicts, the commercial gate.

---

## What sets these dates

One person plus agents, `<100 LOC` per verified unit, one gate per unit. The observed
rate on 2026-08-02 was three units closed in a day from an empty repo, but those were
skeleton, events, and fold — the easy end. §4–§6 (coalescing, invertible ops, the
version DAG) are where the real thinking is, and they are budgeted at roughly a week
each rather than a day.

The dates assume nothing is committed to that is not in this file. Every "while we're in
here" is a slipped date, spent.
