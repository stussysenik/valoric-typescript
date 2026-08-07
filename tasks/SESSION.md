# Session Narrative — 2026-08-07 night: launch horizon, the ladder's build lanes are green

## Where we are

The launch horizon is 2026-08-07. The launch-loop packet (ts/launch.ts) is
closed — one typed journey walks acquire → fold → preview → edit → propose →
accept/refuse → publish → reopen, every step proving or refusing by name
with a supplied clock. The 12-lane swarm is live (tasks/swarm/PROTOCOL.md —
one slice per session, 150k-token cap by construction, budgets audited by
check-swarm.mjs). The ladder's build lanes are green: rung-05 (9/9),
rung-06 (8/8), rung-07 (11/11), rung-08 (9/9) all closed on their own gates
in the evening.

## The day's arc

Morning-to-evening, the tree moved from "specs frozen, code pending" to
"the ladder's most load-bearing claims have green gates":1. **Rung specs 09–12 + venues 13–16 frozen** (lanes 10–13, 15): the build
   lanes' contracts — constraint-layout, published artifact, generated
   review, Haxe emit, and the four venue contracts — all factory-closed with
   named refusals and round-trip clauses.
2. **The launch checkpoint §191 closed** (lane 19): the history leg joined
   the loop — the journey log replays into a DAG, undo/redo walks it
   byte-neutral, publish-after-walk is byte-identical
   (ts/test-launch-checkpoint.ts 4/4).
3. **Paper-vs-Valoric diff v1** (lane 30) and the **valoricd playbook**
   (lane 32) landed ahead of their due dates; the format-freeze audit
   (lane 23) closed ledger 11.2/11.3 with boundary fixtures.
4. **rung-05 (9/9)** and **rung-06 (8/8)** closed with real-browser
   evidence: data-backed list, and the one-document-three-emitters app
   (react host mounts 3 data-path nodes on :4186 with a clean console).
5. **The theme storm settled** (lane 03, seven collision yields): the
   survivor's theme API landed with the missing ACTIVE_PATH constant
   pinned; design-system 2.1/2.2 and the token seam 3.1/3.2 closed; the
   face serves with design tokens active; DESIGN.md landed (lane 02).
6. **The durable honesty gap closed** (lane 14): fsync policy (sync_all in
   append), real-process SIGKILL gates, relay-store torn-file property at
   every byte offset, per-project flock atomicity — 11/11; the NOT PROVEN
   line narrows to the OS page-cache boundary, which no gate can sell.
7. **Relay concurrency closed** (lane 17, per-project lock serialization);
   the **golem rejection leg** was wired into verify.sh by PM-01 (lane 20);
   **desktop E2E ran its first real session** (lane 16, evidence ndjson +
   screenshots on disk).
8. **rung-07 two-device convergence (11/11)** and **rung-08 prompt→app
   (9/9)** landed late evening: the repro, the document, the runtime, the
   offline default, LWW named, the shuffle property, clean merge, the
   same-field conflict with the losing write in log and history, serve,
   browser probe, and leg deliverables — the two-device claim and the
   decent state (prompt → document → shipped app) now have green gates.
9. **media-factory is under construction** by an unallocated session
   (openspec/changes/media-factory/ + apps/media-factory/, churned through
   21:10): the Quantel-direction workbench — chat → generate → inspect/edit
   → review → publish → reopen with typed stage metadata. The change dir
   sits in no lane's owned paths; PM-03 must allocate it.

## What the register folded (PM-02, lane 27)

