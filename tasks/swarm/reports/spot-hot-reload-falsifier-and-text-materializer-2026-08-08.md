# Spot session — hot-reload falsifier, svelte/vue text, P1 materializer (2026-08-08 03:2x-04:1x)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates only, no browser/visual — visual verdicts yours".

## The tree was multi-writer all session

Three parallel sessions live (the 03:2x responsive/hot-reload spots, the
sweep-13c text-lane audit 03:3x-04:1x, the sweep-14 CWD/react-reader session)
plus a launcher rebuilding apps/*/dist and `git restore` at 03:43:41 that
wiped uncommitted verify.sh churn (documented in sweep-14's report). Per T38
§1.3 the cumulative ./verify.sh was NOT run; my deliverables are standalone
files plus one one-line importer fix, all green on the current tree.

## DELIVERABLE 1 — the MVP hot-reload latency leg (FIGMA-VS-VALORIC falsifier)

`ts/measure-hot-reload.ts` + `ts/test-measure-hot-reload.ts` (new, 4/4):
the falsifier's missing dimension. The wave's own hot-reload gate
(`ts/workspace/test-hot-reload-gate.ts`, 6 tests) proves projection
determinism (solve twice -> identical scene, byte-identical re-emit,
width-invariant live counts) but measures NO latency. Mine measures the
fold/render/solve/re-emit wall-clock with live event/op counts and asserts
the budget envelope (total 1000ms, stage 500ms) — numbers, not adjectives:

    MVP Hot Reload: 129 events / 44 ops, fold 0.6ms, render 0.4ms,
    solve 320px 0.5ms / 768px 0.6ms / 1440px 0.5ms, re-emit 0.7ms

The 12ms coalescing law's MVP shape holds in measured ms: the whole cycle
lands in ~3ms on the warm path (one warm-up pass runs first so cold JIT and
wasm-init cost are excluded — the browser face is warm in normal use). The
real-browser measure stays NOT PROVEN (the user's act). gl-rate.ts house
style: injectable `now` seam, exact gate line, offline integration pin over
the real wasm core. Oxlint 0, tsc 0.

**Wiring record (PM-01's act):** my verify.sh block (golem-leg pattern, after
the golem PROVED line, before the `face: REVIEW` section) was applied twice
and both times clobbered by the wave's `git restore` at 03:43:41 — the
sweep-14 report names that restore. The current verify.sh (03:49) carries the
wave's own hot-reload gate wired in the workspace block
(`run 'Workspace test (MVP hot-reload gate)'`) but not my measurement leg.
The leg is standalone (`node ts/measure-hot-reload.ts` prints the gate line;
grep regex verified). sweep-13b independently verified the same leg green and
claimed verify.sh:681 — that wiring did not survive either. PM-01 wires it on
a settled tree; the insertion point is the golem block.

## DELIVERABLE 2 — svelte/vue text emission CLOSED (the text lane's NOT PROVEN gap)

state.json's text change carried "svelte/vue text emission stays NOT
PROVEN". Red-first: the svelte and vue emitters structurally never consumed
`content:` paths — text silently dropped on both targets. Fix mirrored the
react/flutter seam (decodeContentText with the sweep-13 FINDING 2 guard:
malformed escapes render nothing, never throw) in `ts/adapters/svelte/emit.ts`
and `ts/adapters/vue/emit.ts`. Tests: `ts/test-text-emit.ts` gained svelte +
vue render cases and hostile-input coverage (5/5); `ts/test-svelte-vue.ts`
gained the text round-trip (import -> fold -> emit -> re-import converges
event-for-event) for both targets (9/9). Oxlint 0, tsc 0. The sweep-13c audit
(03:56) records the svelte/vue render as landed on its restored files — the
byte-identical change; no conflict.

## DELIVERABLE 3 — P1 CLOSED red-first: the importer's text nodes fold to nothing

FINDING (unrecorded until now): the markup importer pushed content nodes as
`fields: {}` (`ts/adapters/markup/read.ts`), and the core fold law
(`core/src/fold.rs`: "A set that writes nothing materializes nothing — an
empty {} node would be a read that coalesce's fwd patch cannot reproduce",
the lane-24 property) silently DROPS every imported text at fold. Probe
evidence: import -> fold held NO content node while coalesce kept it — fold
and coalesce disagree, the exact invariant the fold comment names. The
landed spec's own scenario ("plain text folds as one content node — THEN the
folded state holds the text as a node") FAILED on the tree. The sweep-13c
audit closed FINDINGs 1-3 (cap, decode crash, ghost anchors) but missed this:
its import suite asserts events, never the folded state.

Fix (one line): the importer's content node carries the core's own
materializer field, `{ active: 1 }` — the exact spelling of the core's text
tests (core/tests/text_grammar.rs set_line). New gate
`ts/test-text-materialize.ts` (3/3, red first): the importer sets a
materializer field; import -> fold holds the text as a node (spec scenario);
import -> fold -> emit renders the imported text. Wired into the verify.sh
text TS leg (file list + PROVED line; bash -n OK — this edit is additive in
the wave's own block, and it survived the wave's 03:49 verify.sh, so it
stands until PM-01's settled-tree wiring).

Regression sweep after the fix: text-import 4/4, text-emit 5/5, text-undo
1/1, svelte-vue 9/9 (incl. the text round-trip, which now converges because
the fold holds the text), cargo workspace fully green, tree-wide oxlint 0.
The round-trip tests (test-svelte-vue) passed 2/2 BEFORE my fix only because
they compared events — the materializer field IS part of the converged
events now, and the tests re-plan the same records (verified green).

## Measurements (numbers, not adjectives)

- Workspace suite: 49/49 at session start -> 61/61 at fold (the wave added
  test-hot-reload-gate 6 + test-fit 5 during the session; all green).
- Full TS battery (my sweep): 40 suites, 257 pass, 1 fail at one point —
  the 1 fail is `ts/test-react-reader.ts` (sweep-14's new untracked file,
  written 03:57): it OOMs at default heap and fails 4/5 with 512MB. Proven
  INDEPENDENT of my changes: stashed my read.ts edit, re-ran, identical
  OOM+fails; the react reader path (ts/adapters/react/read.ts) never touches
  my markup/read.ts edit. The sweep-14 lane's file, mid-write; recorded.
- Face serve: `curl -fsS http://[::1]:5175/` = 200, `id="wb"` present
  (the live vite answers on IPv6 ::1 — 127.0.0.1 refused; the gate's probe
  pattern uses 127.0.0.1, worth a note for the wave).
- FINDING-3 (rung-14 lint): confirmed cleared (oxlint apps/rung-14/ exit 0,
  no output). Tree-wide oxlint exit 0, 0 errors.

## Collisions and yields

- YIELDED: verify.sh wiring (wave's file, restored under me twice), the
  core/text lane files (sweep-13c mid-write), ts/workspace/* (wave's GUI
  session), test-react-reader.ts (sweep-14's in-flight OOM — their file,
  their fix; the class is real: a hostile style value spins or OOMs the
  react reader, their report claims it's closed but the tree shows 4/5 red).
- My four emit/read edits: svelte/vue emit.ts (2), markup/read.ts (1),
  plus 3 new test files (test-text-materialize, measure-hot-reload,
  test-measure-hot-reload) + 2 extended suites. All standalone or
  additive-in-place; zero overwrites of live lanes (mtimes checked before
  each edit).

## NOT PROVEN (unchanged)

User verdicts on the served faces; the real-browser hot-reload measure at
320/768/1440 with live counts (the falsifier's browser leg); the cumulative
./verify.sh on a genuinely settled tree; test-react-reader's class (sweep-14
lane); desktop E2E; margin. Not committed — the commit is the user's act.
