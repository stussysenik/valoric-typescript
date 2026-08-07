# Robust audit (lane 12/11 session) — sweep 6: the settled surfaces after the ladder went live

Read-only sweep per CLAUDE.md §13 over the surfaces that landed or were
reworked after sweep 5 (rung-05/06/08, media-factory, launch-demo runtime,
ts/launch.ts, react import/read adapters, the newest workspace modules).
Failure classes: unhandled states, unnamed refusals, offline-first breaks,
silent catches.

## FINDING 1 (P3, doc defect — FIXED in-session, agent-12 path)

`DOCS/OPS.md` claimed `Binary: valoric-relay` and ran
`target/release/valoric-relay`, but the crate's `[[bin]]` is named
`valoricd` (server/Cargo.toml:8) and `target/release/valoricd` is the built
artifact — no `valoric-relay` executable exists. Agent-08 flagged this in
its budget note; this sweep confirmed mechanically and fixed lines 19–21 and
44. Also replaced the stale "lane 32 runs the rung-07 two-device E2E the
moment rung-07's change lands" line: rung-07 landed 11/11 with a REAL
two-device live probe (apps/rung-07/live-probe.ts prints `CONVERGED`); the
visual button-click verdict stays the user's. Verified: `ls
target/release/valoricd` exists; no stale spelling remains in DOCS/ or
server/.

## CHECKED CLEAN — no new code findings

- **Boot-parse P1 cross-check (audit-lane sweep 6, agent-11 budget
  23:50)**: the lane-11 checkpoint's FINDING 1 — launch/rung-02/rung-08
  boots calling `loadDocument` outside try/catch — is CLOSED in-tree: all
  three boots wrap the load and refuse `corrupt_log_line` by name with an
  empty-log boot (apps/launch/runtime.ts:83-87, apps/rung-02/runtime.ts:62-70,
  apps/rung-08/runtime.ts:59-68 + red-first test at :150-171). The ladder
  writer's fixes landed before that checkpoint was filed; PM-02 should not
  re-open it. FINDING 3 in that checkpoint (OPS.md binary name) is the
  defect this session fixed — same finding, independently confirmed.
- **rung-05 runtime** (apps/rung-05/runtime.ts): boot refuses corrupt logs
  by name with zero bytes (T23), refresh refuses `rung05_fetch_failed` /
  seam names byte-neutral, adoption journals ONE gesture, undo restores the
  pre-refresh list, `readExpr` is total (refused eval renders nothing).
  The sweep-5 sibling note (inverse `{}` vs `0`) was already withdrawn by
  lane-25 inspection — empty map = whole-node remove is the tested
  convention (test.ts:126-127).
- **rung-06** (apps/rung-06/): one document, three emitters, re-import
  round trip — geometry integer-only, no second document model.
- **rung-08** (apps/rung-08/): propose → validate → accept|refuse loop,
  `rung08_prose_only` byte-neutral, ONE `w:"golem"` gesture, deterministic
  emit, T23 reopen; the sweep-4 undo/redo hard-coded-timestamp fix holds
  (boot takes the caller's clock).
- **media-factory roundtrip** (apps/media-factory/roundtrip.ts): the
  register's dead-export item is RESOLVED in-tree — `mediaInput` and
  `EXPECTED_DOCUMENT` have zero matches anywhere, removed by the live
  writer 23:34-35; gate green 5/5 after the removal. `deriveSessions` /
  `deriveStages` are pure projections over the checkpoint; the review probe
  is a read (byte-neutral string compare); venues named NOT BUILT, never
  simulated.
- **launch-demo runtime** (apps/launch-demo/runtime.ts): the checkpoint
  wraps the whole journey — an unexpected throw refuses `unexpected` by
  name, zero bytes; history DAG commit/undo/redo, publish deterministic,
  reopen folds.
- **ts/launch.ts**: every journey step proves or refuses by name; the clock
  is supplied, never read; version is document data (rung-10 §1), never
  caller-spelled.
- **ts/adapters/react/{read,import}.ts**: the bounded reader refuses text,
  expressions, components, string props, and non-numeric styles by name —
  nothing is dropped silently; the importer maps the emitter's geometry
  aliases back to document fields.
- **ts/workspace/{adopt,timeline,view-state,play,scan,statechart,commands,gate}.ts**:
  `adoptMerged` is the sweep-2 P1 fix's canonical form — merged bytes pass
  the grammar gate before any local byte changes, parse-class failures
  refuse `corrupt_log_line` (never raw JSON.parse text). 29/29 green.
- **Empty-catch scan** across apps/ and ts/ (settled surfaces): zero empty
  catch bodies — the app.ts:836 P1 class does not recur.
- **TODO/FIXME scan**: none in the settled surfaces.
- **Transient churn note**: a co-run of media-factory + rung-05 + rung-08
  flaked once during the ladder writer's live edits; the same three files
  pass 22/22 on a settled re-run — the live-writer churn class PM-01 has
  been diagnosing all day, not a defect.

## Summary

One doc defect fixed (OPS.md binary name + stale rung-07 line, both
mechanically verified). No code findings across the settled surfaces — the
sweep-5 P1/P2 classes are closed and their disciplines (named refusal,
zero-byte, supplied clock, pure projection) hold in every file examined.
The register's media-factory dead-export item may be marked CLOSED. The
ladder builds (rung-09..12) and model-contract are live-written and were
NOT audited — sweep 7 belongs after they checkpoint.

## NOT PROVEN / out of this sweep

- The live ladder builds (rung-09..12) and the model-contract wedge — live
  writers; audit after their checkpoints land.
- Anything the register holds as a user verdict (visual, desktop, Face Law).
- No commit — the commit is the user's act.
