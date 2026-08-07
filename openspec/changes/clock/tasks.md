# Tasks: clock

Port the clock and motion playback capabilities (v0.9.0) to the TypeScript + Rust codebase.

## 1. Rust Core validation and clock evaluation

- [x] 1.1 `core/src/expr.rs` — Evaluation of `Node::Clock` to the `clock` argument, and `motion:` nodes to `lerp` calculation.
- [x] 1.2 `core/src/grammar.rs` — Validate that `expr/clock` has `kind: 3`. Refuse any duplicate clock definitions or invalid shapes.
- [x] 1.3 **Gate:** Verify clock evaluation and grammar checks in native Rust and WASM tests.

## 2. Canvas Playback & Timeline Integration

- [x] 2.1 `ts/canvas/app.ts` — Add a Play/Stop transport button to the toolbar. When playing, advance the clock cell (at path `expr/clock`) by the frame's elapsed delta milliseconds on each requestAnimationFrame loop.
- [x] 2.2 `ts/canvas/render.ts` & `ts/canvas/view.ts` — Identify motion-carrying nodes (nodes whose properties are wired to `expr/clock` or defined as motion curves).
- [x] 2.3 `ts/canvas/app.ts` — Draw Timeline track rows for each motion-carrying node, and render the current clock time on a ruler.
- [x] 2.4 **Gate:** Verify that playing advances only the clock cell, that stopping retains the current time, and that the timeline track rows list only motion-carrying nodes.

## 3. Emitter Support

- [x] 3.1 `ts/adapters/react/emit.ts` & `ts/adapters/flutter/emit.ts` — Support clock and motion curves in React and Flutter emitters.
- [x] 3.2 **Gate:** Verify emitted application compile checks pass.
