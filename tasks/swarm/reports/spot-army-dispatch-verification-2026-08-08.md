# Spot session — the 15:0x army dispatch, independent verification sweep

Date: 2026-08-08 ~15:00-15:40. Session type: spot (user: "take a spot,
continue until 150k worth of work; unit + programmatic gates only, no
browser/visual — visual verdicts the user's").

## Context (PROVEN)

- The user dispatched the four next series (edit / read / projections /
  rules) to the army at 14:5x; the army was LIVE throughout this session,
  writing lane files at ~30-60s cadence from 15:05 onward (edit-direct,
  edit-inspector, edit-layers, edit-undo, edit-graph, edit-motion,
  edit-timeline, read-timing, read-golem, svelte/vue/tokens import lanes,
  rules.ts + core/tests/expr.rs + core/src/grammar.rs).
- Two live `verify.sh` snap runs were observed at session start (15:02-03,
  PIDs 44273/42504) — a settled-tree cumulative gate was NOT mine to run
  (T38 §1.3); nothing was committed (the commit is the user's act).
- I initially wrote a red-first gate for the read-timing lane
  (ts/workspace/test-read-timing.ts, 15:0x) but yielded it the moment the
  army's file landed under me (three-writer lesson) — zero bytes of mine in
  their lane; my lane pick pivoted to the rules wave (the only cold lane at
  the time), which the army also claimed at 15:16 while I probed it.

## Findings (all probe-verified, red-first where a gate exists)

### FINDING 1 — CLOSED RED-FIRST (my gate, their module; fix = their act)

**Their `ts/layout/rules.ts` `layoutRules()` enumerates the tree's INTERNAL
nodes as rules.** The spec (openspec/changes/rules/specs/layout-rules/
spec.md, requirement 1) says: "a layout rule is a document node at an
`expr/layout/*` path whose body is an encoded expression tree" — the rule
is the TREE (one per root), not its nodes. Probe: a document with one rule
at `expr/layout/0` (Call mul over Ref root/0.w, Lit 2) enumerates THREE
entries — `expr/layout/0`, `expr/layout/0/0` (the Ref), `expr/layout/0/1`
(the Lit) — and `readLayoutRule` on the children returns their leaf values
(100, 2) as if they were rules. A solver iterating `layoutRules()` would
treat tree nodes as standalone rules. My gate `ts/layout/test-rules.ts`
proves this RED (asserts exactly one rule root, `expr/layout/0`), then the
remaining 6 assertions (fold, determinism, reload replay, refusal names,
byte-neutrality, no-format-break, seam parity via LogEngine) pass. Fix (the
rules lane's act, one line): `layoutRules()` must return only rule ROOTS —
paths with no further `/` after `expr/layout/`. NOT fixed by me (their
file, their lane).

### FINDING 2 — OBSERVED, lane's act (their test, their lane)

**Svelte AND vue text-leaf round-trip tests assert a stale expected event
list.** `ts/adapters/svelte/test-import.ts` + `ts/adapters/vue/
test-import.ts` (text leaf round trip): the test's expected array is ONLY
the geometry event, but the module correctly re-imports geometry + the
content node (`content:<root>/Hello%20World`, `{active:1}`). Probe: the
original import plans BOTH events; the emit → re-import replans BOTH
events, zero refusals — the round trip HOLDS byte-for-byte. The test's
`deepEqual` expectation is stale (forgot the content event), not the
module. Fix (their lane): include the content event in the expected array.
Both suites: 7/9 each otherwise green.

### FINDING 3 — OBSERVED, army's in-flight (their lane, live-fixing)

**`core/src/grammar.rs` `validate_clock` refuses `kind:3` at any path other
than `expr/clock` (`duplicate_clock`)**, but the motion-curves spec
(requirement 1) mandates a Clock node INSIDE the `expr/motion/*` tree
("with the clock cell as an input — the core's existing Clock node"). The
army's new rust test `motion_curve_tree_evaluates_with_the_clock`
(core/tests/expr.rs) encodes the Clock at `expr/motion/0/2` and
`validate_state` refuses it — RED, 11 pass / 1 fail in
`cargo test -p valoric-core --test expr`. This is a genuine spec-vs-grammar
interaction the lane must resolve (allow `kind:3` inside `expr/*` trees as
a clock READ, not a second definition — or the tree references the clock
cell differently). The army was LIVE on grammar.rs at 15:28 while I
observed this — yield, record, do not race. Their layout rust test
(`layout_rule_tree_folds_grammar_valid_and_evaluates`) passes.

## Independent verification (programmatic, read-only) — PROVEN green

| Lane | Suite | Result |
|---|---|---|
| read-timing | ts/workspace/test-read-timing.ts | 6/6 |
| read-golem | ts/workspace/test-read-golem.ts | 6/6 |
| edit-direct | ts/workspace/test-edit-direct.ts | green (in 51-test batch) |
| edit-inspector | test-edit-inspector.ts | green |
| edit-layers | test-edit-layers.ts | green |
| edit-undo | test-edit-undo.ts | 6/6 |
| edit-graph | test-edit-graph.ts | 5/5 |
| edit-motion | test-edit-motion.ts | 6/6 (army fixed its own speed-op red between my two runs) |
| edit-timeline | test-edit-timeline.ts | 7/7 |
| import-svelte | ts/adapters/svelte/test-import.ts | 7/9 (FINDING 2) |
| import-vue | ts/adapters/vue/test-import.ts | 7/9 (FINDING 2) |
| import-tokens | ts/adapters/tokens/test-import.ts | 9/9 |
| layout-rules (mine) | ts/layout/test-rules.ts | 6/7 (FINDING 1 red) |
| openspec | npx openspec validate --all | 42/42 PASS |

Plus: `cargo test -p valoric-core --test expr` 11 pass / 1 fail (FINDING 3).

## What I shipped this session

- `ts/layout/test-rules.ts` — an independent, red-first gate for the rules
  lane's layout reader: fold-validity, root-only enumeration (FINDING 1,
  RED), determinism, reload replay (T23), no-format-break, named refusal
  `rules_layout_unreadable` with byte-neutrality, no-second-evaluator grep
  pin, and LogEngine seam-parity. Adopts the army's module API
  (`layoutRules`/`readLayoutRule`/`LAYOUT_PREFIX`) — a collided write
  between my first draft and their module; mine now tests theirs.
- Session log line, this report, handoff update.

## NOT PROVEN / not run by me

- Cumulative `./verify.sh` on a settled tree (two live snap runs + army
  writers all session; last green close = the 03:30 night phase, 159 PASS).
- `pnpm check` (army in-flight bytes).
- Real-browser / visual verdicts — the user's acts.
- Rules integration lane (solver reads expr/layout) — not yet landed.
- FINDING 3's resolution (grammar clock law vs Clock-in-tree) — the rules
  lane's act.
