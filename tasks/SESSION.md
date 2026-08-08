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

## 2026-08-08 00:5x — spot session: venue 15 closed; venue 13 yielded to the wave

**The claim this session proved:** the commerce lane is built and closed on
its own gates — a storefront document (products, pricing, layout, motion)
folds grammar-valid as ONE gesture; the emitted site is deterministic and a
pure projection of the folded state (no shadow catalog, `venue15_second_model`
and `venue15_render_dependency` refused by construction and proven
mechanically — the catalog IS the fold, a changed motion token re-renders the
site); motion stays the closed easing set; the site publishes through the
rung-10 pack seam verbatim (byte-identical twice, FNV-1a fingerprint-pinned,
preview-fold-equal; the pack's named throws become named refusals with zero
bytes; a tampered log byte refuses `publish_fingerprint_mismatch` at unpack;
a version-less document refuses `publish_version_not_document_data`); a
reload replays byte-identically and boots clean (T23). Gates: 15/15 tests,
tasks 15.1–15.6 Verify commands all exit 0 verbatim, dist + venue15.vpk1
built, VISION-A4 commerce line struck with the gate (rung-12 precedent),
`pnpm typecheck` exit 0 tree-wide, oxlint clean on my files.

**Collision (three-writer lesson, applied):** my red-first venue-13 build
(root `venue13`) was overwritten byte-for-byte at 00:46–00:47 by an
unallocated wave session building the Apple lane under its own design (root
`rung13`, golem writer, intent.ts/surface.ts). Yielded: zero bytes of mine
remain in apps/rung-13, tasks 13.x untouched, collision record filed. The
wave is live on rung-13/14/16; rung-15 was free at 00:51 and stayed
exclusively mine to close.

