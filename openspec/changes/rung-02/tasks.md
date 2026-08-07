# Rung 02 — interactive counter card, the wire verb goes live

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh`, `tasks/state.json`, `tasks/session.log`, or
another rung's files; the session wires the gate legs sequentially.

## 1. The counter-card document

- [x] 1.1 The repro test exists and fails red: `ts/test-rung-02.ts` asserts
      the interactive round trip (journal → fold agrees → undo replays →
      reload byte-identical → unwired click refused) against `apps/rung-02/`
      before the rung code lands.
  - Verify: `bash -lc 'test -f ts/test-rung-02.ts && grep -q rung02 ts/test-rung-02.ts'`
- [x] 1.2 The counter-card document ships in `apps/rung-02/`: button node,
      state node (`count`), display expression ref over `count`, and the
      wire. The document folds grammar-valid.
  - Verify: `bash -lc 'grep -q "wire:" apps/rung-02/document.ts'`

## 2. The interactive runtime

- [x] 2.1 `apps/rung-02/runtime.ts` journals clicks through the typed
      surface: one click on the wired button appends the count write, gated
      before append, undoable, replayable; a click on an unwired node
      refuses by name with zero bytes.
  - Verify: `node --experimental-strip-types --test ts/test-rung-02.ts`
- [x] 2.2 The runtime reads the document by folding the same log it appends
      to — no shadow document. The test asserts runtime readback ==
      `fold(events)` after every simulated click.
  - Verify: `node --experimental-strip-types --test ts/test-rung-02.ts`

## 3. The emit extension

- [x] 3.1 The react emitter learns wire-verb clicks: a wired button emits a
      click binding backed by the runtime, deterministically; identical
      state → identical bytes (pinned in the rung test).
  - Verify: `node --experimental-strip-types --test ts/test-rung-02.ts`
- [x] 3.2 Undo crosses the running artifact: the emitted app's undo restores
      the pre-click state and survives a reload (T23 boot-clean).
  - Verify: `node --experimental-strip-types --test ts/test-rung-02.ts`

## 4. Browser E2E (session evidence)

- [x] 4.1 The rung app builds and serves mechanically (HTTP 200, host page).
  - Verify: `bash -lc 'test -d apps/rung-02/dist && grep -q "rung 02" apps/rung-02/index.html'`
- [x] 4.2 Browser probe recorded as session evidence: real browser clicks →
      journal visible → reload replays → undo restores. The verdict stays
      the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/test-rung-02.ts'`

## 5. Gate

- [x] 5.1 The rung leg is wired into `verify.sh` by the session with a
      `PROVED: rung 02 —` line (the interactive round trip, quoted).
  - Verify: `bash -lc 'grep -q "rung 02" verify.sh'`
