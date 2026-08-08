# PM-01 gate wiring — cumulative-gate legs wired, nothing run

- **Date:** 2026-08-08 15:2x
- **Session type:** spot (lane 09 / PM-01), user's boundary: unit tests +
  programmatic verification + visual verdicts are the user's acts.
- **Report file:** this document. state.json folded; SESSION.md appended.

## The slice

state.json `next[4]` (PM-01, settled tree): the cumulative gate's missing
legs, wired. verify.sh is lane 09's file (sweep-11 FINDING 2 + sweep-12
precedent) and was cold since 05:05 — no session owned it, and every
change's tasks.md forbids the army from touching it. The 15:1x yield list
left it for PM-01. This session took it.

## What was wired

1. **Hot-reload latency leg** (the sweep-13b claimed wiring that the 03:43
   restore wiped): `node ts/measure-hot-reload.ts` inserted after the golem
   PROVED block, mirroring the golem capture+regex shape. The gate requires
   the exact `formatHotReload` line shape (`^MVP Hot Reload: [0-9]+ events /
   [0-9]+ ops, fold ...ms, render ...ms, solve 320px ... / 768px ... /
   1440px ..., re-emit ...ms$`) and prints the measured line as PASS; the
   budget envelope (`withinBudget`) is asserted inside the script itself.
   Failure sets the gate's fail flag — a latency or grammar regression
   changes the line's shape and fails by shape, not by text.