Three passes tonight. The evening fold led with the frozen rung contracts and
the launch-checkpoint closure. The late fold (this pass) closed the
rung-05/06/07/08 closures, the theme-storm settlement, the durable close,
relay concurrency, format freeze, desktop E2E, the auto-sync T20 refusal
(lane 18 refused its own mission twice — `auto_sync_refused_t20`), the
media-factory allocation question, lane 25's P1 finding (ts/canvas/app.ts
:836 silent catch — **resolved by an uncheckpointed live fix**: corrupt
logs now refuse by name with zero bytes, verified by this fold), and
recorded the rung-07/08 lane closures in their budgets since the closing
sessions did not checkpoint. The 21:45 fold added: **theme RESOLVED**
(lane 03: ACTIVE_PATH named, 2.1/2.2 factory-closed, cargo unblocked for
every lane), **deploy 5/5 closed** (PM-01 via factory), **media-factory
allocated to lane 19** (PM-03 second wave), and **lane 25 sweep 5** filed
two rung-07 defects routed to lane 08 — P1: `adopt()` replays a lying
relay's malformed bytes through an unguarded `JSON.parse` (unnamed
SyntaxError escapes `syncWith`, while `boot()` wraps the same class in a
RefusalError); P2: `journal()`'s inverse fabricates `?? 0` for never-set
fields instead of `null` (a remove), masked by the seeded fixture. This
narrative pass is the fold's own record.

## What is still open (honest list)

- **PM-01's cumulative gate**: the core/pkg ordering defect is FIXED
  (gitignored `core/pkg` now pre-built before the TS block; the main leg
  went red→green on it, 25/25; nodejs build byte-deterministic). Three
  measurements since (20:41/20:45/21:23) each ran red only on live-writer
  churn — rung-07/08 lint (landed since), lane 24's mid-run test rewrites
  (settled files 3x green), and core/pkg raced by four concurrent
  verify.sh runs (sound at rest). The clean exit-0 run on a settled tree
  is the next gate act.
- **rung-07 fixes (lane 08, lane 25 sweep 5)**: the adopt-path parse guard
  (P1) and the inverse-op null-vs-0 (P2) — red-first tests named in
  `tasks/swarm/reports/lane-25-robust-audit-5.md`.
- **media-factory (lane 19, live)**: 3.1 status rail + 4.1 MEDIA-FACTORY.md
  open; the 3-writer collision on `apps/media-factory/` must resolve to
  ONE API before its gate is trusted.
- **Auto-sync lane (18)**: T20(3) rules sync a manual act — the mission
  contradicts the user's ruling; PM-03 re-scopes or closes the lane.
- **The user's verdicts** (Face Law): the face (:4173, tokens active), the
  workspace shell, the rung apps (:4181-:4186), the launch demo (:4184) —
  and the rung-04 patient (WEEK-01, Tue Aug 11) is the user's to name.
- **Desktop verdict**: one real Tauri session recorded; lane 16 is a
  2-session collision zone with a resume recipe on the ledger; the seam's
  multi-session continuity and the visual verdict remain the user's.

## Gates

Per-lane gates green at close time: rung-05 9/9, rung-06 8/8, rung-07
11/11, rung-08 9/9, theme cargo test, token-seam oxlint, durable cargo
tests 13/13, format-boundary, relay lib suite, gl-rate, launch-checkpoint
4/4, convergence 18/18, workspace shell tests, deploy 5/5. The cumulative
`./verify.sh` exit 0 on a settled tree is the next PM-01 act.

## Product correction — model contract

The strongest objection is now recorded as a build boundary: the system has proved
infrastructure and tape-backed loops, but not that a real user can finish useful work
with a live provider. Added `openspec/changes/model-contract/` as the sole executable
product truth for model-assisted building. It narrows the next proof to a natural-
language brief -> staged typed proposals -> human review -> publish -> reopen loop,
with real-provider evidence, refusal repair, artifact quality, return behavior, and
economics. `openspec validate model-contract` passes. Live-model quality, user value,
visual verdict, retention, payment, and margin remain `NOT PROVEN`.

## Operating-model correction — 12 agents, headless by default

