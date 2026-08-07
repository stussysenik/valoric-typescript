# Spec: rung-03 motion round trip

The falsifiable claim: **a playhead drag or a play run in the running
emitted app is document motion — typed ops journaled through the closed
motion seam, folded into the same state, read back by the same eased
evaluation the core uses, undone by the same undo, replayed by the same
reload.** The timeline in the app is a read of the document, never a second
model.

## 1. The hero document

GIVEN a blank log, WHEN a person describes an animated hero (one moving
element, one timeline with trigger/`at`, duration, curve; one `expr/clock`
expression driving the eased value), THEN the folded state passes the
grammar gate and the motion reads as typed motion nodes with pinned
literals (curve 0..=3, `at >= 0`, `duration > 0` — the closed seam).

- Every clock write carries `kind: 3` when absent (T23 boot law); a
  malformed write is refused by name, zero bytes.
- The eased value at any clock equals the core's `motion_value`/`evalAt`
  at the same clock (FX 4096 fixed point, pinned quarter-point literals) —
  the closed slice's parity law, unchanged.

## 2. The motion runtime

GIVEN the emitted app running in a browser, WHEN a person presses Play or
drags the playhead, THEN the runtime journals typed motion ops (trigger,
duration, curve, end — and the clock itself) through `ts/motion/index.ts`
and reads the eased value through the same typed evaluation.

- The frame readback is `evalAt(state, path, clock)` — the same function
  the core evaluator pins. No independent easing implementation in the app.
- A playhead position outside the pinned set is refused by name
  (`invalid_motion_at`, zero bytes) — the closed seam's law, unchanged.
- Undo: one undo restores the pre-drag timeline; the undo is a journaled
  `w:"human"` write.
- Reload: the log replays byte-identically; boot is clean (T23 — a refused
  replay never kills the boot).

## 3. The emit

GIVEN a state carrying motion nodes, WHEN `emitReactFiles` runs, THEN the
emitted hero carries its motion projection (`data-motion="start,end,
duration"`, the existing deterministic attribute) and the emitted app
imports the rung's motion runtime module.

- Emit stays deterministic: identical state → identical bytes.
- The timeline the app draws comes from the document's motion nodes — the
  emit may not invent a timeline the document does not hold.

## 4. The round trip (the gate)

1. Document folds grammar-valid.
2. Emit is deterministic and the timeline matches the document's motion
   nodes.
3. Simulated playhead drags (node leg) journal valid clock ops; the runtime
   readback equals `evalAt` at the same clock.
4. Undo replays to the pre-drag timeline.
5. Reload replays byte-identically, boot clean.
6. A refused token (out-of-set curve, negative `at`, zero duration) changes
   no byte and names the refusal.

## 5. Refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| Curve outside 0..=3 | `invalid_motion_curve` (seam law) |
| `at < 0` or `duration <= 0` | `invalid_motion_at` (seam law) |
| Clock write without `kind: 3` | `missing_kind` (T23 boot law) |
| A motion targeting a missing node | `orphan_motion` (seam law) |
| Any wire construct in the doc | `rung03_unwired` — the hero is motion-only |
| Unregistered emit target | `unregistered_source` (registry law) |

A refused act appends zero bytes and names the construct.
