# Tasks: launch-demo

Owner: lane 02. No task touches `verify.sh`, `tasks/state.json`, or another lane's files.
The launch packet is evidence, never a visual verdict.

- [ ] 1.1 Add the red-first headless contract for the five-beat demo journey.
  - Acceptance: the test fails before the demo route exists and names clean-load,
    edit-crossing, output selection, publish/reopen, and refusal cases.
  - Verify: `node --experimental-strip-types --test ts/test-launch-demo.ts`
  - Paths: `ts/test-launch-demo.ts`
  - NOT PROVEN: visual hierarchy or Product Hunt comprehension.

- [ ] 1.2 Build the route as a projection over `runJourney` and existing persistence.
  - Acceptance: clean load, edit, inspect, output choice, publish, and reopen use one
    canonical head; no second document state is introduced.
  - Verify: `node --experimental-strip-types --test ts/test-launch-demo.ts`
  - Paths: `apps/launch-demo/index.html`, `apps/launch-demo/main.ts`
  - NOT PROVEN: served visual quality.

- [ ] 1.3 Add the refusal panel and public-boundary copy.
  - Acceptance: every demo refusal is stable, path-qualified, byte-neutral, and rendered
    with a repair or retry action; offline mode is explicit.
  - Verify: `node --experimental-strip-types --test ts/test-launch-demo.ts`
  - Paths: `apps/launch-demo/main.ts`, `apps/launch-demo/REFUSALS.md`
  - NOT PROVEN: copy effectiveness with new users.

- [ ] 1.4 Build the deterministic launch packet and wire its offline gate.
  - Acceptance: repeated builds match artifact bytes and the packet lists evidence and
    `NOT PROVEN` claims.
  - Verify: `node --experimental-strip-types --test ts/test-launch-demo.ts`
  - Paths: `apps/launch-demo/packet.ts`, `apps/launch-demo/test-packet.ts`
  - NOT PROVEN: hosted deployment behavior.

- [ ] 1.5 Serve the demo and hand the visual review to the user.
  - Acceptance: HTTP 200, required `data-path` markers, zero page errors in the declared
    browser check, and a review packet are recorded.
  - Verify: `bash -lc 'test -f apps/launch-demo/review-packet/REVIEW.md && test -f apps/launch-demo/index.html'`
  - Paths: `apps/launch-demo/review-packet/REVIEW.md`
  - NOT PROVEN: Face Law, accessibility by human inspection, and launch conversion.