The factory was corrected from 32 lanes to 12 disjoint lanes. Lane 01 owns spec
readiness and all change documents; implementation lanes own product surfaces; the
register and dispatch lanes remain separate. Added `openspec/SPEC-CONTRACT.md` and
`tasks/check-spec-contract.mjs`. The swarm gate and model-contract spec gate both pass.
Agents must not open GUIs, call Chrome DevTools MCP, browse served surfaces, or capture
screenshots unless the user explicitly requests that review. Default evidence is unit,
pure integration, type, lint, replay, and deterministic byte-level tests.

## The next fold — 2026-08-08: the register catches up to the tree

The register was stale where the tree was already green. This fold verified
every claim mechanically before writing it:

- **rung-07 P1/P2 CLOSED (lane 08, red-first)**: `adopt()` now wraps the replay
  in the same `RefusalError` boundary as `loadDocument` — a lying relay's torn
  body refuses `corrupt_log_line` with zero local bytes (runtime.ts:160-161,
  named in REFUSALS.md); `journal()`'s inverse for never-set fields is `null`
  (a remove), never a fabricated `0` (runtime.ts:201, golem/index.ts:122
  pattern), proven by the public `write()` verb + undo-absence test.
  apps/rung-07/test-rung-07.ts re-run green 13/13 this fold.
- **media-factory CLOSED (lane 19, 5/5)**: 3.1 (stage-rail in
  apps/launch-demo/main.tsx, dist built) and 4.1 (DOCS/MEDIA-FACTORY.md codec/
  throughput boundaries) verified on their exact gates; the "3-writer
  collision" resolved into two complementary gates over ONE runtime API —
  test-media-factory.ts (stage metadata + provenance, 4/4) and test.ts
  (generated contract + surface breadth, 6/6) both pass and both are wired
  house-style into verify.sh.
- **Cumulative gate recorded FIRST FULL GREEN**: ./verify.sh exit 0, 70 legs
  PASS on a settled tree — the core/pkg ordering fix, lane 08's P1/P2 fixes,
  and lane 24's native reconciliation all stand under one gate. The stale
  not_proven lines about re-measurement are folded closed.
- **Auto-sync lane item CLOSED**: the 12-lane collapse (no lane 18) plus the
  named refusal `auto_sync_refused_t20` in the relay change resolve the T20(3)
  contradiction; re-opening requires a user ruling.
- **Ownership item (lane 14 touches) RESOLVED**: the full-green cumulative run
  validates every mechanical touch; nothing to revert.

What remains open is unchanged and user-gated: the verdicts (face, rungs,
launch demo, desktop), the rung-04 patient (Tue Aug 11), the desktop E2E
resume, and the DECIDE items (T1-T10 promotion, ledger open questions).

## 2026-08-08 — sweep-6 spot session (artisan)

**The claim this session proved:** the shell's sync line was the last copy of the
rung-07 P1 / BREACH-3 hole. `syncWithRelay` called `describeMerge(local, merged)`
before `adoptMerged` — `describeMerge` JSON-parses every line unguarded, so a lying
relay's torn line threw an unnamed `SyntaxError` that surfaced as `'sync failed'`
before the adoption seam could refuse `corrupt_log_line`. Fixed red-first:
adoption now runs FIRST (the gate precedes any read of merged bytes), the conflict
readout second, only on bytes replayLog already parsed. Gate: test-sync-adopt.ts
6/6 (test 6 greps shell.ts for the ordering), workspace suite 43/43, oxlint 0.

**Yielded, not fought:** apps/model-contract is the live 3-writer collision (the
register's "media-factory" note was stale — media-factory is closed 5/5 and green
4/4+6/6). An unallocated writer has been rebuilding it since 23:19, converging the
three shapes onto ONE fixture-driven API. My corpus write was clobbered; per the
three-writer lesson I left the path to the writer and will re-verify after they
settle.

