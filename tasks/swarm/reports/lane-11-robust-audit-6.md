# Robust audit (lane 11 spot session) — sweep 6: the shell's sync ordering and the surfaces that settled after sweep 5

Read-only sweep with ONE adjudicated fix, per CLAUDE.md §13 across the surfaces that
landed or changed after sweep 5: `apps/media-factory/` (closed 5/5), `apps/rung-08/`
(closed 9/9 code), the launch checkpoint (`apps/launch-demo/runtime.ts`,
`ts/launch.ts`), the strict-parse law seams (`ts/persist.ts`, `ts/relay.ts`,
`ts/workspace/adopt.ts`), and the in-flight `apps/model-contract/` (live writer).
Failure classes: unhandled states, unnamed refusals, offline-first breaks, gates
that imply more than they tested.

## FINDING 1 (P1, FIXED red-first by this session) — the shell reads merged bytes before the gate admits them

`ts/workspace/shell.ts:2336` called `describeMerge(local, merged)` BEFORE
`adoptMerged(io, merged)` (old :2341). `describeMerge` (`ts/relay.ts:78-90,95-111`)
JSON-parses every line unguarded. A lying relay's 200 with a torn final line threw
an unnamed `SyntaxError` out of `describeMerge`, caught by the shell's net
(`syncLine = 'sync failed'`) — the unnamed failure BREACH 3 (adopt.ts comment) and
the rung-07 P1 class were supposed to eliminate. The adoption seam refused
`corrupt_log_line` correctly, but the parse in front of the seam meant the seam was
never reached. The lane-08 fix guarded `adopt()`; the shell's own sync line was the
one remaining unguarded parse of merged bytes.

**Fix (adjudicated to this session; ts/workspace is lane 04's path — checkpoint
filed):** the ordering law is now mechanical — `adoptMerged` runs FIRST (the gate
precedes any read of merged bytes), the `describeMerge` readout second, only after a
successful adoption (replayLog already parsed every line, so the readout cannot
throw). A refusal names the rule in the sync line; zero local bytes change.
Red-first test: `ts/workspace/test-sync-adopt.ts` test 6 greps shell.ts and fails
unless `adoptMerged(io, merged)` precedes `describeMerge(local, merged)` (the
tree's enforcement style, per test-statechart/test-view-state). Gate: 6/6 red-first;
workspace suite 43/43; oxlint 0. A corrupt merged body now lands
`sync refused corrupt_log_line: ` — named, byte-neutral.

## FINDING 2 (P3, RESOLVED by parallel session) — media-factory: one stage table, two copies, already drifted

`STAGE_STEPS` existed twice: `apps/media-factory/stages.ts:87-96`
(`generate: ['acquire', 'fold']`) and `apps/media-factory/roundtrip.ts:126-135`
(`generate: ['fold']`). Consequence: on the happy path the sessions projection
reported `generate.proposal = {accepted: false, opId: null, refusal: null}` — a
SUCCESSFUL generation reading as not-accepted (fold is a read; the boolean type
forces `false`); on the refused path (golem_no_tape at acquire), `stages.generate`
named `golem_no_tape` while `sessions.generate` named `empty_log` (the fold step's
own refusal) — two narratives of one generation. The media-factory gates (4/4 +
6/6) did not pin the sessions' generate row, so the drift was silent.
RESOLVED 2026-08-08 by a parallel artisan session: `STAGE_STEPS` is now ONE
exported table (`stages.ts:93`), `roundtrip.ts` imports it (roundtrip.ts:29) and
both the rows and the sessions derive from it (roundtrip.ts:139). Media-factory
gates re-verified green 10/10 after the change. Dead exports found by the pm-02
fold (`mediaInput`, `EXPECTED_DOCUMENT`) were removed in the same pass.

## FINDING 3 (P3) — media-factory/launch-demo: `prefixThrough` and `statesEqual` duplicated with drift

`prefixThrough` is copied byte-for-byte three times (apps/launch-demo/runtime.ts:54,
apps/media-factory/roundtrip.ts:149, apps/media-factory/test-media-factory.ts:48) —
three places to change if the log format ever moves off `seq`. `statesEqual` exists
in three shapes: launch-demo/runtime.ts:41 and ts/launch.ts:69 (raw
JSON.stringify — key-order sensitive) and media-factory/roundtrip.ts:84
(sortKeys — order-insensitive, intentional for MOCK_TAPE comparison, unmarked).
Route: lane 05, P3 — one shared helper module under apps/ (or ts/), the sortKeys
variant named `statesEqualOrderInsensitive`.

## FINDING 4 (P3, noted, NOT fixed) — `(window as any)` in shell.ts sync path

`ts/workspace/shell.ts:2349-2350` (`(window as any).log = log`) is a law §4 `any`
defect, pre-existing (debug surface). Not touched: surgical strike — the sync
ordering fix is the slice. Route: lane 04, P3.

## CHECKED CLEAN

- **media-factory runtime** (`roundtrip.ts`, `stages.ts`, `fixture.ts`): the
  round trip gates 4/4 + 6/6 green on this run; the store holds exactly the
  canonical log; provenance keeps every refusal; venues say NOT BUILT, never
  simulated; the launch checkpoint (`runCheckpoint`) folds every branch version to
  its log prefix, reads never move the DAG, publish is byte-deterministic and
  reopen folds. The reviewer probe (`reviewOp`) is a pure read — zero bytes,
  proven by string compare across the probe.
- **rung-08 code** (`document.ts`, `propose.ts`, `emit.ts`): 7/7 green on this run;
  propose/accept journals ONE `w:"golem"` gesture; the emit step gates the folded
  state before writing and is deterministic; prose refuses `rung08_prose_only` by
  name with zero bytes.
- **The strict-parse law seams**: `ts/persist.ts` loadDocument wraps the canonicalize
  throw in `RefusalError` (named, byte-neutral); `ts/workspace/adopt.ts` refuses
  corrupt lines by name inside the seam; `ts/relay.ts` syncProject/cloneProject
  never parse the response (adoption is the caller's) — after FINDING 1, every
  current caller of `describeMerge` feeds it bytes the gate already admitted.
- **`apps/model-contract/`**: under live construction by LANE 05 at audit time —
  the unallocated-writer pattern was misread; the writer IS the lane, resolving
  the 3-writer collision itself (corpus.json/corpus.ts/boundary.ts/packet.ts/
  tests all converging on ONE fixture-driven API). Final probe 23:58 on the
  resolved API: boundary 6/6, corpus 5/5, provider-report 6/6, work-order 7/7
  GREEN; live-loop 6/9 and quality 1/5 are the lane's mid-flight reds (still
  iterating, tasks unticked). The collision is RESOLVED — 4 of 6 gates already
  pass on one coherent shape. Re-audit the final two gates after the lane closes.

## Summary

One P1 closed red-first (the shell read merged bytes before the gate — the last
copy of the rung-07/BREACH-3 hole), three P3s routed (media-factory single-table
drift, duplicated helpers, one `any`), zero new refusals. The tree carries 43 tsc
errors at audit time, ALL in live lanes' mid-flight refactors (rung-09/10/11 build
lanes: solve_layout not yet in pkg, publish PublishInput migration) — the
cumulative gate stays the next PM-01 act on a settled tree, and this session ran
only its own gates (protocol §5).
