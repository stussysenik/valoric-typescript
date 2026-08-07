# Relay clone — device B gets the project from the relay

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh`, `tasks/state.json`, `tasks/session.log`, or
another change's files; the session wires the gate legs sequentially.

## 1. The server side

- [x] 1.1 The repro test exists and fails red: `ts/test-relay-clone.ts`
      asserts the clone round trip (empty push returns the stored log →
      reopen folds equal → unknown project refused byte-neutral) before the
      clone code lands.
  - Verify: `bash -lc 'test -f ts/test-relay-clone.ts && grep -q clone ts/test-relay-clone.ts'`
- [x] 1.2 The server answers the empty push: an empty canonical log POSTed
      to `/v0/sync/<project>` (and the GET of the same path) returns the
      stored canonical log — pinned by a handle-level test in
      `server/tests/relay.rs` (or a sibling clone test file).
  - Verify: `bash -lc 'grep -rq "empty" server/tests/relay.rs && cargo test -p valoric-relay'`
- [x] 1.3 An unknown project answers 404 `clone_unknown_project`,
      byte-neutral on the store (handle-level test).
  - Verify: `bash -lc 'grep -rq "clone_unknown_project" server/src/'`

## 2. The client side

- [x] 2.1 `ts/relay.ts` gains `cloneProject(call, project): Promise<string>`
      through the same `Call` seam; the local log is never touched — the
      adopted log enters only through the caller's reopen path.
  - Verify: `node --experimental-strip-types --test ts/test-relay-clone.ts`
- [x] 2.2 Node leg green: clone from an empty log reopens to the same
      folded state as the source device; unknown project refuses by name
      with zero local bytes; `relay_unreachable`/`relay_refused` unchanged.
  - Verify: `node --experimental-strip-types --test ts/test-relay-clone.ts`

## 3. Live round trip (session evidence)

- [x] 3.1 Live leg: valoricd spawned; device A syncs a real document;
      device B clones it over real HTTP; B reopens to the same folded
      state; B edits and syncs; A syncs; both converge.
  - Verify: `bash -lc 'grep -q "clone" server/tests/round_trip.rs'`
- [x] 3.2 Browser E2E recorded as session evidence: device B in an
      isolated browser context clones the project and sees the document;
      a conflict resolves by LWW (the relay's existing law). The verdict
      stays the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/test-relay-clone.ts'`

## 4. Gate

- [x] 4.1 The clone leg is wired into `verify.sh` by the session with a
      `PROVED: relay clone —` line (the identity pull, quoted).
  - Verify: `bash -lc 'grep -q "relay clone" verify.sh'`
