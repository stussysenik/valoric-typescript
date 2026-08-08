# Sweep-14 — CWD-absolute file reads + statechart verb pins (2026-08-08 03:2x-03:5x)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates only, visual verdicts yours".

## The tree was multi-writer all session

Three sessions live at once: the 03:2x responsive spot (responsive.ts,
orphan-constraint reports), the 03:3x hot-reload spot (test-hot-reload-gate,
frame.ts, measure-hot-reload, hostile.rs, sweep-13 reports), and the text lane
(core/src/grammar.rs, wasm.rs, text specs, rung-14). Plus the launcher
rebuilding apps/*/dist every few minutes (observed writes 03:14, 03:24, 03:29).
A tree-wide `git restore` at 03:43:41 wiped uncommitted churn in ts/workspace/
including my first sweep — the three-writer lesson, applied twice. Per T38
§1.3 the cumulative `./verify.sh` was NOT run; the tree never settled.

## FINDING 1 (P3, closed red-proofed in ts/**, reverted in workspace)

sweep-10 closed the CWD-relative `readFileSync` class for apps/** only
("media-factory and rung-12 already use URL-absolute, class closed").
Sixteen more sites in ts/** + ts/workspace/** still read CWD-relative paths:
green when verify.sh runs from the repo root, ENOENT from any other CWD — a
gate that is green in one runner and red in the gate, the exact sweep-10
class. Closed URL-absolute house-style (`new URL(..., import.meta.url)`):

- ts/test.ts (tsFiles + panelFiles arrays → URL[] entries, four direct
  source reads, local listRsFiles → URL[] with trailing-slash bases, the
  dual-target fixture read) — 34/34 green
- ts/test-registry.ts (listRsFiles → URL[], both call sites) — green
- ts/test-publish.ts (fixture read) — green
- ts/test-rung-01.ts (dist dir + REFUSALS.md, 6 sites) — green
- ts/test-svelte-vue.ts (both fixture reads) — green
- ts/adapters/flutter/run-emit.ts (fixture read) — green

Red-proofed: the affected suites run green from a foreign CWD (/tmp probe,
15/15) where they previously ENOENT. tsc 0, oxlint 0 on every touched file;
battery 55/55. Remaining sites are now URL-object reads (not the class) or
runtime APIs (store.ts, binding.ts, test-factory.ts take caller paths).

REVERTED by the 03:43:41 tree-wide restore (their act): the workspace part —
test-statechart.ts, test-sync-adopt.ts, test-persist-seam.ts, test-view-state.ts,
gate.ts `read()` — and the statechart pin below. Re-apply on a settled tree.

## FINDING 2 (coverage, red-proofed, reverted with the restore)

The wave's statechart (committed 961fd45) gained two verbs — `monochrome`
(boolean) and `theme` (dark/light pair) — but test-statechart's view-toggle
loop still iterates the old six verbs and no test pins the pair. Pinned
red-first: monochrome added to the boolean loop, theme's dark→light→dark
flip as its own test. Mutation red-proof: both cases removed from the
machine's `transition` → 2 tests red (8 pass); restored → 10/10. The shell
wires both verbs through `transition`, so a typo'd verb would silently dead
the buttons; now it cannot. Re-apply on a settled tree.

## Verified clean (read-only, no bytes)

- The hand-rolled posix path helpers replacing node:path in all four
  adapters (the wave's browser-compat rewrite): consistent with the
  committed emitted goldens — the launcher's rebuilds produced
  byte-identical emitted/ output, and `../../runtime.js` in emitted/rung02/
  matches the emitted/ layout (esbuild resolves it at build). No defect.
- The hot-reload spot's claims, independently run: test-hot-reload-gate +
  test-frame + test-measure-hot-reload + test-golem-route = 21/21;
  core/tests/hostile.rs (new byte-boundary gate) = 14/14 cargo green.
- The text lane's claims: text-in-document (T39, agreed) fully implemented —
  grammar refuses text_unescaped/unanchored/too_long/rich with the 256 cap,
  markup reader emits content: paths, react/flutter emitters decode, undo =
  remove+add; text suites 3/3; openspec/changes/text/tasks.md 6/6 ticked.
- The responsive spot's orphan-constraint change: consistent, tests added
  (their NOT PROVEN lines, run green in my battery).
- Workspace 49/49 on the committed wave before the restore; the theme/
  monochrome CSS classes exist (body.light-mode, body.monochrome-mode);
  golem's call-sheet routing is canonical-prompt-shaped and its template
  registers (TEMPLATES now 5 incl. call-sheet, templates suite 11/11).

## NOT PROVEN

- Cumulative `./verify.sh` re-measure on a settled tree (multi-writer all
  session; next[0]).
- The workspace part of FINDING 1 + FINDING 2 re-applied (their lane now).
- Visual verdicts on the served faces (user's act), user verdicts, rung-04
  patient, desktop E2E, live-model quality, margin.

## Next acts

1. On the settled tree: re-apply the workspace URL-absolute sweep + the
   statechart verb pins (5 min, this report carries the exact shape), then
   run the cumulative gate (next[0]).
2. Grep-gate the class: `grep -rn "readFileSync(" ts/ | grep -v "new URL"`
   must list only URL-object/runtime sites.
