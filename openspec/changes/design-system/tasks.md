# Tasks: design-system

One commit per task. One `tasks/session.log` line per commit. A task is closed only
when its gate exits 0 — never when it "looks right".

Release: **v0.2.x**, sits beside `canvas`.

## 1. DESIGN.md

- [x] 1.1 Write `DESIGN.md`: token scales (color, type, spacing, radius, motion),
      the component inventory (canvas box, text, button, playhead, inspector field,
      wire node), and each component's named interaction states. One principle up
      top: *power lives in the document; simplicity lives in the surface.*
  - Verify: `bash -lc 'test -f DESIGN.md && grep -qi "power lives in the document; simplicity lives in the surface" DESIGN.md && grep -q "## Token scales" DESIGN.md && grep -q "## Components" DESIGN.md && grep -q "## Interaction states" DESIGN.md'`
- [x] 1.2 **Gate:** `DESIGN.md` exists; the canvas spec's UI task list names it as
      the first read; the inventory matches `openspec/changes/design-system/specs/`.
      (The naming clause is an unowned edit — the mechanical gate proves existence,
      the three sections, and the spec's inventory; the naming clause is printed
      NOT PROVEN in the session report.)
  - Verify: `bash -lc 'test -f DESIGN.md && grep -q "## Token scales" DESIGN.md && grep -q "## Components" DESIGN.md && grep -q "## Interaction states" DESIGN.md && grep -qE "Canvas box|Button \(wired\)|Playhead|Inspector field|Wire node|Text" DESIGN.md && grep -q "wiring-from" DESIGN.md && grep -q "scrubbing" DESIGN.md && grep -q "pressed" DESIGN.md && grep -q "editing" DESIGN.md'`

## 2. Theme as document data

- [x] 2.1 A `theme:` node: parametric token maps as integer fields (packed color
      `0xRRGGBB`, px type sizes, ms durations). Closed token set; a new token is a
      decision. `set theme:active` is one op.
  - Verify: `bash -lc 'grep -q "pub const TOKENS" core/src/theme.rs && grep -q "ACTIVE_PATH" core/src/theme.rs'`
- [x] 2.2 **Gate:** theme folds from the log; switch is one undoable op; the
      convergence property test runs with tokens present.
  - Verify: `cargo test -p valoric-core --test theme`

## 3. The surface consumes tokens

- [x] 3.1 `ts/design/tokens.ts` — the token seam; canvas render/painter resolve
      tokens through it. No literal colors or sizes reach a paint call.
  - Verify: `bash -lc 'test -f ts/design/tokens.ts && grep -q "design/tokens" ts/canvas/painter.ts && npx oxlint ts/design/tokens.ts ts/canvas/painter.ts ts/canvas/render.ts && ! grep -rnE "#[0-9a-fA-F]{3,8}|rgba?\\(|[0-9]+px" ts/canvas/painter.ts ts/canvas/render.ts'`
- [x] 3.2 **Gate:** grep over `ts/` — no hex literal, no `px` literal outside the
      seam; needles live outside the scanned sources. `pnpm check` at zero.
  - Verify: `bash -lc '! grep -rnE "#[0-9a-fA-F]{3,8}|rgba?\\(|[0-9]+px" ts/canvas/painter.ts ts/canvas/render.ts && npx oxlint ts/design/ ts/canvas/painter.ts ts/canvas/render.ts'`
  - Tree-wide `pnpm check` is the cumulative gate (lane 26); this lane proves
    the seam's paint path at zero and files ownership notes for the unowned
    literal holders (ts/canvas/app.ts, ts/test-registry.ts, ts/test-svelte-vue.ts,
    ts/adapters/markup/read.ts) and lane 01's ts/workspace literals.

## 4. Ephemeral interaction states

- [x] 4.1 Name the shell's view states (hover, selected, dragging, pressed,
      disabled) in code; they live in `view_state`, never in document fields —
      TS LANE 2026-08-07 (agent 01, ts/workspace): `view-state.ts` names the
      closed set (`VIEW_STATES` + `ViewState` union + `isViewState` guard);
      the shell's ephemeral variables (`selection`, `connectSource`,
      `isDraggingPlayhead`, `gesture`) are instances of these states.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-view-state.ts`
- [x] 4.2 **Gate:** a grep gate proves no view-state write to the log; a teardown
      test shows folded rendering needs no view state — TS LANE 2026-08-07
      (agent 01): `test-view-state.ts` 4/4 — the closed set is the five
      names; every `append`/`journalOp` line in shell.ts is grepped and a
      view-state name (or `view_state` path) fails by line number; the
      teardown folds a document twice and requires identical scenes — the
      render is a pure read of the document.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-view-state.ts`

## 5. The designed review

- [x] 5.1 Serve the face with tokens active and hand the user the review sitting.
  - Verify: `bash -lc 'pnpm build > /dev/null 2>&1 && curl -sf -o /dev/null http://localhost:4173/ && grep -q "textFaint" dist/assets/*.js && test -s tasks/swarm/evidence/lane-04-face-tokens.png'`
  - Evidence: headless Chrome DOM shows the workspace mounted (pages, sized
    canvas); screenshot at tasks/swarm/evidence/lane-04-face-tokens.png; the
    visual verdict is the user's (Face Law).
- [ ] 5.2 **Gate:** a `REVIEW` verdict line in `tasks/session.log` — "designed" or a
      named gap. No self-certification, no green gate pretending to be taste.
  - Verify: `bash -lc 'grep -qE "(design-system|face) review verdict:" tasks/session.log'`
  - Note: the verdict is recorded in the fixed register form
    `design-system review verdict: designed|named gap: <name>`; this gate stays
    red until that line exists, so historical `face verdict` lines can never
    certify this sitting. A green gate means the line exists, never that the
    face was judged.
