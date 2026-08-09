# Tasks: treatment-workbench

Owner: workspace projections. This change extends the existing IR and workspace seams; it
does not create a second document model. Visual approval remains a user-owned review.

- [x] 1.1 Add the immutable phase and treatment board model.
  - Acceptance: four phases, stable treatment statuses, selected path, and named refusal results are typed; navigation cannot mutate input.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-phase.ts`
  - Paths: `ts/treatments/phase.ts`, `ts/treatments/test-phase.ts`
  - NOT PROVEN: visual hierarchy.

- [ ] 1.2 Add the red-first gate for phase navigation and treatment acceptance.
  - Acceptance: view changes append zero events; valid acceptance produces one typed intent; unresolved acceptance refuses by name and is byte-neutral.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-phase.ts`
  - Paths: `ts/treatments/phase.ts`, `ts/treatments/test-phase.ts`
  - NOT PROVEN: adapter wiring.

- [ ] 1.3 Derive an IR-backed handoff packet.
  - Acceptance: packet contains head fingerprint, selected path, accepted decisions, open refusals, event count, and NOT PROVEN claims from one folded state.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-handoff.ts`
  - Paths: `ts/treatments/handoff.ts`, `ts/treatments/test-handoff.ts`
  - NOT PROVEN: publish UX.

- [ ] 1.4 Connect the phase rail and treatment board to the existing workspace shell.
  - Acceptance: rail and board render the model, dispatch intents, and never own document state.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/workspace/shell.ts`, `ts/workspace/representations.ts`
  - NOT PROVEN: user comprehension.

- [ ] 1.5 Add responsive structural checks and a served review packet.
  - Acceptance: 320/768/1440 checks pass; narrow layout uses a named stack rule; packet separates mechanical evidence from human visual review.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-responsive.ts`
  - Paths: `ts/treatments/test-responsive.ts`, `apps/launch-demo/review-packet/REVIEW.md`
  - NOT PROVEN: Face Law and accessibility without human review.
