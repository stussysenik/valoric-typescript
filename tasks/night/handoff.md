# Night handoff — spot folds 2026-08-08 (15:1x-15:5x), updated 20:50 2026-08-10

## Substrate tamed (this session — the swarm-failure fix)

The ultracode swarm (3,954 subagents, the scary stats) was failing on an
inconsistent substrate. Two concrete inconsistencies found and fixed:

1. **`tasks/state.json` had no `stage` key** — `s.stage` was undefined.
   `CLAUDE.md` §21's chunk protocol requires a machine-readable stage (-1..3);
   `tasks/factory.ts` and `daily-driver.mjs` both read this file. Set
   `stage:"0"` (contract: wedge + falsifier explicit, not yet user-proven).
   Committed `1c6cd0d`.

2. **9 untracked openspec dirs were swarm debris** — the other session's
   half-finished specs (`full-stack-observability`, `generator-targets`,
   `haxe-frontend-web-ios`, `launch-demo`, `long-horizon`,
   `representation-workbench`, `ui-architectural-overhaul`,
   `workbench-product-slice`, `workspace-first-use`). They referenced 15
   missing files, lacked the canonical `Status:` header, and tripped
   spec-driven agents with "No such file" / "cannot be empty". Audited:
   none are load-bearing (`verify.sh`/`long-horizon.sh` don't reference them;
   `CLAUDE.md` has zero references). Parked to `tasks/parked/openspec-debris/`
   (NOT deleted — recoverable). `openspec/` scan path is now clean.

Prominent substrate files (`CLAUDE.md`, `DOCS/FACTORY.md`,
`DOCS/AGENT-REASONING.md`, `DOCS/SCHEDULE.md`) audited for stale paths —
all resolve (only `ts/x.ts`, a doc placeholder, is "missing").

**Cumulative gate (background ID `bscuo1rjv`) running clean: 15 legs passed,
0 failures so far.** The 3 failures in the 18:57 clean log are NOT mine:
- rung-06 multi-surface round trip — other lanes' in-flight work
  (`apps/rung-06/emitted/*.svelte` + `ts/adapters/svelte|react/*` are
  dirty-tracked; §16 — leave them).
