# Robust audit (lane 11 spot session) — sweep 9: the project-store boot seam, and the workspace/launch read seams

Read-only sweep per CLAUDE.md §13, taken while the wave builds the venue
lanes (rungs 13-16, ALL live at audit time — rung-13/14/15/16 gates red
mid-refactor; NOT audited, per the settled-file rule). Focus: the seams
sweeps 5-8 did not cover — `ts/projects.ts` (never swept), `ts/resource.ts`,
`ts/settle.ts`, `ts/store.ts`, the workspace read seams, and the golem rate
seam. Failure classes: unnamed throws escaping boot-adjacent boundaries
(BREACH-3), comment-vs-code contradiction (FINDING-2 flavor), and gates
that imply more than they tested.

## FINDING 1 (P1) — a corrupt project list throws a raw SyntaxError at the shell boot path, contradicting the store's own contract

`ts/projects.ts:34` parsed the `valoric:projects` key unguarded:

```ts
const parsed: unknown = JSON.parse(raw);
```

while the file's own contract (doc comment, line 49) says "A corrupt list
reads as empty — the project list is chrome, not the document; a corrupt
list must not crash the app." The shell's boot path calls `store.list()`
unguarded (`ts/workspace/shell.ts:2423` — `if (store.list().length === 0)`)
and the project rail reads `store.list()` on every render (shell.ts:1809,
1868, 1925). A corrupt `valoric:projects` key (partial write, old version,
user edit) threw `SyntaxError: Expected property name or '}' in JSON at
position 1` — an unnamed boot crash, the exact class the tree has been
closing by name everywhere else (`corrupt_log_line` at the doc seam,
`resource_snapshot_json` at the resource seam, `publish_invalid_manifest`
at the pack seam). Zero gate coverage: no test fed a corrupt projects key
(verified: ts/test-mvp.ts exercises only well-formed lists).

Mechanical probe:

```
ts/projects.ts list() with key '{not json!!'  -> SyntaxError (raw)
```

**CLOSED 2026-08-08 (red-first, sweep-8 precedent, ownership note filed):**
`parseList` now wraps the parse — a corrupt list reads as `[]`, never
throws — and a new gate `ts/test-projects.ts` (5/5) pins the contract and
the behaviors a fix must not regress (corrupt reads as empty and the store
still writes after; non-array reads as empty; create/rename/remove keep the
list a separate record; the per-project doc key; last-open memory and its
clear-on-remove). Gate: `node --experimental-strip-types --test
ts/test-projects.ts` 5/5, tsc 0, oxlint clean on the touched files.
Ownership note: `ts/projects.ts` + `ts/test-projects.ts` are lane-04 owned
paths (`ts/**`); the fix follows the register's routed-FINDING precedent —
lane 04 records or reverts.

## FINDING 2 (P3, closed) — the factory-closed rung-16 lane carried 7 oxlint errors (its own Verify gates never run lint)

The venues change closed rung-16 (tasks 16.1–16.4, gates all exit 0) while
`apps/rung-16/freeze.ts` + `test-freeze.ts` held 7 `no-await-in-loop`
errors — the cumulative `pnpm check` was red on a factory-closed lane
(closed green by its own gates, red on the tree's). The lane was cold
(last write 01:01) when swept.

**CLOSED 2026-08-08:** `test-freeze.ts`'s loop hoisted two needless
dynamic imports (`await import(...)` per iteration) to the static
imports — `LogEngine` + `replayLog`; `freeze.ts`'s store round-trip loop
stays sequential by design (determinism of the freeze is the point —
failures record in fixture order; the gl-rate.ts precedent) with the
justified disable. Re-verified: suite 12/12, leg PROVED, all four task
gates still exit 0, oxlint 0 in the lane, tsc 0.

## CHECKED CLEAN

- `ts/resource.ts` — the resource seam parses through named refusals only
  (`resource_snapshot_json`, `resource_snapshot_version_or_shape`,
  `resource_row_shape`, `resource_field_type:name`); gate 6/6 by name.
- `ts/settle.ts` — `settleLastOperation` coalesces the newest gesture and
  commits it; no throw path outside the core's commit (which refuses by
  name through RefusalError).
