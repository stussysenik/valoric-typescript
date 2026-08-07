# Robust audit (lane 25) — sweep 4: the rung-08/07 surfaces, the workspace gate, and the design seam

Read-only sweep per CLAUDE.md §13 across the surfaces that landed after
sweep 3 (rung-07, rung-08, media-factory roundtrip, workspace gate.ts,
design tokens). Three failure classes: unhandled states, unnamed refusals,
offline-first breaks.

## FINDING 1 (P2, FIXED same session) — rung-08 runtime's undo/redo journaled FIXED timestamps

`apps/rung-08/runtime.ts` (authored this session, lane 09): `undo()` and
`redo()` journaled their inverse gesture with the hard-coded stamps t=2 and
t=3. The law (surface.rs: the clock is supplied, never read; the gate must
never share a millisecond between two gestures) is broken the moment the
user undoes twice — two inverses would carry the same `t`, and the merge
law's total order `(t, w, kind, payload)` would tie-break by content, not
by chronology. The byte-determinism of the single-undo gate masked it.

FIX (in-session, lane 09): `Rung08Runtime.boot(io, now)` takes the caller's
clock, house pattern exactly (rung-02's `now: () => number`); undo/redo
stamp `this.now()`. Probed live: undo journals t=1001, redo t=1002,
distinct. Both gates still 7/7, oxlint/tsc clean, build green, leg PROVED.

## CHECKED CLEAN — no new findings

- **rung-07 adoption law** (`apps/rung-07/runtime.ts:144 adopt`): merged
  bytes are replayed into a FRESH engine and pass `rebuildDag` BEFORE any
  byte of the local log changes; a refusal returns `replay refused
  <rule>: <path>` and the old engine survives. The lane-25 sweep-2 P1 shape
  (validate-after-write, discarded refusal) does NOT recur here — the
  live builder implemented the law correctly.
- **workspace gate** (`ts/workspace/gate.ts` + test-gate.ts): all 13 spec
  criteria are mechanical checks with named failures, and the three
  non-mechanical claims (first render <100ms, visual quality, kid-bar
  scenarios) are printed `NOT PROVEN`, never implied. The scan test is a
  real coordinate assertion (1440×900 layout regions), not a grep.
- **design seam** (`ts/design/tokens.ts`): closed scales, no catch, no
  throw, no literal paint; the token-seam lane's own grep gate is the
  binding check.
- **media-factory roundtrip** (live lane 19, read-only glance): refusals
  are typed and threaded through the report shape (`checkpoint.refusal`,
  `reviewRefusal`) — the named-refusal discipline is present in the
  in-flight code; final audit waits for the lane to settle.

## NOT PROVEN (unchanged board honesty)

- Visual quality everywhere — the user's verdict (Face Law).
- rung-08's live-model leg — tape only; golem seam measures it separately.
- media-factory's full surface — lane 19 is mid-build; audit after settle.