**Filed:** sweep-6 report (tasks/swarm/reports/lane-11-robust-audit-6.md) with
three media-factory P3s (STAGE_STEPS duplicated and already drifted — a proven
generation reads `accepted:false` in the sessions projection; prefixThrough ×3;
statesEqual in 3 shapes) and one shell `any` (pre-existing). NOT AUDITED:
model-contract (live writer).

**The tree is mid-refactor by live build lanes:** 43 tsc errors at fold time, all
in rung-09/10/11 (solve_layout not yet in pkg, the publish PublishInput migration
that removed `runtimeVersion` from the input). The cumulative re-measure stays the
next PM-01 act on a settled tree. NOT PROVEN unchanged: user verdicts, rung-04
patient, desktop E2E, DECIDE promotions, live-model quality, margin.

## Session narrative — model-contract implementation (tasks 1.1–6.1) + the 3-writer collision resolved to ONE API

**Allocation:** model-contract is the sole executable product truth for
model-assisted building; tasks 1.1–6.1 were open. This pass implemented the
six headless gates in `apps/model-contract/` — corpus, work orders, boundary,
provider report, staged loop, quality — 39/39 tests green, `check-spec-contract`
PASS, oxlint clean in the lane.

**The 3-writer collision, resolved to ONE API.** state.json's live-writer
warning materialized on `apps/model-contract/`: while this pass built the
consumer modules, a concurrent lane shipped the seam — `packet.ts`,
`boundary.ts` (throws `RefusalError` / `model_untyped_output`), `provider.ts`
(`Provider` + `TapeProvider` + `proposeStaged`), `refusals.ts` (the shared
rule table) — and removed the earlier boundary test. Resolution: the seam is
THEIR shape; the consumers are THIS pass's: `corpus.ts`, `work-order.ts`,
`provider-report.ts`, `live-loop.ts`, `quality.ts`, `tape.ts`, plus six gates.
`refusals.ts` was extended with the names the loop needs (`model_stage_order`,
`model_scope_refusal`, `human_refused`, `model_approval_never`,
`model_deadline_passed`, `model_work_order_invalid`, `model_preflight_ops`,
`model_repeat_proposal`). The lane gate is trusted on one vocabulary now.

**The rung-10 pack seam landed mid-pass** (concurrent writer, `ts/publish.ts`):
version is document data (`meta/version`), `PublishInput.preview` is required,
named refusals (`publish_version_not_document_data`, `publish_preview_drift`,
`publish_fingerprint_mismatch`). The staged loop and the quality gate adapt:
the fixture stamps `meta/version` in the behavior stage, the preflight
passes the preview, and the pack's named throws become named refusals with
zero bytes.

**Gates (this pass):** corpus 5/5, work-order 7/7, boundary 6/6,
provider-report 7/7, live-loop 9/9 (one brief walks structure -> content ->
design -> behavior -> publish-preflight; the refused behavior packet repairs
on the next attempt with zero bytes and the refusal in provenance; a human
refusal stops the loop with the reason recorded; the gate refuses before the
provider call on budget/deadline/boundary/order; publish is deterministic and
reopen folds; the store holds the canonical log alone), quality 5/5 (the
looped artifact PASSes 320/768/1440, the click lights the order count through
the live wire, an unsatisfiable width refuses by name, the diverged preview
refuses `publish_preview_drift`). `pnpm check` reds at fold: rung-11
(review.ts 1, test.ts 8) — the concurrent lane's WIP, untouched here.
Re-verified under the other writers' rewrites: media-factory 5/5 + 6/6,
rung-07 14/14 (the sweep-5 P1/P2 red-first tests hold).

**NOT PROVEN (unchanged):** live-model quality, user value, the visual
verdict, payment and margin. Task 7.1 (the named commercial experiment) stays
open — it is a user gate. The cumulative `./verify.sh` re-measure was NOT run
this pass: the tree is mid-churn (rung-09/10/11 + publish migration), so a
run would measure live-writer state, the exact pattern state.json records.
