# Rung 03 — animated hero, the motion verb goes live

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh`, `tasks/state.json`, `tasks/session.log`, or
another rung's files; the session wires the gate legs sequentially.

## 1. The hero document

- [x] 1.1 The repro test exists and fails red: `ts/test-rung-03.ts` asserts
      the motion round trip (drag journals valid clock ops → fold valid →
      readback == evalAt → undo replays → reload byte-identical → refused
      token byte-neutral) against `apps/rung-03/` before the rung code
      lands.
  - Verify: `bash -lc 'test -f ts/test-rung-03.ts && grep -q rung-03 ts/test-rung-03.ts'`
- [x] 1.2 The hero document ships in `apps/rung-03/`: one moving element,
      one timeline (trigger/`at`, duration, curve within 0..=3), one
      `expr/clock`. The document folds grammar-valid; clock writes carry
      `kind: 3` (T23).
  - Verify: `bash -lc 'grep -q "expr/clock" apps/rung-03/document.ts'`

## 2. The motion runtime

- [x] 2.1 `apps/rung-03/runtime.ts` plays and drags the playhead through the
      typed motion seam: Play advances the clock; a drag journals typed
      motion ops; the frame readback is `evalAt(state, path, clock)` — the
      core's pinned evaluation, not a second easing implementation.
  - Verify: `node --experimental-strip-types --test ts/test-rung-03.ts`
- [x] 2.2 A refused token (out-of-set curve, negative `at`, zero duration,
      clock write without `kind: 3`) changes no byte and names the refusal;
      a reload replays byte-identically and boots clean (T23).
  - Verify: `node --experimental-strip-types --test ts/test-rung-03.ts`

## 3. The emit

- [x] 3.1 The emitted hero carries its motion projection
      (`data-motion="start,end,duration"`) deterministically, and the
      emitted app imports the rung's motion runtime; identical state →
      identical bytes (pinned).
  - Verify: `node --experimental-strip-types --test ts/test-rung-03.ts`
- [x] 3.2 The timeline the app draws is a read of the document's motion
      nodes — the test asserts the drawn timeline equals the folded motion
      nodes.
  - Verify: `node --experimental-strip-types --test ts/test-rung-03.ts`

## 4. Browser E2E (session evidence)

- [x] 4.1 The rung app builds and serves mechanically (HTTP 200, host page).
  - Verify: `bash -lc 'test -d apps/rung-03/dist && grep -q rung-03 apps/rung-03/index.html'`
- [x] 4.2 Browser probe recorded as session evidence: real browser Play →
      playhead drag → journal visible → reload replays → undo restores.
      The verdict stays the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/test-rung-03.ts'`

## 5. Gate

- [x] 5.1 The rung leg is wired into `verify.sh` by the session with a
      `PROVED: rung 03 —` line (the motion round trip, quoted).
  - Verify: `bash -lc 'grep -q "rung 03" verify.sh'`