- `ts/store.ts` — the file I/O seam canonicalizes both read and write; a
  torn tail is skipped by the core, never thrown; gate 3/3.
- `ts/workspace/` — the sync ordering fix (sweep 6) survives the live
  PublishInput migration: `test-sync-adopt.ts` 9/9 (grew by a parallel
  addition), `test-commands.ts` 6/6, the workspace suite green.
- `apps/rung-10/pack.ts` — the sweep-8 FINDING-1 guard (manifest parse →
  `publish_invalid_manifest`) survives the lane's 00:51 rewrite, with the
  shape check (format/assets/fingerprint) intact.
- The pack seam's canonical twin `ts/publish.ts` — swept clean in sweep 8,
  unchanged since.
- `ts/gl-rate.ts` — the golem rate seam counts refusals and errors as
  named records (`kind: refusal|error`), never throws out of `measureRate`,
  and `formatRate` is the exact shape `verify.sh` consumes; seams
  injectable for the counting law.
- `ts/journal.ts` — the one-gesture journaling law (removal §4.2): per-path
  set/remove events inside mark_open..mark_close, empty patches journal
  nothing; the `Date.now()` stamp is the documented removal-law clock.
- `ts/workspace/{scan,play,gate,statechart,view-state,timeline}.ts` — no
  raw `JSON.parse` outside the core's seams; the DAG/history reads go
  through the typed binding.
- `src-tauri/src/lib.rs` — commands return `Result<_, String>` (named
  error paths); `unwrap` appears only inside `#[cfg(test)]`; the seam is a
  byte pipe with round-trip tests. `.expect` at the app run is the
  standard process-level exit.
- Native leg re-measured: `cargo test --workspace` 30 suites ok, 0
  failed; `cargo clippy --workspace -- -D warnings` 0 errors.
- `templates/` (the launch packet's depth-gated generation lane): the
  wave's closed lane — spec-contract PASS (8 req / 11 tasks, all ticked),
  gate 10/10 at 01:14; the artisan's hero-01 document merged into the
  wave's gate (the rung-12 merge precedent, per spot-yields-venues-
  templates.md). Files were still moving at 01:1x — polish in the lane's
  hands; not audited line-by-line.

## NOT PROVEN / NOT AUDITED (honest remainder)

- The venue lanes (rungs 13-16) — ALL LIVE at audit time with red gates
  mid-refactor (13: test.ts absent mid-rewrite, 14: 10/10 transient green
  then red again on a renamed export — DEMO_CAD, 15: 15/15 transient
  green with 4/15 red an hour earlier, 16: test-freeze imports a deleted
  freeze.ts). The settled-tree rule applies; PM-01 re-measures after they
  land. Observations recorded for their lanes (not fixes, live paths):
  rung-14's boot catch names every loadDocument throw `corrupt_log_line`
  — a persist-class error would be masked (P3, their call); rung-15's
  `embedJson` escapes `<` (`\u003c`) — the `</script>` breakout class is
  closed there.
- `ts/gl-rate.ts` + the golem rate seam, `ts/journal.ts` (the removal
  law), and the workspace scan/play/gate modules — read at seam level,
  not line-by-line (next sweep).
