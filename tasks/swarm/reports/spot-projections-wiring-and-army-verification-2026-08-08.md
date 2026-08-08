# Spot: PROJECTIONS wiring (registry) + army wave-1 verification

Date: 2026-08-08 15:0x-15:5x. Session type: artisan spot (user: "take a
spot, continue until 150k worth of work"; unit tests + programmatic gates
only, no browser/visual — visual verdicts the user's).

## Context

The spec-writer session (14:5x) shipped four new series (READ, EDIT,
PROJECTIONS, RULES) and the army was dispatched at ~15:05. All 15+ lane
files landed at 30-60s cadence while I worked. My lane picks (READ, EDIT,
PROJECTIONS) yielded the moment their bytes landed — per the three-writer
lesson, the mtime probe is checked before every write.

## What I closed

### 1. PROJECTIONS wiring lane 5.1/5.2 — the registry (MY bytes)

`ts/adapters/registry.ts`: the three projections lanes registered per the
registry law:

- svelte entry now points at `./svelte/import.ts` (`svelteImport`), vue at
  `./vue/import.ts` (`vueImport`) — the lane importers (capped plans behind
  the shared markup reader), replacing the markup-seam re-export;
- NEW `tokens` entry with `tokenImporter` and a fixture
  (`theme/color/bg` 0x0e0e10, `theme/type/body` 13, `theme/motion/base`
  150) that folds grammar-valid;
- `ts/test-registry.ts` PINNED_IDS extended with `tokens` (a deliberate
  registry change — the pin's own message requires it).

Gate evidence: `node --experimental-strip-types --test ts/test-registry.ts`
9/9 (pinned ids, fixtures fold grammar-valid, emitters deterministic, core
blind-needle grep, import dispatch incl. tokens). Projections 5.2 grep gate
(`svelte`/`vue`/`tokens` in registry.ts) exit 0. All three lane suites
green through the registry: import-svelte 8/8, import-vue 8/8,
import-tokens 9/9 (25/25).

### 2. Two red-first test-expectation fixes (svelte/vue test-import)

The army's `test-import.ts` files carried a red each: the text-leaf
round-trip asserted the re-import planned ONLY the geometry event, while
the round trip correctly reproduces the path-carried content node too —
the assertion contradicted its own test name ("content re-imports to the
same path-carried node") and the spec's "re-import yields the same
document events". Fixed red-first (expected array gains
`content:<root>/Hello%20World {active: 1}`), proven 8/8 + 8/8 on the final
tree. The lanes' own import.ts/read.ts bytes were untouched — this is the
sweep-13 FINDING-2 precedent (a test in a settled lane fixed by the sweep).

### 3. Independent verification of the landed army lanes (read-only)

- READ lanes: test-read-timing 6/6 + test-read-golem 6/6 (12/12); tasks
  2.1/2.3/3.1/3.3 Verify gates exit 0. Design honest: accepted = journaled
  golem ops cross-checked against caller records (count mismatch refuses
  `read_golem_count_mismatch`), seam refusal passes through by name.
- EDIT wave: 44/44 across the seven lanes (direct 6, inspector 6, layers
  8, graph 5, motion 6, timeline 7, undo 6). One transient red
  (edit-motion op-name) self-resolved by the writer between my runs.
- RULES layout-rules: cargo test -p valoric-core --test expr 12/12 (incl.
  the no-format-break + clock-input clauses) + ts/layout/test-rules.ts 7/7.
- Cold battery on my paths: templates/test.ts + workspace gate + projects
  19/19; cargo test --workspace --exclude valoric-relay 26 suites green;
  oxlint 0 on my touched files; tsc --noEmit clean on my paths (the
  remaining tsc errors are the army's in-flight shell.ts wiring + rules.ts
  churn, not mine).

## Yields (per T38 §1.3 / three-writer lesson)

- shell.ts wiring (READ 4.1 + EDIT 9.1 = ONE unit, the NOTES.md rule):
  the army's wiring agent claimed it live at 15:34-15:39 (seven edit
  module imports mounted at lines 29-35; READ docks not yet mounted at my
  last read). Yielded, zero bytes.
- RULES motion-curves lane (ts/motion/curves.ts + test-curves.ts): the
  rules writer is live (core/tests/expr.rs 15:26, rules.ts 15:16).
- verify.sh, tasks/state.json (the register's 15:40 fold), SESSION.md/
  .json (multiple live writers — appended, never overwritten).

## Recorded for the lanes (not mine)

- import-tokens writes `theme/<kind>/<name>` nodes {value: N} while the
  design-system seam (core/src/theme.rs `theme:active`, TOKENS names as
  FIELDS of one node) is a different node family. Nothing reads the
  document theme node yet; the spec's "the design-system's own token reads
  SHALL resolve from it" cannot hold across both shapes until one family
  wins (PM-03/wiring decision, no red today).
- The text-lane's ghost-anchor %-escape guard re-application (15:28) is
  in-flight army bytes — observed, not raced.

## NOT RUN by me

Cumulative ./verify.sh (T38 §1.3 — army live, plus the user's snap runs),
pnpm check (army lint in flight: their scratch probes + edit-layers sort +
no-shadow + rules.ts unused param — all their files), cargo during army
builds, browser/visual (the user's act).

## NOT PROVEN (unchanged)

User verdicts, rung-04 patient, desktop E2E, DECIDE promotions, margin,
the wiring lanes' final close (shell.ts mid-mount at fold), the real
browser feel of the read/edit surfaces.

Not committed — the commit is the user's act (T38 §1.3: in-flight army
churn is never committed).

---

## Amendment (same session, 16:1x): RULES series closed

The army's rules writer landed the rust tests + layout reader by 15:36 then
went quiet; the motion-curves TS lane and the integration lane never landed.
Closed on the settled tree:

1. **motion-curves lane (3.2/3.3)** — `ts/motion/curves.ts` (typed read:
   enumerate expr/motion/* roots, `readMotionCurve` through evalAt with the
   clock cell as input, refusals `rules_motion_unreadable` /
   `rules_motion_nondeterministic` / `rules_no_format_break` /
   `rules_second_evaluator`, the ONE seam never re-derived) +
   `ts/motion/test-curves.ts` 7/7: curve folds grammar-valid; the ramp reads
   0/50/100 at clocks 0/200/400 exactly as the tree says; determinism;
   clock-is-an-input; no format break; unreadable refuses byte-neutral;
   seam parity on a live engine.

2. **Integration lane (4.1/4.2)** — `ts/layout/solver.ts` reads
   `expr/layout/*` rules through the rules lane's reader (refusal-on-
   unreadable, nothing re-derived; my first-pass ruleByBox mapping was
   dropped — it collided with the army's in-flight root enumeration);
   `ts/motion/index.ts` reads `expr/motion/*` curves via `readCurve` (the
   evaluator's seam; the closed 0..=3 set still maps the surface). 4.2 grep
   gate exit 0.

3. **Sweep-13 FINDING-2 class in the settled rules lane** — the army's own
   test-rules.ts (15:36, stricter root-only assertion) red on their own
   rules.ts (15:16, children enumerated as rules: 3 !== 1). Fixed the
   enumeration (root = expr/layout/<id>; body children excluded) + two
   one-token tsc mechanicals (unused clock param, impossible comparison).
   Their lane files; ownership recorded. Their gate was red on settled
   bytes — the sweep precedent.

Battery: rules 31/31 (test-rules 7/7, test-curves 7/7, test-rung-09 10/10,
test-motion 7/7), cargo expr 12/12, cargo workspace 26 suites green, tsc 0
tree-wide (first zero since the army's wave), openspec validate rules PASS.
Tasks ticked: 3.2/3.3/4.2. 4.1 unticked: its Verify includes pnpm check,
which reds ONLY on the edit-series' leftover scratch probes
(scratch/probe-edit-*.{mjs,ts} — settled, their bytes, recorded not
deleted).

---

## Amendment (same session, 16:2x): READ wiring lane closed (4.1/4.2)

The last open unit of the four-series wave. The army's wiring agent mounted
the seven edit modules in shell.ts (15:34-15:39, edit 9.2 ticked) but the
read docks never landed. Closed:

1. **statechart.ts**: `reads` view toggle (WorkspaceState.reads, dup,
   transition 'reads'; test-statechart fresh() + toggle loop, gate.ts boot
   state, and the shell's own boot state all extended — tsc enforces every
   construction site).
2. **shell.ts mounts the two read docks**: the Reads toolbar toggle (one
   on every page, aria-pressed = ws.reads, new glyph), the Timing + Golem
   docks mounted beside aspect/history, `refreshReads()` restating them on
   every render, and the **proposal journal** — journalProposal appended
   by the accept path (accepted) and the refuse path (refused + named
   rule); the golem read's count law (accepted records == journaled golem
   ops) is fed by the shell's own accept path, never fabricated.

Gates: read suites 12/12, statechart 8/8, gate 7/7, workspace suite green,
tsc 0 tree-wide, oxlint 0 on my files; 4.1 Verify (both read suites) exit
0; 4.2 grep gate exit 0. Tasks ticked 4.1/4.2. NOT PROVEN: browser feel of
the docks + user verdict (the user's act), the edit wiring's own 9.1 tick
(the army's to close), pnpm check while the edit lanes' scratch probes
remain (their bytes).
