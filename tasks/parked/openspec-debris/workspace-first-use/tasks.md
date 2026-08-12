# Tasks: workspace-first-use

## 1. Red first: reproduce the failed face

- [ ] Capture the current root route at 320, 768, and 1440 widths and record the
      visible failures: raw fixture labels, unfitted canvas, empty Inspector,
      and missing canvas/preview pairing.
  - Verify: browser capture has zero runtime errors and a written `NOT PROVEN`
    visual verdict.
  - Files: review evidence only.

## 2. Establish the starter document

- [ ] Replace the default fixture boot with a deterministic mini-app document
      containing a surface, title, value, and action area through existing
      document/event seams.
  - Acceptance: reload restores byte-equivalent folded state and a meaningful
      initial selection.
  - Verify: focused persistence/replay test and `pnpm check`.
  - Files: workspace boot/fixture seam and its tests.

## 3. Build the paired Design surface

- [ ] Recompose the Design page around Layers, structural canvas, live preview,
      and Inspector; remove unrelated production chrome from the first frame.
  - Acceptance: canvas and preview are simultaneous at desktop and stacked at
      narrow widths with no clipping.
  - Verify: browser assertions at 320/768/1440 plus `pnpm check`.
  - Files: workspace shell/render styles and focused browser test.

## 4. Close the Insert -> Edit -> Wire -> Preview loop

- [ ] Connect Insert, typed Inspector editing, the existing wire seam, and live
      preview interaction into one journey with named refusals and undo.
  - Acceptance: inserted button is visible and selected, label edits propagate,
      the wire is represented structurally, and two preview presses change only
      runtime state.
  - Verify: red-first unit/integration tests, then focused browser journey.
  - Files: existing edit/graph/runtime seams plus tests; no new document model.

## 5. Enforce the face contract

- [ ] Remove new magic values from the changed surface and add a mechanical
      audit/review packet for the three required viewports.
  - Acceptance: token audit passes, browser errors are zero, and output names
      visual quality as `NOT PROVEN` until user review.
  - Verify: `pnpm check`, focused browser command, and review packet generation.
  - Files: token seam, audit, and review evidence.

## 6. User visual gate

- [ ] Serve the finished route and have the user review the first frame and the
      completed journey before any later workspace feature is started.
  - Acceptance: user explicitly promotes or rejects the face; no agent verdict
      substitutes for this decision.
  - Verify: user review recorded in the change decision log.
