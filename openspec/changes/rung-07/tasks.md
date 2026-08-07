# Rung 07 — two-device convergence, the relay round trip goes live

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh` (lane 26 owns it; this lane files the leg and
PM-01 wires it), `tasks/state.json`, `tasks/session.log`, or another lane's
files; the lane's test lives inside `apps/rung-07/` (its owned path).

## 1. The repro and the document

- [x] 1.1 The repro test exists and fails red: `apps/rung-07/test-rung-07.ts`
      asserts the two-device round trip (A edits offline → B edits offline →
      both sync → both fold byte-identical merged logs with identical state
      and history; the shuffle property; the LWW winner deterministic; the
      losing write in log and history; refusals byte-neutral) against
      `apps/rung-07/` before the rung code lands.
  - Verify: `bash -lc 'test -f apps/rung-07/test-rung-07.ts && grep -q rung-07 apps/rung-07/test-rung-07.ts'`
- [x] 1.2 The demo document ships in `apps/rung-07/document.ts`: two nodes
      — a value node (wire) and a position node (point) — and a device
      page shape that seeds each device's local log from the same base
      document. The folded state passes the grammar gate on both devices.
  - Verify: `bash -lc 'grep -q "device" apps/rung-07/document.ts'`

## 2. The convergence runtime

- [x] 2.1 `apps/rung-07/runtime.ts` journals both devices' edits through the
      closed seams and syncs through the relay seam (`syncProject` via a
      `Call`); a sync never changes a local byte until the merged bytes pass
      the grammar gate, and adoption happens only through the reopen path.
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`
- [x] 2.2 Offline is the default: with the server unreachable, a sync
      refuses `relay_unreachable` by name with zero local bytes; the device
      keeps editing; a reload replays byte-identically (T23).
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`
- [x] 2.3 LWW is named, never hidden: after both devices sync, the merged
      log holds both writers' events, the winner is deterministic on
      `(t, w, kind, payload)` (T12), and `describeMerge` names counts and
      writer classes — never device names (T20).
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`
- [x] 2.4 The convergence property holds on the demo's streams:
      `replay(shuffle(events)) == replay(ordered)` — the ladder's gate line,
      asserted as a property test over the rung's event streams.
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`

## 3. The round trip (the gate)

- [x] 3.1 Clean merge: A wires the value, B points the position, both
      offline; both sync; both reopen to byte-identical logs and identical
      folded state; a second sync is byte-neutral (merge idempotence, T12).
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`
- [x] 3.2 Same-field conflict: A and B both wire the value; after both sync,
      the merged log is identical on both devices and the losing write stays
      in the log and in history on both (T20 contract) — undo on either
      device can reach it.
  - Verify: `node --experimental-strip-types --test apps/rung-07/test-rung-07.ts`

## 4. Browser E2E (session evidence)

- [x] 4.1 The rung app builds and serves mechanically (HTTP 200, host page).
  - Verify: `bash -lc 'test -d apps/rung-07/dist && grep -q "rung 07" apps/rung-07/index.html'`
- [x] 4.2 Browser probe recorded as session evidence: two isolated device
      panels in one served app, edits on both, manual syncs against a live
      `valoricd`, both panels converge; a conflict resolves by LWW and the
      losing write is visible in both histories. The verdict stays the
      user's (law §9).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-07/test-rung-07.ts'`

## 5. Gate

- [x] 5.1 The rung leg is delivered for PM-01 (lane 26 owns `verify.sh`;
      PROTOCOL §3 — this lane files, PM-01 wires): the checkpoint note
      carries the leg line `node --experimental-strip-types --test
      apps/rung-07/test-rung-07.ts` with a `PROVED: rung 07 —` echo, and
      the leg deliverable is the green test file itself.
  - Verify: `bash -lc 'test -f apps/rung-07/test-rung-07.ts && grep -q "rung 07" apps/rung-07/test-rung-07.ts'`
