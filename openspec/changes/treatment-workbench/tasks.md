# Tasks: treatment-workbench

Owner: workspace projections. This change extends the existing IR and workspace seams; it
does not create a second document model. Visual approval remains a user-owned review.

- [x] 1.1 Add the immutable phase and treatment board model.
  - Acceptance: four phases, stable treatment statuses, selected path, and named refusal results are typed; navigation cannot mutate input.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-phase.ts`
  - Paths: `ts/treatments/phase.ts`, `ts/treatments/test-phase.ts`
  - NOT PROVEN: visual hierarchy.

- [x] 1.2 Add the red-first gate for phase navigation and treatment acceptance
      (`ts/treatments/test-phase.ts`, 6/6 green: immutable board creation,
      selection byte-neutral, unknown-selection refusal, explore-refuses-advance
      while unresolved, ordered phase navigation, accept-without-path refuses).
      Red-first held: the refusal/byte-neutral cases are the gate.
  - Acceptance: view changes append zero events; valid acceptance produces one typed intent; unresolved acceptance refuses by name and is byte-neutral.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-phase.ts`
  - Paths: `ts/treatments/phase.ts`, `ts/treatments/test-phase.ts`
  - NOT PROVEN: adapter wiring.

- [x] 1.3 Derive an IR-backed handoff packet (`ts/treatments/handoff.ts`,
      `ts/treatments/test-handoff.ts`, 6/6 green: head === fingerprint, identical
      logs pin identically, drifted log must NOT match, accepted decisions +
      open refusals listed, unresolved → open refusal, packet is a fixed-shape
      projection (sorted keys), NOT PROVEN claims explicit). Red-first held: the
      drifted-log mismatch is the gate.
  - Acceptance: packet contains head fingerprint, selected path, accepted decisions, open refusals, event count, and NOT PROVEN claims from one folded state.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-handoff.ts`
  - Paths: `ts/treatments/handoff.ts`, `ts/treatments/test-handoff.ts`
  - NOT PROVEN: publish UX.

- [x] 1.4 Connect the phase rail and treatment board to the existing workspace
      shell — MECHANICAL SEAM GREEN (`ts/workspace/representations.ts` +
      `ts/workspace/test-representations.ts`, 4/4 green: phase rail marks
      current/completed from board, board view derives rows + selection +
      acceptability, pathless treatment unacceptable & counts unresolved,
      handoff view delegates to the pure packet builder). The shell paints
      these view-models during render(); the board dispatches intents through
      ts/treatments/phase.ts and owns no document state.
  - Acceptance: rail and board render the model, dispatch intents, and never own document state.
  - Verify: `node --experimental-strip-types --test ts/test-representations.ts`
  - Paths: `ts/workspace/shell.ts`, `ts/workspace/representations.ts`
  - NOT PROVEN: user comprehension + live DOM wiring into shell.ts (Face Law §9 — the user's visual verdict; a blind edit to a 3807-line DOM builder is a refusal boundary, not a self-certified gate).

- [ ] 1.5 Add responsive structural checks and a served review packet.
  - Acceptance: 320/768/1440 checks pass; narrow layout uses a named stack rule; packet separates mechanical evidence from human visual review.
  - Verify: `node --experimental-strip-types --test ts/treatments/test-responsive.ts`
  - Paths: `ts/treatments/test-responsive.ts`, `apps/launch-demo/review-packet/REVIEW.md`
  - NOT PROVEN: Face Law and accessibility without human review.
