# ts/motion/ — typed motion (car-part: studio)

OWNS:
Typed motion and the motion-curves read lane. `index.ts` owns the typed motion
boundary and evaluator: `MOTION_CURVES = linear/ease-in/ease-out/ease-in-out`,
`CURVE_CODE`, `MotionSpec`, `Motion`, `createMotionPath`, `parseMotionTarget`,
`parseMotion`, `renderMotion`, `evaluateMotion` (the fixed-point mirror of
`core/src/expr.rs` `motion_value`, `FX=4096`, `fx2`), and the typed ops
`createMotionOp` / `updateMotionOp` / `removeMotionOp` / `emitMotionEvent`.
`curves.ts` owns the motion-curves read lane (`motionCurves`, `readMotionCurve`,
`MOTION_PREFIX='expr/motion/'`, `MotionCurveRead`, `Refusal`) — reads the curve
tree through the core `evalAt` seam, never re-implements the evaluator, with named
refusals `rules_motion_unreadable`, `rules_motion_nondeterministic`,
`rules_no_format_break`.

REFUSES:
- Will not guess an unreadable/nondeterministic curve — refusals are named and
  byte-neutral (a read changes no log).
- Will not re-implement the evaluator (`rules_second_evaluator` — by construction
  the module calls `evalAt`, never parallel arithmetic).
- Will not let a motion token fall outside the closed sets (active, positive
  duration, non-negative trigger, curve 0..3) — anything else is not a motion at
  the boundary.
- Will not leave a half-node behind on remove (`motion:remove` clears every token).

INTERFACE:
From `ts/motion/index.ts`: `createMotionPath`, `parseMotionTarget`, `parseMotion`,
`renderMotion`, `evaluateMotion`, `createMotionOp`, `updateMotionOp`,
`removeMotionOp`, `emitMotionEvent`, `MOTION_CURVES`, `CURVE_CODE`, `MotionCurve`,
`MotionSpec`, `Motion`, and re-exported `motionCurves`, `MOTION_PREFIX` from
`curves.ts`. From `ts/motion/curves.ts`: `motionCurves`, `readMotionCurve`,
`MOTION_PREFIX`, `MotionCurveRead`, `Refusal`. The shell journals through these
via `ts/workspace/edit-timeline.ts` and `edit-motion.ts`.

DONE-LIST:
Mechanically proven, with gate:
- `node --experimental-strip-types --test ts/motion/test-curves.ts` — curve tree
  folds grammar-valid and the reader reads `expr/motion/*` through the seam with
  the clock; determinism (same inputs → same output twice + reload replays
  byte-identically); clock-is-input; `rules_no_format_break` never fires; unreadable
  curve refuses by name byte-neutral; no second evaluator (seam parity on a live
  `LogEngine`). Prints the `NOT PROVEN` line for the wasm32-leg determinism
  re-measure.