- The cumulative `./verify.sh` was NOT run (the tree is not settled; the
  re-measure is PM-01's act).
- `ts/projects.ts` line-by-line: the newId() `Math.random` tail stays the
  documented MVP scale — collision machinery would be speculative.

## FINDING 3 (observation, routed) — the wave's rung-14 lane (pre-close) carries 5 oxlint errors

**RESOLVED IN-LANE 01:22:** the wave's final edits cleared all five
(runtime.ts:126,173 useless spread fallbacks; test.ts unused imports) —
the lane closed lint-clean at 01:22:47/56, then factory-closed tasks
14.1-14.7. Tree-wide oxlint exit 0 + tsc exit 0 at 01:28. Nothing to
route; the observation is a record of the pattern (Verify gates never run
lint), not an open item.

## The venues ladder, measured whole (01:23)

| Lane | Gate | 14 task gates (13.x/14.x) | leg.sh | State at fold |
|---|---|---|---|---|
| rung-13 | 13/13 green | all 7 exit 0 | PROVED | landed 01:20, tasks unticked |
| rung-14 | 12/12 green | all 7 exit 0 | PROVED | landed 01:21, 5 lint errors (FINDING 3), tasks unticked |
| rung-15 | 15/15 green | all 6 exit 0 | PROVED | factory-closed, re-verified |
| rung-16 | 12/12 green | all 4 exit 0 | PROVED | factory-closed, re-verified, lint cleared (FINDING 2) |

All 26 venue task gates exit 0; all four legs PROVED — PM-01 can wire the
four legs into verify.sh and re-measure on the settled tree. tsc: 0 errors
tree-wide at fold time.

## Decision support for PM-03 — the check-spec-contract backlog, measured whole

Full sweep at 01:00: **16 PASS / 20 FAIL** (the register's "22 legacy
FAILs" was measured earlier; the delta is timing — venues/templates PASS on
both). The 20 failures are exactly three mechanical classes, no new work:

| Class | Changes (all pre-SPEC-CONTRACT, all closed) | Effort |
|---|---|---|
| tasks.md has no Verify lines (`0/N`) | canvas 0/13, clock 0/9, durable 1/11, emit-flutter 0/12, emit-react 0/9, expr 0/12, ledger 0/29, merge 0/12, mvp 0/12, nav 0/9, removal 0/16, verbs 0/10, product-horizon 12/17, workspace 8/43, relay 1/16, golem 1/11 | mechanical — one Verify line per task, from the tests that already gate it |
| proposal lacks NOT PROVEN | factory, rung-02, rung-03, rung-05 | one section each |
| proposal lacks strongest objection | launch-loop, rung-01, rung-06 | one section each |
| deliberately spec-free (frozen by its own proposal) | rung-04 | none — the checker's documented exception |

## Files touched by this sweep

`ts/projects.ts` (FINDING 1 fix, +8 lines), `ts/test-projects.ts` (new,
the red-first gate), `apps/rung-16/test-freeze.ts` + `apps/rung-16/freeze.ts`
(FINDING 2 lint closure, +3/-7 lines, ownership notes filed for both), the
lane-11 budget checkpoints, and `tasks/swarm/reports/lane-11-robust-audit-9.md`
(this report). The lint reds currently in the tree (`apps/rung-13/test.ts`,
`apps/rung-14/runtime.ts`) are the wave's live in-flight files — untouched,
their lane closes them.

## Snapshot map (for the register; not findings — the lane was LIVE at snapshot time)

- `apps/rung-13/` at 00:58: document.ts, surface.ts, runtime.ts,
  REFUSALS.md (all six venue13 names present incl. unregistered_source),
  host.ts, emit.ts, main.tsx, index.html ("rung 13" present), build.sh,
  leg.sh — but **test.ts ABSENT and dist/ absent**. Gate 13.1's first
  condition (`test -f apps/rung-13/test.ts`) is red. This is the rung-12
  precedent exactly ("the wave shipped apps/rung-12 without test.ts"): if
  the lane settles without the test file, a spot session closes 13.1-13.7
  per audit-rung-12-gate-completion. NOT a finding now — the lane may be
  writing it as this report lands.
- `apps/rung-14/` at 00:58: test.ts present (14.1/14.7 conditions green),
  REFUSALS.md carries 4 venue14_ names (14.5's gate expects five — snapshot
  only; re-measure at settle), dist/ absent (build not yet run). Still
  being written at snapshot time.
