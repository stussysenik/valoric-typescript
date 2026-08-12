# Tasks: representation-workbench

Owner: lane 03. This change extends existing workspace seams; it does not create a new
document model. Visual approval remains a user-owned review.

- [ ] 1.1 Add red-first tests for shared-head projection identity and no-op view changes.
  - Acceptance: tests pin head id, selected path, and zero appended events on navigation.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/test-representations.ts`
  - NOT PROVEN: visual clarity.

- [ ] 1.2 Add one typed edit path for Inspector and one for Code capability reporting.
  - Acceptance: valid Inspector edit appends once and is undoable; unsupported Code output
    names a path and appends zero bytes.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/workspace/representations.ts`, `ts/test-representations.ts`
  - NOT PROVEN: arbitrary source editing.

- [ ] 1.3 Connect Layers, Inspector, History, and Code to the existing workspace shell.
  - Acceptance: every panel reads the same head and dispatches intents rather than owning
    business state.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/workspace/shell.ts`, `ts/workspace/representations.ts`
  - NOT PROVEN: user comprehension.

- [ ] 1.4 Prove history and cross-representation reopen behavior.
  - Acceptance: inspect, undo, redo, branch, and reload preserve the canonical DAG and
    cross-view values for the fixture.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/test-representations.ts`, `core/tests/history.rs`
  - NOT PROVEN: performance at large project sizes.

- [ ] 1.5 Add responsive structural checks and prepare a served review packet.
  - Acceptance: 320/768/1440 checks pass with token-only styling and named overflow
    behavior; the packet states the human visual verdict is pending.
  - Verify: `node --experimental-strip-types --test ts/test-representations-responsive.ts`
  - Paths: `ts/test-representations-responsive.ts`, `apps/launch-demo/review-packet/REVIEW.md`
  - NOT PROVEN: Face Law and accessibility without human review.
