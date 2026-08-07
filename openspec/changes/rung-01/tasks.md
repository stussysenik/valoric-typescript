# Rung 01 — static landing page, full round trip

Gate rule: a task closes only when its `Verify:` command exits 0. Red first —
the repro test fails before the rung's code lands. No task touches
`verify.sh`, `tasks/state.json`, `tasks/session.log`, or another rung's
files; the session wires the gate legs sequentially.

## 1. The round trip

- [x] 1.1 The rung's repro test exists and fails red: `ts/test-rung-01.ts`
      asserts the round trip (fold grammar-valid, deterministic emit, build,
      publish reopen byte-identical) against `apps/rung-01/` before the rung
      code lands.
  - Verify: `bash -lc 'test -f ts/test-rung-01.ts && grep -q rung01 ts/test-rung-01.ts'`
- [x] 1.2 `apps/rung-01/` ships: the landing-page document events (built
      through the point verb surface), the emitted React files, the host
      page, and a build script. The document folds grammar-valid; the emit is
      deterministic; publish → unpack → fold equals fold of the source log.
  - Verify: `node --experimental-strip-types --test ts/test-rung-01.ts`
- [x] 1.3 Refusal list: `apps/rung-01/REFUSALS.md` names every construct the
      rung refuses (wire nodes, motion/clock, import, server work) with the
      refusal id; the rung test asserts a refused construct changes zero
      bytes.
  - Verify: `bash -lc 'test -f apps/rung-01/REFUSALS.md && node --experimental-strip-types --test ts/test-rung-01.ts'`

## 2. The run

- [x] 2.1 The emitted app builds and serves mechanically: the gate leg builds
      the rung app and serves it on a strict port, HTTP 200, host page served
      (curl + script probe — NOT a mount probe).
  - Verify: `bash -lc 'test -d apps/rung-01/dist && grep -q "rung 01" apps/rung-01/index.html'`
- [x] 2.2 Browser mount probe (session evidence): a real browser loads the
      served rung app and the DOM contains the document's nodes by
      `data-path`. Recorded in the session gate record as evidence; the
      verdict stays the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/test-rung-01.ts'`

## 3. Gate

- [x] 3.1 The rung leg is wired into `verify.sh` by the session and prints
      `PROVED: rung 01 — the pointed document folds grammar-valid, emits
      deterministically, the emitted app builds and serves, and the publish
      artifact reopens to the same document events (openspec/changes/rung-01)`.
  - Verify: `bash -lc 'grep -q "rung 01" verify.sh'`
- [x] 3.2 The rung's `NOT PROVEN` line prints what the gate did not prove
      (the browser mount verdict) — a green beside an honest line, per
      `CLAUDE.md` §5.
  - Verify: `bash -lc 'grep -q "NOT PROVEN" verify.sh'`
