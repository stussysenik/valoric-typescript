# Tasks: verbs

One commit per task. One `tasks/session.log` line per commit.

Release: **v0.3.0**, target 2026-10-25 (`DOCS/ROADMAP.md`).

## 1. Wiring

- [x] 1.1 `ts/wiring/` — create, display, and delete a wire. A wire is a path carrying
      `from` and `to`. Written with the same `Set` events a drag writes.
- [x] 1.2 **Gate:** creating a wire yields one op and one undo; the log contains no new
      `Kind`; the document round-trips through the `ledger` §7 serializer byte-identically.

## 2. Motion

- [x] 2.1 `ts/motion/` — describe motion over a path: start, end, duration. Same event
      types. No clock is read by the core.
- [x] 2.2 **Gate:** the same document folded twice, seconds apart, is byte-identical.

## 3. One fold, three readers

- [x] 3.1 Mount all three panels over one core handle. Each reads the fields it knows
      from `fold(events)` and ignores the rest.
- [x] 3.2 **Gate:** an op committed by the wiring panel is present in the canvas and
      motion renders on the next fold, with no call between panels.

## 4. The absence gate — the release's real test

- [x] 4.1 A test that greps `ts/` and `core/` and fails if it finds a module named or
      exporting `bridge`, `sync`, `export-to`, `adapter`, or `subscribe`, or a panel
      module importing another panel module. The needles live outside the files they
      grep so they cannot self-match.
- [x] 4.2 **Gate:** the absence test passes, and `verify.sh` prints the claim it proved
      in the words of `CLAUDE.md` §1 — one edit, one document, three readers, no bridge.

## 5. Undo across verbs

- [x] 5.1 Nothing to build if §3 is right. Prove it.
- [x] 5.2 **Gate:** drag → wire → motion, three undos, byte-identical to genesis.

## Parked (user sittings)

- `REVIEW` — panel layout: three panels in one window versus one panel with a verb
  switch. A face decision; no agent chooses it.
- `DECIDE` — wire type mismatch (deferred to v0.4.0, confidence 0.85); clock cell
  (deferred to v0.4.0, confidence 0.9).
