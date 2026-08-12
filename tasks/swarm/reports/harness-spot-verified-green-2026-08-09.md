# harness-spot slice 1 — independently verified green (agent G, 2026-08-09)

## Claim

The harness-spot slice 1 (the NLPCLI wedge, `ts/harness/**`, lane 04 / T50) is
code-complete and its five task Verify gates exit 0 on the current files.
Tasks 1.1–1.5 are ticked by the lane. This report is the independent
confirmation — the lane writer was live throughout, so no byte of the lane was
written by this session.

## Evidence (re-measured, not re-claimed)

- `test-log.ts` 5/5, `test-intent.ts` 7/7, `test-modes.ts` 4/4,
  `test-dispatch.ts` 6/6 — 22/22 on the current files.
- CLI gate (task 1.5): `cli.ts status` exits 0 and prints
  `PHASE` / `NEXT` / `parked: 24` plus the folded process log; `cli.ts "make it
  purple"` refuses `intents_unknown` and exits 1; `cli.ts --mode freeform`
  refuses `mode_unknown` and exits 1 (the mode contract is enforced at the
  entry, task 1.3).
- `npx oxlint ts/harness/` exit 0; `tsc --noEmit` clean on `ts/harness/**`
  (node `--experimental-strip-types` does not typecheck — the tsc leg is the
  gate, and it holds).
- Mode contract: the session-open entry carries the rendered profile
  (`MODE:` / `LOSS FUNCTIONS:` / `WRITE POLICY:`, sourced from
  `tasks/modes.ts`), asserted in `test-modes.ts`.

## The lane's design decision (recorded, not fought)

`promote` reuses the factory's own verb — `closeChange` / `resolveTask`
(`tasks/factory.ts`) — running the task's declared gate and recording it.
`deliver` and `review` refuse by name (`intents_unknown`) because the pack
seam (`ts/publish.ts`) needs a folded document State and the review-packet CLI
is app-specific; the stage-delivery pack is design.md's sequenced follow-on
delta 3. This is a defensible slice-1 resolution of the "adds no behavior"
constraint; it is recorded so the register does not re-derive it.

## FINDING 1 (P2) — spec Requirement 4's scenario over-reaches slice 1

`specs/nlpcli/spec.md` Requirement 4 (visual face is the user's act) carries
the scenario: *"deliver stage-3 emits the stage assets and the gate report,
prints NOT PROVEN for the visual verdict, and exits 0."* The current build
cannot satisfy it — `deliver` always refuses `intents_unknown`. The scenario's
behavior (assets + gate report as one inspectable value) is exactly design.md
follow-on delta 3 (the stage-delivery pack), sequenced after slice 1. The
spec scenario therefore demands a delta-scoped behavior inside slice 1, and
the mismatch is invisible to `check-spec-contract.mjs` (it checks wording, not
behavior). Reconcile by amending Requirement 4's slice-1 scope or deferring
the scenario until the pack delta lands — the spec lane's act (lane 01), not
the impl lane's.

## NOT PROVEN (unchanged, printed honestly)

- Durability — the process log is in-memory; replay across process restarts
  is explicitly excluded by tasks.md 1.1.
- Freeform natural-language parsing — closed grammar only; the NL boundary is
  the first follow-on delta.
- A real gate end-to-end — tasks.md 1.4's gate note names this as task 1.5's
  reach; `verify` spawns scripts via the factory's own `spawnSync` precedent.
- The visual verdict — the face stays the user's act (Face Law §9); the CLI
  prints handoffs and NOT PROVEN, never a self-certified verdict.

## Collision record (three-writer lesson, applied)

This session opened the slice expecting to build 1.4/1.5; a concurrent lane
writer landed `dispatch.ts`, `cli.ts`, `test-dispatch.ts` and the task ticks
(and rewrote `modes.ts` / `test-modes.ts`) while I was mid-draft. Per the
three-writer lesson I yielded: zero bytes of mine remain in `ts/harness/**`.
My own orphaned draft fixtures (`ts/harness/fixtures/`) were removed — the
lane's tests use temp-dir fixtures and reference nothing in `fixtures/`
(grep-verified). The writer was still live at fold time (`test-modes.ts`
mtimes 05:07 → 05:12), so the lane's close, its commit, and the cumulative
gate stay the lane's and the settled-tree's acts — not committed here.