- rung-05 data-backed list — known-red repro by design (header: "RED NOW:
  ... fails until 2.1 lands the runtime"), not a regression.
- workspace shell e2e — Playwright/browser, NOT PROVEN territory (Face Law §9);
  the user's verdict.

## What was done in this window

**The 14:5x spec wave (edit/read/projections/rules) went live.** The army
(multiple "take a spot" sessions, 30+ procs) is implementing the series:
EDIT lanes 2/3/4/7/8 closed per the 15:40 register fold (15/15, their claim;
their own pnpm-check lint reds were mid-flight — PM-01 holds tree-wide lint),
PROJECTIONS importers (svelte/vue/tokens) in flight, RULES expr.rs landed in
core (12/12). shell.ts is the workspace lane's live file — the READ lane 4
wiring stays unowned until that lane settles.

**Spot phase 1 (this session): READ lanes 2+3 closed.**
`ts/workspace/read-timing.ts` + `test-read-timing.ts` (6 tests): per-op
event counts/durations through the analysis seam; stalls from the seam's
inter-op intervals (median, STALL_MULTIPLE=5, threshold printed; "no stalls"
a measured empty); `read_timing_unanalyzable` by name. `ts/workspace/
read-golem.ts` + `test-read-golem.ts` (6 tests): accepted/refused/pending
fold from proposal records; accepted MUST equal journaled golem ops
(`read_golem_count_mismatch` otherwise); rate with raw counts; seam guard →
`read_golem_unanalyzable`. Tasks 2.1-2.3 + 3.1-3.3 Verify gates all exit 0;
12/12 twice; oxlint 0 + tsc 0 on the files. A parallel 15:0x session's
`derive*` versions were superseded by these bytes (their own report blesses
the standing API as ONE writer's bytes — no revert-war).

**Spot phase 2 (this session): the parked op.rs P1 root fix landed.**
`coalesce` now sets Op.from/to to SLICE POSITIONS (in-bounds by construction)
instead of the events' SEQ — native `Analysis` no longer panics
index-OOB on unordered/dup-seq logs (the sweep-13 hostile NOT PROVEN).
Red-first: `core/tests/hostile.rs` gained
`native_analysis_is_safe_on_unordered_seq_logs` (panicked "len is 2 but the
index is 5" before the fix). Evidence: hostile 15/15, cargo test --workspace
33/33 green, clippy --all-targets -D warnings exit 0. Byte-neutral on
canonical logs (positions == dense seqs), so op hashes and wire bytes are
unchanged.

## Next action (the register's list stands; the register is live-folding)

1. `next[0]` — EDIT wave: army in flight; PM-01 wires verify.sh legs on a
   settled tree.
2. `next[1]` — READ series: lanes 2+3 CLOSED (this session); lane 4 (shell.ts
   docks) is the wiring lane's act on a settled shell.
3. `next[2]/[3]` — PROJECTIONS/RULES: army in flight.
4. Cumulative ./verify.sh re-measure on any future settled tree (army live
   all session; last registered close: 03:30 night, exit 0).

## NOT PROVEN (unchanged)

User verdicts, rung-04 patient, desktop E2E resume, the read panels' browser
feel, real-browser hot-reload measure, wasm-leg re-measure of the op fix
(byte-neutral by construction; launcher rebuilds continuously), margin.
Nothing committed in this window — the commit is the user's act (T38 §1.3:
multi-lane churn in the settled window; the register reconciles).

## T54 generative-showcase — GS-5 DONE (823de2f), GS-6 DONE (this session)

GS-5 journal verdict slot committed green (823de2f). `ts/showcase/journal.ts`
(journal + deterministic review packet, verdict is an input defaulting to
`pending`, never self-certified — Face Law §9), `tests/showcase/journal.test.ts`
(4/4 green), and the type seam `tasks/corpus/journal.d.mts` (sibling .d.mts
types the untyped .mjs corpus seam for an explicit .mjs import under
moduleResolution:bundler). verify.sh GS-5 leg wired.

GS-6 two-run comparison landed this session. `ts/showcase/compare-runs.ts`
+ `apps/showcase/compare-runs.sh` journal two runs against *different* briefs
(task-board + dashboard) and print acceptance per model, exit 0. Offline-
deterministic (VALORIC_MOCK=1 -> keyless showcase tape); the two model labels
are the per-model signal. Parametric `measureShowcaseReward(prompts)` +
`journalShowcaseGeneration({brief,model,prompts})`; second brief
`SHOWCASE_BRIEF_B` + `SHOWCASE_FROZEN_PROMPTS_B` (6 dashboard mock states,
verified passing the quality gate). `tests/showcase/compare-runs.test.ts`
(2/2 green). verify.sh GS-6 leg wired; spec GS-6 [x]. Both runs ACCEPTED
6/6 PASS, rejection_rate=0.0%.

**T55 code-editor — CE-3 DONE (e7d56e0, this session).** The editor's committed
App is now a DOCUMENT EVENT on the shared `journalOp` seam (mark_open/set/
mark_close — the same path a canvas gesture takes), not a private `App`
mutation (`edit_not_document_event`, CLAUDE.md §1). `ts/editor/app-to-ops.ts`
is the bridge: `diffApps(prev,next)` diffs `renderState(prev)` vs
`renderState(next)` into an Op journaled through `journalOp`; `prev===null`
rebuilds the whole doc. `ts/editor/editor.ts` commit gated on parse success
(`refusal === null && app !== null`) — a refused parse never re-journals the
retained prior app. `ts/ir/text-form.ts` parser now emits HIERARCHICAL path ids
(`root`, `root/0`, `root/0/0`) instead of flat `node:N` — the id scheme is the
parent/child discovery convention `toApp`, `renderState`, and the bridge all
share (`${path}/` prefix), and flat ids broke it. `tests/editor/same-event.test.ts`
(7/7 green, red-first held). verify.sh CE-1/CE-2/CE-3 legs PROVED; spec CE-3 [x].
`pnpm check` green. Coupled in the same commit: `ts/ir/toApp.ts` now decodes the
runtime fold's `tag` alias (WASM fold + importer both emit `tag`) with strict
precedence (kind → content-inference → act → tag → NStack) and defaults a missing
button `act` to 0; `ts/test.ts` emitter fixtures + regenerated rung-02/rung-06
emitted outputs follow from that decode. NOT PROVEN: that a human perceives the
editor and canvas as one surface — taste/face are the user's (Face Law §9).
CE-4 DONE (7523a79, this session). Parse diagnostics: a grammar-breaking
mutation surfaces the refusal INLINE at the offending line (1-based) with the
rule name; the last parseable App is retained; the user's text is never
dropped. The retention half was pre-wired in editor.ts:applyText (returns the
retained prior App on refusal, gates commit on refusal === null); the parser
records declLine per header so TextRefusal.path is the accurate line. This
commit added the diagnostics seam — a Diagnostic type {line, rule, message} and
getDiagnostics() deriving it from the last refusal (null when text parses).
tests/editor/diagnostics.test.ts (3/3, red-first held). verify.sh CE-4 leg
PROVED; spec CE-4 [x]. pnpm check green. NOT PROVEN: that a human perceives the
inline error placement — taste/face are the user's (Face Law §9).
CE-5 DONE (c312566, this session). The editor verbs a code editor needs:
caret + selection (offset↔line/col round-trip, clamped to [0,len], reset on
document swap), insert-at-caret (replaces any selection, re-parses, commits a
fresh App; multi-line supported), and tokenization. Undo/redo are NOT a private
stack — they route through the shared edit.undo/edit.redo command seam
(CE-2/SR-1); the shell owns the document log. New: ts/editor/tokenize.ts (pure
scanner for the App text-form grammar), tests/editor/tokenize.test.ts (9/9),
tests/editor/interact.test.ts (10/10). A refused insert retains the prior App
and never drops text (CE-4 invariant holds through insertText). verify.sh CE-5
leg PROVED; spec CE-5 [x]. pnpm check green. NOT PROVEN: a CDP-driven browser
run (tests/editor/interact.sh) — needs a render layer that does not exist yet;
the unit-testable core is proven here. Face/taste are the user's (Face Law §9).
CE-6 DONE (this session). Editor↔canvas parity: two verbs, one document. The
editor commits through the bridge (diffApps → journalOp); a canvas `Gesture` is
a pure DOM-free state machine appending the same mark_open/set/mark_close
events onto one LogEngine; both fold to one state (SR-1). New: ts/canvas/
gesture.ts consumed by test, tests/editor/parity.test.ts (4/4), tests/editor/
parity.sh. Proves headlessly — parity is a property of the shared seam, not the
face: (a) editor structural edit → canvas fold reflects it; (b) gesture move →
editor seeded from fold re-prints it; (c) editor edit + gesture on ONE log fold
to one document, only gesture kinds reach the seam; (d) gesture move and the
equivalent bridge field set fold to the same position. verify.sh CE-6 leg
PROVED; spec CE-6 [x]. pnpm check green. NOT PROVEN: text-form style encoding —
`print` drops style.x/y, so a pixel move is authored on the canvas and
reflected into the editor's view of the fold (proven in (b)), not typed in the
text form. Real-time collab is the saas-reference concern, not slice 1.
T55 code-editor lane: CE-1..CE-6 all DONE.
GS-2 (live Cerebras) rate-limited/poor overnight gate — parked.
