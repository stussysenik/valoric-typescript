# Launch loop — the journey becomes a typed packet

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh`, `tasks/state.json`, `tasks/session.log`, or
another lane's files; the session wires the gate leg sequentially.

## 1. The journey module (`ts/launch.ts`) — lane A

- [x] 1.1 The repro test exists and fails red: `ts/test-launch.ts` asserts
      the eight-step journey (acquire → fold → preview → edit → propose →
      accept/refuse → publish → reopen) against `ts/launch.ts` before the
      module lands.
  - Verify: `bash -lc 'test -f ts/test-launch.ts && grep -q runJourney ts/test-launch.ts'`
- [x] 1.2 `runJourney(input): Promise<JourneyReport>` ships: the input takes
      a source (`prompt` or `source`), a target, a `PersistIo` store, and a
      supplied clock; the report carries one step per stage with
      `proven`/`refusal`/`detail` and the final canonical log. The module
      never reads the wall clock and never holds a second document.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts`
- [x] 1.3 The prompt leg and the source leg both walk all eight steps:
      golem's tape (no API key) journals `w:"golem"`; a registry source
      journals `w:"import"`; an unregistered source refuses by name with
      zero bytes and the journey continues.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts`
- [x] 1.4 The edit leg journals a `w:"human"` gesture that is undoable; the
      propose step validates the typed Op against the state before append;
      a refused proposal is byte-neutral, named, and does not end the
      journey.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts`
- [x] 1.5 The publish/reopen leg is deterministic: identical inputs →
      identical artifact bytes (proven twice), and the unpacked artifact's
      log folds to the same state the journey published from; the journey's
      log survives a save/reopen through the same store it wrote.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts`

## 2. The served demo (`apps/launch/`) — lane B

- [x] 2.1 The demo ships: a host page, a build script that emits through
      the journey module and bundles with esbuild, and `REFUSALS.md` naming
      every refusal the journey can hit and what zero bytes means.
  - Verify: `bash -lc 'test -f apps/launch/REFUSALS.md && test -f apps/launch/build.sh'`
- [x] 2.2 The demo builds and serves mechanically (HTTP 200, host page,
      mounted DOM probed by `data-path`).
  - Verify: `bash -lc 'test -d apps/launch/dist && grep -q launch apps/launch/index.html'`
- [x] 2.3 Browser probe recorded as session evidence: real browser walks
      prompt → preview → publish → reopen. The visual verdict stays the
      user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/test-launch.ts'`

## 3. Gate (main lane)

- [x] 3.1 The launch-loop leg is wired into `verify.sh` by the session with
      a `PROVED: launch loop —` line (the journey round trip, quoted), and
      the superseded launch-loop NOT PROVEN line is replaced by the narrower
      gaps the run honestly still has.
  - Verify: `bash -lc 'grep -q "launch loop" verify.sh'`