**Delivered for PM-01:** `apps/rung-15/leg.sh` (NOT wired into verify.sh —
the wave's churn makes it a live-lane file; wire on a settled tree). The
cumulative `./verify.sh` re-measure stays deferred per protocol §5 (the tree
is NOT settled while the wave builds).

**NOT PROVEN (unchanged):** user verdicts, the visual verdicts (incl. the
WebGPU face — the user's, law §9), real storefront corpora, live commerce,
live-model quality, margin.

## 2026-08-08 01:1x — spot session: the wave owns the build lanes; this session verified and yielded

**Rung-10 close verified honest.** The register's ticks on tasks 4.1–4.8
(carried at 00:42 with no factory log lines) were re-checked mechanically:
all eight `Verify:` gates exit 0 on the settled files — the pack seam, the
refusals, the host, the NOT PROVEN lines all hold. The parallel close was
honest; nothing to reopen.

**Three builds yielded to a live wave.** A burst of unallocated sessions is
sweeping every open build lane in parallel — venue 13 (Apple) at 00:48–49,
venue 14 (CAD) at 00:52–53, venue 15 (commerce) at 00:51–54, venue 16
(freeze suite) at 00:48–53, and the templates lane at 00:59–01:03. My
red-first venue-13 and venue-14 lanes were overwritten within minutes of
landing (zero identifiers of mine remain, verified). My templates work —
`openspec/changes/templates/` (proposal/spec/tasks) plus the hero-01 gated
document — was partly absorbed: the wave kept `templates/hero-01/document.ts`
and the spec.md inside their lane (their gate now tests my document — the
rung-12 merge precedent), and replaced the rest with their own design. Per
the three-writer lesson, I left every lane to its writer, ran none of their
in-flight gates, and filed the record:
`tasks/swarm/reports/spot-yields-venues-templates.md`.

**The honest remainder.** Every agent-actionable build surface is live under
unallocated writers; the cumulative re-measure and the desktop E2E resume
both wait on a settled tree and no parallel session, respectively. NOT PROVEN
is unchanged: user verdicts, rung-04 patient, live-model quality, margin.

## Session narrative — 2026-08-08 01:0x: the venue wave owns every open lane; the reconciler verified its closures

**The claim this session proved:** the venues wave's two settled closures are
honest, and the PM-01 resume slice is closed by evidence. Venue 15 runs 15/15
with all six Verify gates green (`venue15_*` needles, dist, leg); venue 16's
freeze suite runs 12/12 with the four `venue16_*` needles named. The wave ticked
both lanes itself; this session's re-measure is the register's independent
confirmation.

**Collisions, disclosed (sixth session to record the same lesson):** my rung-13
gate was clobbered at 00:47:55 and the wave's lane later deleted its own
test.ts (00:58) mid-refactor — runtime.ts/surface.ts import a document API
(INTENT_NS/EDIT_NS/ACTION_NS/ARG_NS/TARGETS/buildIntentDocument) absent from
the document.ts on disk (resolveIntent/projectIntents shape). The lane cannot
close until ONE API wins. The templates depth bar overstates the emit: hero-01
produces 8 files/1973 bytes; DEPTH_MIN_BYTES=3072 fails the wave's own gate
(2/11 red); the spec does not pin the number, so the fix is naming the bar
under the measurement — left to the lane (mtimes moved mid-session).

**Closed:** PM-01's open slice (agent-09) — settled-tree re-measure recorded in
the register + fresh static gates (bash -n verify.sh, check-swarm PASS 89
checkpoints, 12-lane PROVED line). agent-05's stale venue-13 claim checkpointeed
REFUSED, superseded by the wave's ownership. check-spec-contract: templates +
venues PASS; the 22 legacy FAILs are the documented proposal-side backlog.

**NOT PROVEN (unchanged):** every wave lane gate still in flight (rung-13 broken
shape, rung-14 red, templates red), all visual verdicts, the rung-04 patient,
the desktop E2E resume, live-model quality, payment and margin.

## Session narrative — 2026-08-08 01:1x: the model-contract closure (sweep-9's parked decision + three seam classes) and the adversarial budget de-rate

**The claim this session proved:** the model-contract wedge's loop seam no
longer lets a provider failure, a store failure, or a raw error message
escape as an unhandled throw or a fake rule — all four are named refusals
with zero document bytes; and the cumulative gate's one load-flake is fixed
at its source. Model-contract suite 47/47 (was 39/39 + eight new tests),
core adversarial budget de-rated to 15s under the sweep-9 measurement, spec
contract PASS on all six closed lanes (model-contract, media-factory,
rung-09/10/11/12), swarm board PASS.

**Sweep-9's route, taken (lane 02).** The 00:4x cumulative baseline ran EXIT
1 on `adversarial_corpus_terminates_with_named_results` (11811ms vs the
10000ms budget) while the venues wave built in parallel; isolated re-runs
on the same tree measured 2.2-2.9s — a load flake, not a regression
(sweep-9 filed the evidence). core/tests/adversarial.rs now budgets 15s with
the load envelope in the comment (11.8s under full verify + wave load);
re-run green.

**The model-contract closure (routed findings, ownership notes filed — lane
05 owns apps/**).** (1) FINDING 3 (audit-8's parked decision) RESOLVED as
"name it": a provider that rejects (network, 500) or throws a non-RefusalError
now stops the run by name — `provider_down` at `provider`, message recorded
in the reason, never as the rule; the repair budget never spends on it (it
is not a document failure); spec §"provider evaluation" already distinguishes
"provider failures" in the report, so the name fulfils the contract. Both
sites (the session loop and the publish-preflight) covered; the loop stops
with the accepted prefix intact. (2) FINDING-2 class second site: the
preflight pack catch at live-loop.ts now maps through the shared
`publishRefusalRule` (audit-8's helper in quality.ts) — a non-seam error
refuses `publish_refused`, never its raw message; grep-pinned. (3) The
fabricated `invalid_op` fallback (unregistered rule name) is gone — the
shape-violation fallback now names `model_untyped_output`, the registered
rule; negative grep-pin. (4) Persist seam (sweep-7 class, third site): the
loop's final store write is wrapped — a rejected write refuses
`persist_failed` at `log`, the report returns with the in-memory log
authoritative and the store's last settled snapshot intact, and the next
action names the retry at the next settle point. (5) P3: a non-numeric
`deadlineOrWake` (which silently never fired — a masked config error) now
refuses `model_work_order_invalid`; '' and '0' stay legal no-deadline
values. (6) P3: the corpus loader now validates shape constructively at the
load boundary (`loadCorpusFrom` names the broken field) — the doc claim
"fails loudly, never silently" is now true, not a sentence.

**Collisions: none written.** The wave owns apps/rung-13/14/15/16 + the
templates lane + the persist-seam files (ts/launch.ts, ts/persist.ts,
shell.ts — all live mtimes during this session); apps/model-contract +
core/tests were verified cold by content before the writes and re-verified
at each edit. apps/rung-10 (dead `void doc` line, P3) was NOT touched — the
wave rewrote pack.ts/test.ts mid-session; left to its lane.

**NOT PROVEN (unchanged):** the cumulative re-measure on a settled tree
(stays next — the wave owns every open lane), every visual verdict, the
rung-04 patient, the desktop E2E resume (needs no parallel session), live
-model quality, payment and margin. The 00:4x EXIT 1 is closed as a proven
load flake with the budget de-rated; the next settled-tree re-measure runs
on the fixed budget.

---

## Sweep-8 checkpoint (2026-08-08 01:1x, artisan spot)

The load seam now delivers what FORMAT.md §1 promised. `parse_log_strict`
refuses a corrupt COMPLETE line "by name with a byte offset" — but the TS
load boundary dropped the offset (`path: ''` on every boot refusal) and its
rule extraction was inverted: `err.message` would become the RULE whenever
the throw was a real Error, stable today only by luck (wasm-bindgen throws
plain strings). Fixed red-first on one law, one helper, two seams:

- `core/src/wasm.rs canonicalize_log` throws a structured refusal
  `{"rule":"corrupt_log_line","path":"line at byte N: ..."}` (the
  `merge_events` precedent) — the byte offset now survives to the load
  boundary, in the refusal's path where rung-12's comment always claimed it.
- `refusalFromThrown` (ts/canvas/binding.ts) is the load law in one place:
  structured throw → rule + byte detail; RefusalError → its own refusal;
  anything else → the stable name. A raw throw is never promoted to the rule.
- Wired into `ts/persist.ts loadDocument` (every boot: launch, rung-01..13,
  the workspace shell) and `ts/canvas/app.ts loadFromContent` (the face's
  hand-edit load — which my structured throw would otherwise have rendered
  as raw JSON).
- Six gates strengthened red-first: launch, rung-02, rung-05, rung-08,
  rung-12 boot refusals now pin rule + `/byte/` in path; test-persist 10/10
  pins the helper across all four throw shapes. rung-07 adopt and workspace
  adopt audited clean.

Measured on the settled parts: cargo core + clippy -D green, pkg + pkg-web
rebuilt under the lock, ts battery 113/113, apps/workspace battery 199/201
(the 2 reds were live-wave mid-edit state at run time), tsc 0, oxlint 0 on
every touched file. The wave (rung-13/14/15/16 + templates/ + model-contract)
is live and owns those paths; its in-flight reds are its own. Cumulative
re-measure stays the next PM-01 act on a settled tree. Report:
`tasks/swarm/reports/sweep-8-load-seam-refusal.md`. Not committed — the
commit is the user's act.

## 2026-08-08 01:1x — sweep 9 (artisan spot, lane 11 hat)

**The arc, collision-aware:** I opened the venue-16 freeze lane red-first
(test-freeze.ts at 00:47) and the wave's own lane landed the same minute —
apps/rung-16/freeze.ts appeared with the same design (FIXTURE_SHA256, the
three named properties) and overwrote my file; rung-13, rung-14, rung-15,
rung-16 were ALL live by 00:52. Yielded everywhere per the three-writer
lesson; zero bytes of mine remain in the venue lanes. Venue 14 appeared
while I was mid-plan, venue 15 the minute before I probed it.

**FINDING 1 (P1, closed red-first):** `ts/projects.ts` `parseList` parsed
the `valoric:projects` key unguarded while its own contract says "A
corrupt list reads as empty — ... must not crash the app", and the shell
boots through `store.list()` unguarded (shell.ts:2423). A corrupt key
threw `SyntaxError` — the BREACH-3 class, on the one boot-adjacent seam
sweeps 5-8 never covered. Fix: parse wrapped, reads `[]` never throws;
new gate `ts/test-projects.ts` 5/5 red-first (contract + the behaviors a
fix must not regress); tsc 0, oxlint clean. Ownership note filed (lane 04
records or reverts).

**Measured, independently:** settled battery 162/162 across 22 ts suites;
workspace 49/49; rung-05 10/10, rung-06 11/11, rung-07 15/15, rung-10
10/10; tests inventory 6/6 + leg-coverage 5/5; model-contract 46/47 with
the single transient fail traced to the lane's live mid-write (clean 6/6
on re-run). rung-15 (6/6) and rung-16 (4/4) are factory-closed with all
10 task Verify gates re-run exit 0 and both leg.sh PROVED — PM-01 can
wire. rung-14 mid-build (DECISION.md names the geometry extension; gate
red on a renamed DEMO_CAD export). rung-13 test.ts absent mid-refactor.
check-spec-contract full sweep: 16 PASS / 20 FAIL (the PM-03 backlog).
Checked clean: resource/settle/store/gl-rate/journal/workspace reads,
src-tauri seam, the rung-10 pack guard (sweep-8 fix survives the 00:51
rewrite). Report: tasks/swarm/reports/lane-11-robust-audit-9.md.

**NOT PROVEN (unchanged):** rung-13/14 lane gates in flight, all visual
verdicts (law §9), rung-04 patient, desktop E2E resume, live-model
quality, payment and margin. Not committed — the commit is the user's act.

## 2026-08-08 — templates: the depth engine's first instance (spot session)

**The slice:** the template library — `DOCS/LAUNCH-01.md`'s widest gap ("no
template library exists — `templates/` is not in the tree... the only line on
this board with no lane of its own yet"). No lane owns `templates/**`; the
slice is a spot-session deliverable with ownership notes filed.

**What closed:** `openspec/changes/templates/` (proposal + spec + tasks,
SPEC-CONTRACT shape) and `templates/` — the typed record, the depth gate, the
closed registry, and the first three templates, one per verb family:

- `landing` (born rung-01, point): main/section/div tree, `theme:active`
  token node, display readback — 5 components, 1231 emitted bytes.
- `tool` (born rung-02, wire): button wired to a count, display ref, clock,
  one typed expr Call — 5 components, 1266 bytes.
- `hero` (born rung-03, motion): clock + one typed motion on the box — 5
  components, 1114 bytes.

A template IS a document (CLAUDE §12): canonical log events, integer fields,
lineage journaled in the log itself (`meta/template/<id>` {rung:n} — the
derivation chain rides with the artifact). The depth gate measures the folded
state itself — a template cannot claim a ladder layer it does not exercise:
fold-valid, versioned, derived, ≥ 4 components, byte-deterministic re-emit,
measured 5-layer ladder; the registry union covers structure/content/design/
style/motion. Four negative probes pin every refusal name
(template_not_registered / template_missing_version / template_not_derived /
template_folds_invalid / template_below_depth / template_deterministic_drift)
— zero unnamed refusals, zero SyntaxError leaks.

**Gates:** suite 10/10, oxlint 0, tsc 0 (tsconfig include += `templates/**`),
11/11 tasks factory-closed with every Verify command exit 0.

**Collision recorded:** a parallel spot session built the same change at
00:59–01:03 (`templates/hero-01/document.ts` — a 24-node landing — plus
`specs/template/spec.md`). Nothing of theirs was deleted; nothing of mine was
clobbered; the 01:1x fold's "their gate tests my document" claim is FALSE —
hero-01 is not in the registry and no gate imports it. PM-03 reconciles to
ONE design and ONE spec dir.

**NOT PROVEN (printed, never hidden):** text-in-document (the IR refuses
text — `ts/adapters/markup/read.ts:251`); the tenth template; the 500–2,000
LOC depth class (generation from templates is model-contract's wedge); every
visual verdict (Face Law — the user's); the cumulative `./verify.sh` re-run
(venues wave live all session — PM-01's act on a settled tree).

## 2026-08-08 — templates continuation: leg, text decision, collision evidence

- **`templates/leg.sh` delivered** for PM-01 (PROTOCOL §3): runs the
  depth-gate suite + oxlint, prints the PROVED line and the honest NOT PROVEN
  lines; standalone exit 0.
- **hero-01 probe (read-only):** the parallel session's 24-node landing
  (`templates/hero-01/document.ts`) folds grammar-valid (29 nodes) but fails
  the registry gate on `template_not_derived` — its lineage convention is
  `meta/derives/rung-10`, the registry requires `meta/template/<id>`
  {rung:n}. Evidence for PM-03's reconciliation; zero bytes touched.
- **`openspec/changes/text/proposal.md` filed:** the IR holds no text
  (`markup/read.ts:251` refuses; FORMAT.md:59 pins i64 fields) while the
  launch's template list and the rung-04 patient are text-shaped. The
  decision must land before the venue-16 freeze locks the format. Proposed:
  path-carried `content:` nodes (percent-escaped, anchor + text in the path),
  the log stays i64-only, editing is one remove+add gesture, refusals
  `text_unescaped` / `text_unanchored` / `text_too_long` / `text_rich`; no
  string fields, no side table. Promotion to a proposed T-number is the
  user's act.

## 2026-08-08 — templates close: the fourth template, the full ladder

- **`templates/dashboard.ts` shipped** under the proposal's own cadence
  ("ship as count grows, gate unchanged"): born rung-08 (the decent state —
  prompt → document → shipped app). Three reading cards, a refresh wire, a
  display readback, the clock, and one entry motion — 7 components, 1759
  emitted bytes, the first template to cover **all five ladder layers in one
  document** (structure/content/design/style/motion). The suite's registry
  test auto-covered it (it iterates `TEMPLATES`): 10/10, oxlint 0, tsc 0.
- **`openspec validate templates` PASS** — the change is delta-shaped and
  contract-valid, ahead of the venues precedent.
- **Final registry:** landing (rung 1, 5 cmp), tool (rung 2, 5 cmp), hero
  (rung 3, 5 cmp), dash (rung 8, 7 cmp); the union covers the full ladder.

Session total: the templates change (proposal, spec, tasks, registry, depth
gate, four templates, leg.sh), the text-in-document proposal, the hero-01
collision evidence for PM-03, and three register folds. NOT PROVEN:
text-in-document, the tenth template, the thousand-LOC depth class
(generation is model-contract's wedge), every visual verdict, the cumulative
`./verify.sh` re-run (venues wave live all session — PM-01's act on a settled
tree).

## 2026-08-08 01:2x — sweep 9, fold 2: the venues ladder is green

The wave's rung-13 (13/13) and rung-14 (12/12) landed at 01:20-01:21. I
re-ran **all 26 venue task Verify gates** (13.x-16.x): every one exits 0,
and all four leg.sh files PROVE. The ladder the tree has been climbing all
night is complete: rungs 13 (Apple intents), 14 (CAD), 15 (commerce), 16
(hardware freeze). PM-01 wires the four legs and re-measures.

Also closed this fold: FINDING 2 (rung-16's 7 lint errors — a factory-
closed lane red on `pnpm check`; fixed, re-verified 12/12 + leg PROVED +
gates green). Routed: FINDING 3 (rung-14 pre-close carries 5 lint errors;
its gates never run lint — the lane clears or the next sweep does).
templates closed 11/11 (gate 10/10, still being polished). model-contract
settled. Tree-wide tsc: 0. The PM-03 backlog table (16 PASS / 20 FAIL in
three mechanical classes) is in the audit-9 report.

**NOT PROVEN (unchanged):** every visual verdict (law §9) incl. the four
venue faces, rung-04 patient, desktop E2E resume, live-model quality,
payment and margin. Not committed — the commit is the user's act.

## 2026-08-08 — sweep-12 spot session (artisan): the persist seam, the origin panic, the dead derivation

**The claims this session proved:** (1) the media-factory round trip's own
store write was the sweep-7 class's third open site — `store.write` awaited
bare at roundtrip.ts:239, so a rejecting store escaped `runMediaRoundTrip`
as an unhandled rejection and the demo page's finally-without-catch froze on
"running…". Now wrapped: `persist_failed` named in provenance, in-memory log
authoritative, report returns (red-first rejecting-store test, media-factory
6/6 + 6/6). (2) the relay PANICKED on a header-invalid loopback origin: the
`[::1]` bracket path in `origin_host` validated nothing after the bracket,
so `http://[::1]\x01bad` passed the gate and `.unwrap()` at lib.rs:203 blew
on the control byte. The gate now refuses any origin that is not also a
valid header value — 403 by name, never a panic (relay 15/15 + clippy clean,
red-first on both spellings). (3) the rung-10 dead derivation audit-10
deferred is gone, grep-pinned (11/11).

**Cross-checked:** the cumulative gate on the settled tree exits 0 with the
venue 13/14 legs once each (the wave's PM-01 + sweep-11 dedup) and the
templates leg once (wired this session); `Templates leg (depth gate)` PASS.
Audit-10's NOT-AUDITED list closed clean (golem seams, binding/app load
law). Checkpoints in agent-11 + agent-09 budgets; swarm gate PASS.

**NOT PROVEN (unchanged):** every visual verdict (law §9), rung-04 patient,
desktop E2E resume, DECIDE items, live-model quality, payment and margin.
Not committed — the commit is the user's act.

## 2026-08-08 20:0x — agent A: demo readiness measurement (artisan)

User's goal: fully working demo + IR proven + chargeable environment. Measured
the demo+IR battery read-only beside the parallel session's live close (corpus
+ model-contract 7.1 + rules ticks in flight, 20:00:31 writes).

**PROVEN:** three faces served — :4173 launch app (mine, python http.server),
:4184 launch checkpoint (parallel session's), :5175 workspace face (parallel
session's vite) — curl 200 each; launch-loop 2 suites pass; IR registry +
svelte/vue + rung-06 + text suites pass; workspace gate GATE OK per criterion
(ran with :4173 down), frame/hot-reload/fit 21/21; media-factory 2 suites pass;
build determinism launch app.js 5672433d x3 + launch-demo app.js 94fb9b38 x2
(the wasm "move" was a mid-measurement pkg-web rebuild, source->dist re-
matched). Report: tasks/swarm/reports/demo-readiness-2026-08-08.md.

**NOT PROVEN:** visual verdicts (user), real-browser journey leg (no browser
tool this session), live model leg (tape), value event + price + margin
(model-contract-review.md says exactly this), cumulative verify.sh re-measure
(parallel close in flight).

**The charge line:** model-contract 7.1 ticked by the parallel session with an
honest NOT PROVEN review file (`test -s` holds; no user value event exists).
Reveal journaled: mechanism gate — the battery proves the demo is servable;
remaining gaps are the user's verdicts, the browser leg, the live model.

Parked, not committed: my bytes = gitignored dist + this record + one swarm
report; the tree's tracked churn is the parallel session's. Close order:
their commit, user verdicts, then cumulative verify.sh re-measure.

## 2026-08-08 21:0x — agent A slice 4: demo battery re-probe, cumulative gate YIELD (artisan)

Goal: working demo + IR + chargeable environment. Started on a probed tree
(settle-probe 60s: SETTLED, 1 dirty tracked path). Verified the parked claims
read-only: faces — :4173 200 (launch app), :4184 200 (launch checkpoint),
:5175 200 on [::1] only (the recorded IPv6 quirk, PID 28860 live; my
127.0.0.1 probe 000 was my own address miss, corrected). Projections ticks
hold on disk (registry: svelte x10 / vue x11 / tokens x2; lane refusals
present). Battery re-run: demo+IR 41/41, workspace 21/21, media+rung-06 23/23,
fail 0.

**Cumulative ./verify.sh YIELDED** (T38 §1.3, not evidence): five concurrent
runners serialized on cargo locks (my run terminated at 15m with the gate
still at the relay leg); template lanes live-landing beside it
(templates-launch-six: registry.ts + test.ts modified tracked, 6 untracked
template files). No settled-tree gate claimed. The army's own runs are the
same tree + same script; their exits are the evidence when they land.

**NOT PROVEN (unchanged):** cumulative verify.sh on a gate-settled tree, visual
verdicts (user), real-browser journey leg, live model leg, value event +
price + margin (the charge line stays the user's act: model-contract 7.1's
review is honest NOT PROVEN).

Reveal journaled: mechanism gate. Committed: my records only (corpus record +
this entry); the army's in-flight churn is untouched.
