# nav — tasks

Implement `specs/nav/spec.md` exactly. One commit per task.

## 1. Grammar validation in Rust Core

- [x] 1.1 `core/src/grammar.rs` — Identify router nodes (carrying `tag: 7`) and validate their structure:
  - Must have at least one child screen path matching `<router-path>/<index>` (0-indexed).
  - Must have an `at` field which is an integer.
  - The `at` field's value must be a valid child screen index (between `0` and `count - 1`).
  - Returns specific refusals on shape violations (e.g. `"empty_router"`, `"invalid_router_at"`, `"out_of_bounds_screen"`).
- [x] 1.2 `core/src/grammar.rs` — Prevent nesting and repeater violations:
  - Refuse a router that is a descendant of another router (nested routers).
  - Refuse a router that is a descendant of a repeater node (`tag: 4` representing `NEach`).
- [x] 1.3 `core/src/grammar.rs` — Refuse dead links statically:
  - When validating an `Op`, refuse any set action on a router's `at` cell that sets the index to a value outside of `0..count`.
- [x] 1.4 **Gate:** Verify shape and link refusals on both native and WASM test legs.

## 2. Canvas active screen filtering

- [x] 2.1 `ts/canvas/render.ts` — Modify `renderScene` so that when a router is encountered, it only projects boxes belonging to the active screen (specified by `at` field) and its descendants. Offscreen screens must contribute no drawable layout boxes and no hit boxes.
- [x] 2.2 **Gate:** Verify active screen projection and hit test isolation in `ts/test.ts`.

## 3. Adapters navigation & undo integration

- [x] 3.1 `ts/test.ts` — Add an integration test driving:
  - Setup a two-screen app.
  - Set `at` cell to navigate to screen `1`.
  - Verify that undo sets the active screen back to `0` byte-identically.
  - Verify that no navigation-specific history logic exists (purely leverages the generic log and history engines).

## 4. Multi-screen Emitters projection

- [x] 4.1 `ts/adapters/react/emit.ts` & `ts/adapters/flutter/emit.ts` — Update emitters to handle routers:
  - Emit distinct page components or structured subviews for each screen.
  - Map navigation buttons to relative router transitions or sibling page links.
- [x] 4.2 **Gate:** Re-run the full `./verify.sh` showing all unit tests, Rust compile gates, and TypeScript check legs pass cleanly.
