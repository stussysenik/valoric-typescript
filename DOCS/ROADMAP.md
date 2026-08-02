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
- **Status 2026-08-02:** §1, §2, §3 closed. §4–§9 specified, unimplemented.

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

---

## What sets these dates

One person plus agents, `<100 LOC` per verified unit, one gate per unit. The observed
rate on 2026-08-02 was three units closed in a day from an empty repo, but those were
skeleton, events, and fold — the easy end. §4–§6 (coalescing, invertible ops, the
version DAG) are where the real thinking is, and they are budgeted at roughly a week
each rather than a day.

The dates assume nothing is committed to that is not in this file. Every "while we're in
here" is a slipped date, spent.
