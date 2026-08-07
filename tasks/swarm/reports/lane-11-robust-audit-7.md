# Robust audit (lane 11 spot session) — sweep 7: the io-failure class, the rung-07 fixes, and the model-contract lane's convergence

Read-only sweep per CLAUDE.md §13 across what sweep 6 deferred or did not
cover: `apps/rung-07/` P1/P2 fixes (post sweep-5, closed by lane 08), the
`apps/media-factory/` + `apps/launch-demo/` projections (sweep 6 F2/F3
re-derived here), the `apps/model-contract/` lane (deferred by sweep 6 —
"re-audit after the lane closes"), the persist paths of every surface, the
theme and relay-concurrency surfaces, and the REFUSALS.md claim chains.
Failure classes: unhandled states, unnamed refusals, offline-first breaks,
gates that imply more than they tested, and the crash/recovery class the
reasoning contract names ("what happens after retry/crash/provider
failure").

## FINDING 1 (P3) — the io-failure class: three surfaces lose or throw a save silently, unnamed

A rejected `saveDocument` (disk full, localStorage quota, Tauri IPC
failure) is the one failure every surface answers differently — and three
surfaces answer it without a name:

1. `apps/rung-07/runtime.ts:209` — `journal()` calls `void this.persist()`.
   An io rejection becomes an UNHANDLED promise rejection: no name, no
   boundary, and the latest gesture silently misses the store — a reload
   replays a log without it. The awaited paths (undo, adopt, sync) at least
   propagate to a caller; the journal path is the only one that vanishes.
2. `ts/workspace/shell.ts:2306-2310` — `persist()` runs `void
   saveDocument(io, log.events())` at every settle point (gesture commit,
   drag end, playback stop; 14 call sites). Same class on the primary
   surface, where localStorage quota (5MB) is a real failure mode, not
   theoretical. A rejected write is unhandled; the disk silently holds the
   last settled snapshot and the next reload forgets everything after it.
   The tree-wide sweep found one more site of the same shape:
   `shell.ts:1806` (the project-switch path persists the current project
   fire-and-forget before switching — a rejection silently loses the
   current project's latest events on switch-back).
3. `ts/launch.ts:237` — `await input.store.write(finalLog)` after the
   journey: an io rejection escapes `runJourney` unnamed, propagates
   through `runCheckpoint`, and `apps/launch-demo/main.tsx` `run()` has a
   `finally` but no catch — the served workbench freezes on 'running…'
   with no name on the page.

Contrast that proves the class is fixable: `apps/rung-05/runtime.ts` and
`apps/rung-08/runtime.ts` await every save; the face routes its parse
failures to `activeRefusal` by name (app.ts:840-845, the lane-25 P1 fix).
The io failure is the one boundary that stayed unnamed.

**Route:** lane 04 (ts/**) + lane 05 (apps/**), P3. Fix contract: catch at
the persist seam, name the failure in the surface's status line
(`persist_failed` — the store keeps the last settled snapshot, the
in-memory log stays authoritative, the next settle point retries), and
never let the store hold a half-gesture. Red-first: an io seam that
rejects on the second write refuses by name and the next persist retries;
the rung-07 journal path awaits or catches instead of `void`-ing.

## FINDING 2 (P3) — the shell's sync catch-all still names nothing for non-RelayError failures

`ts/workspace/shell.ts:2357-2358`: `syncLine = err instanceof RelayError
? err.refusal : 'sync failed'`. Sweep 6's F1 moved `describeMerge` after
the gate, so the known classes are named — but `adoptMerged` awaits
`saveDocument` inside the seam (adopt.ts:43), and an io rejection there
still lands as the unnamed `'sync failed'` string, the exact string sweep
2 called a defect. Narrower than sweep-6's finding, same root: the
catch-all names nothing for the unknown class.

**Route:** lane 04, P3 — `syncLine = err instanceof RelayError ? err.refusal
: err instanceof Error ? err.message : 'sync failed'`, or route the adopt
persist through the FINDING 1 named seam so the catch can never see an io
failure.

## FINDING 3 (P3) — `catch (err: any)` at `ts/canvas/app.ts:713`

Law §4 (`any` is a defect) — the handler narrows correctly by
`instanceof RefusalError`; `err: any` is the un-narrowed catch, same class
as sweep-6 F4's `(window as any)`. Route: lane 04 — `catch (err: unknown)`
+ the existing narrowing.

## VERIFIED CLEAN / RESOLVED (this session)

- **rung-07 P1/P2 fixes, closed by lane 08, verified here:** `adopt()`
  refuses `corrupt_log_line` at the parse boundary with zero local bytes
  and the old engine kept (runtime.ts:154-162); `journal()` inverses are
  `null` for never-set fields (the golem/index.ts:122 canonical pattern)
  with the public `write()` verb exposing the seam; REFUSALS.md carries the
  `corrupt_log_line` row. `boot()`'s `replayLog` sits behind
  `canonicalizeLog` (persist.ts:92), so it cannot parse-fail by
  construction. Every `syncProject` call site in the tree
  (shell.ts:2335, rung-07 runtime.ts:138) routes through a gate-first
  adoption; no second adoption path exists.
- **media-factory projections:** sweep-6 F2 (STAGE_STEPS duplicated with
  drift — `generate: ['acquire','fold']` vs `['fold']`) and F3
  (prefixThrough/statesEqual duplication) re-derived independently here
  and confirmed; no new findings. My own `editRestoresPriorState`
  suspicion (`prefixThrough(log, ops[1]!.to - 1)` at roundtrip.ts:218) was
  a FALSE POSITIVE, killed by the coalesce math: the launch edit leg
  journals a single bare `set` event (from == to), so `to - 1` IS the
  pre-edit prefix — `test.ts:49` asserts it and verify.sh runs both
  media-factory gates (line 189), so the closed lane's claim holds.
- **model-contract (the sweep-6 deferred lane): CLOSED during this audit
  window.** The 3-writer collision resolved to ONE API. Two suspects
  tracked to in-lane resolution: (a) `refusals.ts` declared six names
  while the modules printed their own — the writer's 23:49-23:50
  unification made every module import the constants (live-loop,
  work-order, boundary, tape, tests), and test-work-order.ts now pins the
  shared table (the "every refusal the wedge prints is pinned" test,
  lines 119-136); (b) live-loop's `null as unknown as ProposalPacket`
  type lie (an `as` outside a parser boundary, masked by an `endedBy`
  short-circuit) — gone in the 23:50 rewrite, the parse path now flows
  through `proposeStaged`/`parseProviderOutput` with typed outcomes.
  Tasks 1.1-6.1 factory-closed by the lane (tasks.md 6/7 ticked; the
  remaining 7.1 is the user-gated commercial experiment, `test -s
  tasks/model-contract-review.md`); the lane-01 register reconfirm
  measured the suite 39/39 (corpus 5, boundary 6, work-order 7,
  provider-report 7, quality 5, live-loop 9). Residual, noted not filed:
  `boundary.ts:114` `estimatedCost as unknown as ProposalCost` inside the
  parser boundary — legal per §4. The quality gate (quality.ts) evaluates
  structure, 320/768/1440 widths, interaction, publish, reopen through
  PURE seams (renderResponsiveScene/evaluateState/publish) and prints the
  visual verdict `NOT PROVEN` — exactly the 6.1 contract, no serve.
- **theme.rs:** closed token set, named refusals
  (`unknown_theme_token`/`invalid_theme_color`/`unknown_theme`), ACTIVE_PATH
  pinned, self-contained.
- **server/tests/concurrent.rs:** barrier-released 30-run property against
  the expected three-way merge — no lost events; the axum shell serializes
  per project.
- **gl-rate:** honest error classification (refusal vs error), exact gate
  line shape; MOCK_TAPE now carries `doc {major,minor,patch}` version
  nodes (rung-10) and the golem rate leg and media-factory fixtures derive
  from the same data — no second model.
- **The two remaining bare catches in the shell** (pointer capture at
  1306, history-view fallback at 1726) are documented intents with named
  behavior.
- **rung-12 (built this night by parallel sessions, first audited here):**
  `ts/adapters/haxe/emit.ts` is a deterministic pure emit (children
  sorted, same state -> same bytes) with a proper string `quote()`;
  `apps/rung-12/host.ts` `embedLog` escapes `<` as `\u003c` — the
  script-block breakout the parallel session's critic pass found is fixed
  in the tree; `document.ts gateKinds` refuses `game_only_kind` on path
  segments wherever they sit (the F1 fix: a `sprite/hero` NODE journaled
  before the fix) and `rung12_physics` for curves outside the closed
  easing set; `REFUSALS.md` names all six refusals with where they fire
  and lists Lua/Unreal/OpenFL `NOT BUILT`. The host holds ONE fold (the
  core's); the emitted game never folds (`rung12_second_model` by
  construction).

## PM-03 adjudications (this session)

- **Auto-sync lane (18):** third-wave precedent stands — the mission
  contradicts T20(3); the re-scope is the user's choice, parked.
- **Lane-14 ownership touches** (mechanical theme/file touches): reconciled
  in practice — the theme API settled (2.1/2.2 closed, ACTIVE_PATH
  pinned), cargo unblocked, first full green. Record; no revert needed.
- **rung-09 collision (~23:27-23:31):** resolved by yield — the core
  session owns `core/src/layout.rs` + wasm `solve_layout` +
  `ts/test-rung-09.ts`; the competing TS solver was removed as a second
  model (T1). Agent-02's REFUSED admission records it.
- **rung-11 (generated review):** claimed by agent-05 (open_slice true,
  dated 2026-08-08) — in flight; agent-04 yielded. No lane-11 audit until
  it closes.
- **model-contract:** the lane's own writer is the single surviving writer
  (apps/** = lane 05); agent-01's three files were superseded by yield
  (third-wave precedent). The lane's checkpoint, when it lands, must name
  the closed tasks and gates.

## NOT AUDITED / NOT PROVEN

- rung-09 (REVERSED mid-audit: the Rust solver direction — `core/src/
  layout.rs`, wasm `solve_layout`, binding `solveLayout` — was REMOVED;
  the lane rebuilt in TS: `ts/layout/responsive.ts` + `ts/layout/
  solver.ts` (live at 00:05) + a rebuilt `apps/rung-09/`. `ts/test-rung-09
  .ts` was orphaned mid-reversal; the lane's own re-audit is due when it
  settles), rung-10 (pack build), rung-11 (claimed by agent-05,
  open_slice true).
- The cumulative gate: tsc errors fell 43 -> 15 per the sweep-6 final
  fold, all remaining in the rung-09/11 lanes' own in-flight tests; the
  clean `./verify.sh` exit-0 on a settled tree remains PM-01's next act
  (PM-01 has an open re-measure slice).
- The rung-12 leg is not yet wired into verify.sh (PM-01's act).
- Visual verdicts, live-model quality, economics — the user's, unchanged.

## Summary

One new failure class (io-persistence, P3, three surfaces), two residual
P3s (the sync catch-all, one `any`), zero refusals needed. Two
model-contract suspects resolved in-lane before close — the convergence
the sweep-6 report deferred was achieved by the lane itself, and the lane
closed 6/7 (7.1 is the user's commercial experiment). rung-12 verified
clean on first audit (the `</script>` breakout fix, the kind gate, the
REFUSALS chain). The cumulative gate stays the next PM-01 act on a
settled tree; rung-09's TS reversal and rung-11 are the next lane-11
re-audits.
