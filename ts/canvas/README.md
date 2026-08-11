# ts/canvas/ — the rendering / composition surface (car-part: studio/canvas)

OWNS:
The per-frame rendering and composition surface. `app.ts` is the face: it
assembles the shell, owns the two core handles (`log`/`hist`), the pointer verb,
undo/redo, the timing strip, and the chat/golem loop — it holds no document
state, deriving everything per-frame. `binding.ts` is the WASM web-leg binding
(`core/pkg-web/valoric_core.js`) wrapping the core's `fold_events`,
`coalesce_events`, `canonicalize_log`, `analyze_events`, `eval_at`, `hash_op`,
`validate_op_against_state`, `validate_state`, `merge_events`, plus the
`LogEngine`/`HistoryEngine`/`RefusalError` classes and the `refusalFromThrown`
load-seam law. `gesture.ts` owns the pointing verb as a pure state machine
(`class Gesture`, kinds `mark_open`/`set`/`mark_close`), rounding every coordinate.
`painter.ts` owns pure canvas-2D projection + drawing (`drawScene`, `drawRulers`) —
the only module that paints. `render.ts` owns scene projection (`renderScene`,
`buildScene`, `resolveState`, `evaluateState`, `easedValue`/`FX=4096`, `hitBox`,
`nextBoxPath`, `getAnimTracks`) and the scalar/jit easing twin (`scalarEasing`).
`view.ts` owns the `CanvasView` shell and its `CoreHandle` seam. `timing.ts` owns
the pure timing-strip read (`timingStrip`, `renderTimingStrip`) over the core's
analysis query.

REFUSES:
- Will not hold document state (the shell/core owns it).
- Will not invent a color or size — every paint value resolves through
  `ts/design/tokens.ts` (`css()`, `font()`, `SPACING`, `STROKE`); no hex/px
  literal reaches a paint call.
- Will not import another panel (`render.ts` mirrors the easing table inline
  rather than spell `motion:`'s name — the panel-absence gate).
- Will not silently drop a corrupt log line — a torn trailing line is refused by
  name (`refusalFromThrown`, `corrupt_log_line`, per `DOCS/FORMAT.md` §1). Will
  not promote a raw throw to a rule.

INTERFACE:
Neighbors import from `ts/canvas/binding.ts`: `initWasm`, `foldEvents`,
`coalesceEvents`, `canonicalizeLog`, `analyzeEvents`, `evalAt`, `hashOp`,
`validateOpAgainstState`, `validateState`, `mergeEvents`, classes `LogEngine` /
`HistoryEngine` / `RefusalError`, types `State`, `Op`, `Event`, `Kind`, `Payload`,
`Writer`, `AnalysisResult`, `Refusal`, and `refusalFromThrown`. Scene projection
from `ts/canvas/render.ts`: `renderScene`, `hitBox`, `nextBoxPath`, `getAnimTracks`,
`Scene`, `DrawableBox`. Painting from `ts/canvas/painter.ts`: `drawScene`,
`drawRulers`. The verb from `ts/canvas/gesture.ts`: `class Gesture` + types
`Append`, `FieldsFor`, `Close`, `Settle`. Timing from `ts/canvas/timing.ts`:
`timingStrip`.

DONE-LIST:
No tests live in this folder. Mechanically proven done *indirectly*:
- `node --experimental-strip-types --test ts/workspace/test-gate.ts` pins
  `graphNodes`, `getAnimTracks`, `rulerTicks`/`rulerEnd` against live state
  (proves the pure projection seam).
- `node --experimental-strip-types --test ts/test-stress.ts ts/test-e2e.ts
  ts/test-isolation.ts ts/test-frame.ts` (exercises the surface end-to-end).
- `NOT PROVEN`: `ts/canvas/` has no direct unit test of its own; coverage is
  indirect via the workspace gate and the stress/e2e suites.
