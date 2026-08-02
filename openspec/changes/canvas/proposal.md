# Proposal: canvas — the pointing verb, and the first face

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.2.0 — "one document, one panel" (`DOCS/ROADMAP.md`).
> **Depends on:** `ledger` §1–§10 closed and gate-green. T3 (local-first), T6 (four
> layers, dependencies point downward only).

## Why

`ledger` proved the document can be held. It cannot prove anyone can *edit* it, because
there is no one to edit it with. This change adds the first of the three verbs —
**pointing** — and with it the first surface a human sees.

One verb, deliberately. Three panels built at once would let a shared assumption hide in
all three; one panel forces the seam between shell and core to be real before anything
depends on it. The gate that matters here is not "the drag works" — it is **the shell
holds no document state**, proved mechanically, because every later panel inherits that
property or the claim in `CLAUDE.md` §1 dies quietly.

`CLAUDE.md` §9 (Face Law) starts binding at this release. There is no "it's early".

## What Changes

A TypeScript surface under `ts/`, rendering the folded state and dispatching intents.

- **A canvas panel.** Renders `fold(events)` — boxes with `x`, `y`, `w`, `h` read from
  the same generic `path -> field -> i64` state the core already produces. No document
  schema is added; the panel reads the fields it knows and ignores the rest.
- **Gesture → marks → events → one op.** Pointer-down appends `MarkOpen`, each move
  appends a `Set`, pointer-up appends `MarkClose`. `coalesce` turns the whole drag into
  exactly one reversible op. The shell never constructs an `Op`.
- **Undo / redo as reads.** ⌘Z and ⇧⌘Z call `History::undo` / `redo` through the
  binding. No stack exists on the TS side; there is nothing there that *could* hold one.
- **`UI = f(state)`.** Every render is a pure function of the folded state. The shell
  owns exactly one mutable cell: the handle to the core. Selection and hover are
  ephemeral view state and are named as such.
- **The timing strip.** The analysis read from `ledger` §8, shown: gesture duration,
  events-per-op, time since last op. It exists here rather than later because it costs
  one panel and it is the cheapest proof that `t` was worth carrying.

## What This Change Does Not Do

- **No wiring, no motion.** Two verbs stay unbuilt and are refused by name until v0.3.0.
- **No model.** `w: "golem"` remains a tag nothing writes.
- **No persistence UI.** The log is in memory; a document does not survive reload. That
  is a printed NOT PROVEN line, not a hidden gap.
- **No multiplayer, no server.** Nothing opens a socket.
- **No component library.** The face is built from the design decisions this repo makes,
  not from a kit that decides them for it.

## Success criteria

- A drag of any length is one op and one undo.
- A grep gate proves the shell contains no business logic: no re-implementation of
  `fold`, `invert`, or `coalesce`, and no document field written outside the core.
- `pnpm check` at zero with no `any` and no `as` outside the parse boundary.
- The user looks at a screenshot and judges it against `CLAUDE.md` §9. **That judgment
  is a `REVIEW` sitting and is never self-certified.**

## Open questions for the user

- **Coordinate units.** The core is integers-only (floats are unrepresentable by
  construction). Recommendation: the canvas works in whole device pixels and the
  document stores them directly — no fixed-point scale until a design needs sub-pixel.
  *Confidence 0.85.*
- **What a "box" is.** The core refuses a document schema. Recommendation: the panel
  treats any path carrying all of `x`,`y`,`w`,`h` as drawable, so the schema lives in
  the *reader*, not the format. *Confidence 0.8.*
- **Reload.** Recommendation: leave the log in memory for v0.2.0 and let the gate print
  it. On-disk persistence is one small change and it is not this one. *Confidence 0.9.*
