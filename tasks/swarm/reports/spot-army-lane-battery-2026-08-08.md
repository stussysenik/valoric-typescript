# Spot — the army's fresh lanes verified headless; two stale text expectations found (2026-08-08)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic verification only, visual verdicts yours".

## The claim

The 14:5x spec-writer dispatched four series (edit/read/projections/rules)
and registered them with "NOT PROVEN: nothing run". The army (25 parallel
opencode writers) claimed every lane 15:09-15:24. This session ran the
army's fresh suites **headless and read-only** (zero product bytes), plus
the settled cold battery, plus the contract gates the spec-writer never
ran. **All four series validate (42/42), all four pass check-spec-contract,
the army's suites are green except TWO stale text expectations** (the
tests, not the round trip — probe-proven), and the settled tree is green
(~570 tests + templates leg).

## The army's lanes, measured (their files — zero bytes of mine)

| Suite | Result |
|---|---|
| read-timing + read-golem | 12/12 |
| edit-direct | 6/6 |
| edit-inspector + edit-layers + edit-graph + edit-motion + edit-undo | 30/30 |
| edit-timeline | 7/7 |
| import-tokens | 9/9 |
| layout-rules (ts side) | 7/7 |
| import-svelte | 7/8 — **text-leaf round trip RED** |
| import-vue | 7/8 — **text-leaf round trip RED** |

## FINDING (P2, the lanes' tests, not their code — recorded, not fixed)

Both `ts/adapters/{svelte,vue}/test-import.ts` "text leaf round-trips"
assert `replan.events` equals ONLY the geometry node
`[{path: ROOT, fields:{tag,x,y,w,h}}]`. Probe-proven (scratch/probe):
their own `planComponent` on the fixture already yields TWO events —
geometry + `content:<root>/Hello%20World {active:1}` (the T39 law, landed
03:40). The emitter round trip correctly preserves the content node; the
**test expectation is stale** (written against the pre-T39 drop). Fix
shape: the expected events array must carry both nodes — one line in each
test. The svelte lane closes its own round trip only when this lands.

## Contract gates the spec-writer never ran (now measured)

- `npx openspec validate --all`: **42/42 PASS** (incl. the four series).
- `node tasks/check-spec-contract.mjs edit|read|projections|rules`:
  **PASS** all four (15/25, 6/10, 9/13, 6/10).

## Cold battery, settled paths (all green)

- workspace pre-existing suites 61/61 (gate/scan/timeline/play/statechart/
  view-state/fit/sync-adopt/persist-seam/hot-reload-gate/commands)
- core TS seam 76/76 (frame, responsive, hot-reload, measure, gl-rate,
  motion, convergence, isolation, adversarial, text-emit/materialize/undo)
- registry/svelte-vue/projects/persist/launch/rung-01/08/09 66/66
- publish/store/relay/mvp/graph/command-palette/factory/e2e 44/44
- stress/format-boundary/resource/removal/relay-clone/golem-route/
  launch-checkpoint/rung-02/03/11 67/67
- ts/test.ts + test-registry 34/34
- apps rungs 05/06/08/10/11/12/13/14/15/16 123/123; rung-16 freeze 12/12
- model-contract corpus+boundary 12/12
- templates 11/11 + leg PROVED
- **ts/test-react-reader.ts 5/5** — the sweep-14 "OOMs at default heap,
  4/5 red" record is STALE on this tree (their fix landed; a stale parked
  item for the register to close)

## OBSERVED (recorded, not touched)

- The army is live in cargo (test/clippy/check + `--test expr
  motion_curve`) — the rules lanes' core side is claimed; cargo NOT run by
  me. Rules' ts readers pass against the current core.
- `edit-motion.ts` imports `./edit-timeline.ts` (wave-4 lane) — expected
  cross-lane dependency; both green in-suite.
- read-golem's `events[op.from]` positional indexing is safe: the
  from/to=positions root fix landed in op.rs (the hostile FINDING-1
  class), and `analyzeEvents` refuses unordered logs first.
- edit-layers `rowPaths` sorts `box-N` **lexicographically** — the
  canonical-digits class (sweep-14 FINDING 1) at 10+ rows. Their lane; a
  parallel spot already probed reorder/delete semantics on the same file.

## NOT PROVEN

- cargo workspace / clippy / wasm32 — the army's live builds (their acts)
- the wiring lanes (shell.ts, adapters/registry.ts, solver.ts,
  motion/index.ts) — untouched at fold, the wiring agents' acts
- browser feel and visual verdicts — the user's acts
- the two stale text expectations until the army's lanes land them

Record: this report, SESSION.md, tasks/session.log. Not committed — the
user's act; the army owns the tree.