2. **Frame gate re-wired** (the recorded boot-seed re-wire shape,
   `boot-seed-seam-and-frame-gate-2026-08-08.md`): `ts/test-frame.ts` after
   the responsive leg, with the PROVED line naming the mechanical claim and
   the NOT PROVEN remainder (real-browser measure — user's serve and judge).
   `test-frame.ts` prints its own HOT GATE OK lines and NOT PROVEN lines.
3. **Golem rate suite wired** (the FINDING-4 class from check-legs: a gate
   that runs nowhere can go red silently): `ts/test-gl-rate.ts` in the golem
   section — the counting law with stubbed seams, the exact gate line, and
   the offline frozen-tape pin; the drop-in leg above it is the measure.
4. **Text-materialize gate ratified**: already wired in the text TS leg
   (verify.sh text block, `ts/test-text-materialize.ts`) — confirmed in
   place, no byte changed.
5. **127.0.0.1-vs-[::1] face probe note confirmed**: the sweep-14 note that
   the live vite answers IPv6-only stands; the probe shape (127.0.0.1 with
   the already-listening check) is kept by design — the pre-probe catches a
   listener on either family only when it answers; recorded, not changed
   (a probe change is a face-gate decision, the user's).
6. **test-react-reader OOM confirmed closed**: the 04:1x hang fix (FINDING 2)
   is what flipped it; the 15:1x battery measured it 5/5. The stale next[4]
   item is closed by record.

## FINDING-4 class — confirmed and decided

- **model-contract 6 suites** (test-boundary, test-corpus, test-live-loop,
  test-provider-report, test-quality, test-work-order): **RATIFIED
  standalone-by-design**. Their change's own `Verify:` commands run them per
  task; the cumulative gate requires the checker (`check-spec-contract
  model-contract`, a hard FAIL on breakage). Wiring six unrun suites into
  the cumulative gate would build a gate on software no session observed —
  a defective gate. `check-legs.mjs` continues to print the honest NOT
  PROVEN for them.
- **golem ts/test-gl-rate.ts**: wired (above) — it is a small seam suite,
  observed shape-identical to the wired drop-in.
- **apps/rung-08/test.ts**: WIRED (my first probe misread a truncated
  `ls | head -30` as a missing file; the file is committed at 01:09 and
  carries the lane's red-first repro). The leg runs the contract suite
  (`ts/test-rung-08.ts`); the app-local suite (task 2.2, 9 tests) ran under
  the lane's Verify gates but nowhere under the cumulative gate. Wired
  house-style beside the leg (one run ref, PROVED line naming the lane's
  claims: named refusals byte-neutral, ONE w:golem gesture, deterministic
  emit, reload replay, corrupt-line boot refusal, persist_failed seam).

## Static verification (what I may do)

- `bash -n verify.sh` exit 0.
- `node --check tasks/check-legs.mjs` exit 0 (unchanged file).
- Every new ref exists on disk; each leg has exactly one run ref (dedupe
  law holds); PROVED-printf text mentions carry no `--test` token, so
  check-legs's ref scan is not confused.
- `node --check` on the report's cited scripts not run (measure-hot-reload
  already validated by the 04:1x fold's own run + the 15:1x battery).
- state.json re-parses as valid JSON after the fold.

## NOT RUN (the user's acts)

- Every unit suite, `pnpm check`, `cargo test`, `./verify.sh`, serve/curl,
  browser. The wiring is proven statically only; the user's next
  `./verify.sh` re-measures the cumulative gate with the five new legs (frame, golem rate suite, hot-reload latency, lane-08 harness, rung-08 app suite).

## NOT PROVEN (unchanged)

- The cumulative gate on a settled tree (the army's four series are
  mid-flight; the tree is churning).
- User verdicts, rung-04 patient, desktop E2E resume, DECIDE promotions
  (T40-T43 proposed), live-model quality, margin, the real-browser hot-
  reload measure.

## Read-only audit addendum — the army's post-audit bytes (15:17-15:19)

Focused static pass over the lanes that landed AFTER the 15:2x audit
(edit-graph 15:18, edit-layers 15:18, edit-timeline 15:19, rules.ts
15:16). Zero bytes written in their lanes; findings routed by record.

1. **P2 ROUTED (edit-timeline lane): silent rounding of fractional keyframe
   values** — `keyframeOp` refuses a non-integer `tKey` by name
   (`edit_timeline_missing_time`) but `Math.round(value)` at
   ts/workspace/edit-timeline.ts:84 rounds a fractional value silently. The
   lane's own contract says "integer fields"; the sweep-14 FINDING-3
   precedent (react reader: fractional style values refuse by name — the
   canonical-digits law) classes silent rounding as a defect. The boundary
   is asymmetric: time refuses, value rounds. Suggested fix (the lane's):
   refuse a non-integer `value` by name (`edit_timeline_bad_value` or the
   existing `missing_time` shape), red-first.
2. **OBSERVATION (wiring lane, lane 9.x): three independent box-N index
   sources** — edit-graph's `nextNodePath`, edit-layers' `nextBoxPath`, and
   the shell's `insertBox` each compute max+1 independently; edit-graph's
   doc claims the shell's convention by contract. A divergent insertBox
   (gap-filling, reuse) would collide paths at wiring time. Verify the
   three agree when lane 9.x lands (a negative-grep or equality test at
   wiring, not a new law).
3. **edit-layers P1 stands** (the 15:2x audit's routing): reorderRow/
   deleteRow append before any grammar gate — a refused delete of a wired
   row leaves bytes (orphan_wire at commit). The lane's current bytes
   (15:18) still show the pattern; the routed fix (pre-append gate + named
   refusal + wired fixture) is the lane's.
4. **edit-graph + edit-timeline are byte-safe by construction** — they build
   Ops only; the caller gates (the edit-inspector pattern); no append in
   the files; refusal names fire before an op is returned.
5. **Grammar integration confirmed (read-only):** `motion:` nodes carrying
   extra `t_key`/`value` fields pass validate_state (motion field checks
   are closed-set on at/curve only) — the timeline lane's keyframes-as-
   extra-fields concept is grammar-valid; the spec's singular "one
   keyframe per track" language matches the implementation's one-pair
   shape.

## Pending post-settlement wiring (recorded for the next PM-01 pass)

When the army's four series settle, these Verify-gated suites run nowhere
under the cumulative gate (check-legs prints them unwired). Exact refs at
record time:

- edit wave (7): `ts/workspace/test-edit-{direct,inspector,layers,graph,
  timeline,motion,undo}.ts` — one run block each or one multi-file run,
  house-style, plus the tasks.md 9.x wiring-lane gates.
- read series (2): `ts/workspace/test-read-{timing,golem}.ts`.
- projections (3): `ts/adapters/{svelte,vue,tokens}/test-import.ts`
  (+ the registry re-point — the wiring lane's file, `ts/adapters/
  registry.ts`).
- rules (2): `ts/layout/test-rules.ts` + `ts/motion/test-curves.ts`
  (+ the core expr tests ride the cargo leg automatically once the rust
  red tests land).
- model-contract (6): RATIFIED standalone-by-design (this session) — their
  change's Verify gates; the cumulative checker hard-fails.

## Commit-story note

The working-tree verify.sh at session start already carried uncommitted
wiring from the 04:1x-04:3x folds (react-reader suite, the text TS leg
with the materializer gate, the workspace additions: hot-reload gate,
frame-fit, persist seam, sync-adopt, and the leg-coverage block with its
templates-comment amendment). This session's diff adds five legs on top
(frame gate, golem rate suite, hot-reload latency, lane-08 harness,
rung-08 app suite). `git diff verify.sh` = prior sessions' wiring + this
session's; a phase commit on a settled tree takes the whole delta, and
`bash -n` + `check-legs` (91 wired / 24 unwired, zero dangling) hold on
the combined file.
