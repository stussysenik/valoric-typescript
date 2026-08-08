# Robust audit (lane 11 spot session) — sweep 8: the persist-seam io class on the surfaces sweep 7 left "awaited but unguarded"

Read-only sweep per CLAUDE.md §13, then red-first closures. Sweep 7 (lane-11-robust-audit-7.md,
FINDING 1) closed the io-failure class on rung-07, the shell, and launch.ts, and noted the
contrast: "apps/rung-05/runtime.ts and apps/rung-08/runtime.ts await every save". This sweep
re-examined that contrast claim: an *awaited* save is not a *guarded* save. On every surface
whose host binds the act as `void runtime.undo()` / `void refresh()`, a rejected write is an
UNHANDLED promise rejection — the same class sweep 7 closed, still open on three more
surfaces.

## FINDING 1 (P3) — rung-05: `refresh()` and `undo()` await `saveDocument` unguarded

`apps/rung-05/runtime.ts` refresh() journals, commits, then `await saveDocument(...)` — a
rejected write escapes `refresh()` as an unhandled rejection through the host's `void
refresh()` (`main.tsx:85`). The status line stays `loading`; the store keeps the last
settled snapshot silently. Sweep 7's contrast explicitly counted this surface as the good
example — it was not audited for the io class.

## FINDING 2 (P3) — rung-08: `undo()` and `redo()` await `saveDocument` unguarded

`apps/rung-08/runtime.ts` undo()/redo() journal then `await saveDocument(...)`; the host
binds `void onUndo()`/`void onRedo()` (`main.tsx:84-87`). Same class.

## FINDING 3 (P3) — rung-02: `click()` and `undo()` await `saveDocument` unguarded

`apps/rung-02/runtime.ts` click()/undo() journal then `await saveDocument(...)`; the host
binds `onClick={() => void undo()}` (`main.tsx:42`). Same class.

## The closures (red-first, one pattern — the rung-07 seam, exported by name)

Each runtime gained the rung-07 seam verbatim: a private `persist()` that catches the
rejection, names it `persist_failed`, keeps the in-memory log authoritative, keeps the
store's last settled snapshot, and lets the next settle point retry; a public
`persistRefusal()` accessor; every awaited act (click/undo/redo/refresh) persists through
the seam. Red-first tests mirror the rung-07 FINDING 1 test (flaky store: writes 1 and 3
land, write 2 rejects) on each surface's own gate:

- rung-05: `apps/rung-05/test.ts` 10/10 (new test: refresh never throws, refusal named,
  in-memory rows authoritative, store holds the settled snapshot, next refresh retries and
  clears).
- rung-08: `apps/rung-08/test.ts` 9/9 (undo never throws, refusal named, next redo
  retries and clears).
- rung-02: `ts/test-rung-02.ts` 9/9 (click never throws, refusal named with the acted
  node's path, next click retries and clears).

REFUSALS.md rows added on all three surfaces naming `persist_failed` with the contract
line (in-memory authoritative, settled snapshot kept, next settle point retries).

## VERIFIED CLEAN (this session)

- **rung-03, rung-06, rung-09, rung-10, rung-11:** no persist seam at all — pure
  in-memory round trips by construction; nothing to guard.
- **rung-12:** the only `saveDocument` is the boot seed on a blank store (awaited at
  boot, before any host binding exists); the runtime's journal path holds no persist —
  the game page is a replay surface. Not the io class.
- **launch.ts, shell.ts, rung-07:** the sweep-7 closures hold; the seams are named
  (`persist_failed`, `corrupt_log_line`, sync ordering) — re-verified while writing the
  sweep-8 tests.
- **tsc 0, oxlint 0** on all touched files; the three gates re-run green together
  (28/28).

## NOT AUDITED / NOT PROVEN

- apps/rung-13..16 (venues 13-16) are a live writer's lane (files written 00:48-01:10
  while this session ran; I yielded rung-13's gate to the lane and removed my bytes).
  Their persist seams get the sweep-9 pass after the lane settles.
- The cumulative `./verify.sh` re-measure stays PM-01's act on a settled tree (a live
  writer was active at 00:39-01:10; the registered race pattern forbids a concurrent run).
- Visual verdicts, user gates, live-model quality, margin — unchanged.

## Summary

Three P3 closures, one pattern, all red-first: the io-failure class sweep 7 claimed to
have closed left three surfaces where an *awaited* save was still an unhandled rejection
behind a `void` host binding. The `persist_failed` seam is now the single shape on every
persisting surface: rung-07, rung-02, rung-05, rung-08, shell, launch. The venues lane
gets the next pass when it settles.
