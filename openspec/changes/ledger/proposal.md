# Proposal: ledger — the event core

> **Status:** proposal + spec, no code until the user approves.
> **Depends on:** T1 (languages), T3 (local-first), T5 (wall time is data) — all
> `proposed`, none contested. Per factory rule, spec may be written; a contested
> dependency would block it.

## Why

Everything this product claims rests on one structure. Undo, redo, branch, diff,
replay, multiplayer convergence, the golem's accept/reject corpus, and the whole
DevTools-grade analysis surface are **reads of the same append-only log**. Build six
subsystems and they drift; build one and they cannot.

The Haxe tree already sized this exact structure and proved several of its laws
(`~/Desktop/valoric/openspec/changes/ledger/proposal.md`,
`specs/gesture-undo/spec.md`, `changes/clock/proposal.md`). This change ports the laws,
not the code, per T2.

## What Changes

New Rust crate `core/` compiled to WASM, plus a thin TypeScript binding.

- **Typed events, keystroke/pointer-granular.** Each carries `seq` (monotonic), `t`
  (injected wall-clock ms, **never read by the fold**, T5), `w` (writer: `human` |
  `golem` | `import`), `kind`, and payload.
- **Coalescing into named reversible ops.** Same writer, same path, gap < 12ms coalesce
  into one `Op`. A `Mark` event is the only coalescing break: pointer-down opens a
  gesture, pointer-up closes it, and the whole drag becomes exactly one reversible op.
- **`Op` / `invert` / `applyOp`.** Undo is `applyOp(state, invert(op))`. There is no
  undo stack.
- **Version DAG over the log.** Immutable versions, one head pointer, branching
  emergent — editing from a non-leaf head *is* what a branch is. Edit-after-undo creates
  a sibling; the undone branch is never destroyed. History capacity is unbounded because
  history is the log.
- **Canonical serialization.** RFC 8785-style canonical JSON, byte-stable,
  human-diffable. Round-trip byte-identity is a gate. This is the format a third party
  must be able to parse from a one-page document.
- **Uniform writer discipline.** Human edit, model proposal, and import commit through
  the same op path. A proposal is an ordinary op with `w: "golem"`.
- **The analysis read.** Because `t` is on every event, the log answers: per-op wall
  duration, gesture duration, events-per-op, time between ops, per-writer breakdown, and
  the session timeline. This is a **pure query over the log**, not instrumentation
  sprinkled through the code, and it is why the DevTools comparison is structural rather
  than cosmetic.

## What This Change Does Not Do

Each is refused rather than approximated:

- **No UI, no canvas, no chrome.** Headless crate + bindings only.
- **No document schema.** Events carry opaque-but-typed payloads; the node/graph/motion
  vocabulary is a later change.
- **No network, no sync, no multi-user.** CRDT-*shaped* (commutative op application is
  a property test), not CRDT-implemented.
- **No model integration.** `w: "golem"` exists as a writer tag; nothing calls a model.
- **No structural sharing claim.** The fold is correct before it is fast. If sharing is
  not implemented, the gate says `structural sharing NOT PROVEN` beside its green.

## Success criteria

- A student session implements from the spec alone, zero clarifying questions.
- All gates green from a clean clone.
- Same event log ⇒ byte-identical serialization and identical folded state on every
  run, in native Rust and in WASM.
- 36,000 events (60Hz × 10min) fold in < 6s — the capacity bound inherited from the
  Haxe ledger, so 60Hz input replay is a property of the format, not a later rescue.
- A one-page `DOCS/FORMAT.md` sufficient for a third party to parse the log.

## Open questions for the user

1. **Timestamp source.** `t` is injected by the caller, never read from a wall clock
   inside the core (T5). Recommend the shell passes `performance.now()`-derived integer
   ms. (0.9)
2. **Gap threshold.** 12ms is inherited from the Haxe coalescing law. It is one frame at
   ~83Hz — tight enough that two deliberate keystrokes never merge. Recommend keeping
   12ms so both trees agree. (0.85)
3. **Snapshot cadence.** Folding from genesis is O(n) and 36k events is fine; a
   1000-event snapshot cadence would make it O(1)-ish but adds a second thing that can
   be wrong. Recommend no snapshots in v0, revisit when a real document exceeds the
   capacity bound. (0.8)
