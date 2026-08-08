# Proposal: read — the time read (VISION §5)

> **Status:** proposed 2026-08-08.
> **Named by:** VISION.md §5 ("Time is a first-class read … What remains is
> the read: a panel that turns that recorded history back into insight"),
> VISION.md §10 (the timing read is how the product shows its own history
> honestly), PRODUCT-FULL §11 (History — undo is a read of the log).
> **Depends on:** the ledger (timing read), the golem seam
> (`ts/golem/index.ts`), the history dock (`ts/workspace/history.ts`).
> Nothing else.

## Strongest objection

The log already records everything — every event carries the injected
wall-clock `t`, every op knows its gesture, every golem proposal knows
whether it was accepted or refused — and nothing reads it back. The history
dock shows *what* happened; the time read shows *how long it took and what
the model did*. Without this change, VISION §5's payoff — "people will
change how they work if you show them their own history honestly" — stays
an unused read: the data exists, the panel does not.

## Why

The timing read is the honest feedback loop the whole product claims: how
long did that gesture take, how many events became one op, where did the
session stall, what did the model propose and what got rejected. Redux
DevTools proved the pattern; here it is not a debug panel bolted on — it is
a read of the same structure that already holds the document. The two lanes
are the two reads the log answers today: the gesture/timing read
(events → ops → durations → stalls) and the golem read (proposals →
accepts → refusals → rejection rate). Both are pure derivations of the
folded history, provable headless.

## What this refuses

- **No second history.** The read is a projection of the log; a parallel
  timeline stored in the shell is refused (`read_second_history`).
- **No browser-only law.** Both panels' derivations are pure functions over
  the history seam — the panel render is a thin shell over them, and the
  gates are headless.
- **No fabricated numbers.** Every figure the panel prints is derived from
  logged `t`s; an estimate or a placeholder is refused (`read_invented_metric`).
- **No shared-file collisions.** Each lane owns its own module + test file;
  `shell.ts` stays the wiring lane's file.

## Evidence today

- **FACT:** `core/src/analysis.rs` already analyzes event logs
  (the hostile-corpus seam proved it; `analysis_unordered_log` in
  `core/src/wasm.rs`); the ledger's timing read is a core capability.
- **FACT:** `ts/golem/index.ts` carries the mock tape and the rejection
  leg ("To simulate an honest non-zero rejection rate, let's make 2 of the
  mock prompts invalid") — the accept/refuse outcome is in the log.
- **FACT:** `ts/workspace/history.ts` renders the branch read-only; the
  timing/golem reads are not derived anywhere.
- **FACT:** VISION §5: "the fold never reads `t`" (T5) — the read is a
  query *beside* the fold, so it can never drift from the document.
- **INFERENCE:** two small derivations + two panels land the read without
  touching the core or the format.
- **HYPOTHESIS:** the time read makes hot reload visible as numbers, not
  adjectives — the falsifier's "129 events / 44 ops" becomes a live panel.

## Open questions

1. Where the panel lives: a fourth dock beside History, or a tab inside it?
   Draft: a sibling dock toggled from the same toolbar control family (0.8).
2. What "stall" means: a gap between consecutive `t`s above a threshold —
   which threshold? Draft: > 3× the median inter-event gap, printed with the
   number (0.7).
3. Does the golem read need the live provider or the mock tape? Draft: both
   — the seam is provider-agnostic; the read derives from the log, never
   from the provider (0.85).

## What closes it

The decision lands in `DOCS/DECISIONS.md` as a proposed T-number (promotion
is the user's act), the two lane specs ship with red-first gates in
`tasks.md`, and the panels render what the derivations prove. `NOT PROVEN`
until then: the live-browser feel of the panel, the user's verdict on what
the read shows.
