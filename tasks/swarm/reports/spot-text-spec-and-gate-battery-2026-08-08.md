# Spot session — 2026-08-08 03:5x: text spec landed, gate battery re-verified

Agent: artisan spot (user: "take a spot, continue until 150k worth of work";
unit + programmatic gates only — no browser, no visual verdicts).

## What this session closed

**The text change's missing spec (the last contract hole).**
`openspec/changes/text/specs/text/spec.md` did not exist: tasks 1.1–6.1 were
ticked and built, T39 was `agreed`, but `node tasks/check-spec-contract.mjs
text` FAILED on the missing `specs/`. This session wrote the spec — 8
requirements, 13 scenarios, delta-shaped — grounded in the implementation as
it stands on disk, not in the proposal's draft numbers:

- **Requirement 2 measures the cap on the ENCODED segment**, matching
  `grammar.rs`'s `text.len()` on the path segment and `read.ts`'s
  encoded-cap refusal — not the proposal's "256 characters" (decoded UTF-16
  units). A decoded-unit cap accepts texts the fold then refuses; the spec
  now names the refusal `text exceeds the 256-byte encoded cap` and gives the
  concrete counterexample (85 accented chars = 510 encoded bytes).
- **Requirement 1 names the ghost-anchor law**: a `content:` node whose
  anchor does not exist refuses `text_unanchored` (the sweep-13 FINDING 3
  rule, landed in grammar.rs at 03:35) and a bare `%` that does not open a
  two-hex-digit escape refuses `text_unescaped` (sweep-13 FINDING 2) —
  grammar-valid must imply decodable.
- Gate: `check-spec-contract text` FAIL → PASS; `openspec validate text`
  PASS.

Note on the fold: the 03:30 night phase committed the spec at 03:32:30
(3dc4e73, 181 lines, my v1); my two refinements (ghost-anchor +
encoded-segment) were reverted by a later worktree reset and re-applied this
fold. The committed v1 is contract-valid; the working-tree v2 carries the
wave's FINDING 1/2/3 law. The commit is the user's act.

## Verified on the wave-untouched or wave-settled paths (read-only)

- **Text lane gates, all green on the settled wave files:** cargo
  `text_grammar` 3/3 + `text_merge` 1/1 (the wave's ghost-anchor rule broke
  its own fixture at 03:35; fixed in-lane at 03:40 — the fixture now seeds
  the anchor), `test-text-import` 4/4, `test-text-emit` 3/3,
  `test-text-undo` 1/1. The sweep-13 FINDING 1 fix (importer measures the
  encoded segment) verified by direct probe: 85-space text decodes ≤256 but
  encodes 257 → refused by name at import, never emitted.
- **Workspace suite: 50/50** (register said 49/49 — the wave added a test;
  re-measured with the wave's live shell edits in place, no regression).
- **Face serve probe:** `curl :5175` → HTTP 200 (vite PID 51291, up 40+ min).
- **Responsive + hot-reload falsifier gates:** `ts/test-responsive.ts` 5/5,
  `ts/test-hot-reload.ts` 1/1 — both wired in verify.sh (lines 162-165).
- **Templates:** suite 11/11 (was 10/10 — the wave added `call-sheet`), leg
  exit 0; `hero-01` deleted from the worktree → the PM-03 dual-design
  collision is resolved mechanically (ONE registry, ONE spec dir
  `specs/templates/`).
- **rung-14 lint (sweep-9 FINDING 3):** closed by the wave at 01:22,
  re-verified exit 0 this session + leg PROVED.
- **Full contract sweep:** 14 PASS / 22 FAIL — the 22 are the documented
  PM-03 legacy backlog (pre-contract changes, three mechanical classes,
  audit-9's table); `text` moved from FAIL to PASS this session.

## Yielded (three-writer lesson)

- `core/src/grammar.rs`, `core/tests/text_{grammar,merge}.rs`,
  `ts/adapters/markup/read.ts` + `test-text-import.ts`, `ts/workspace/*`,
  `templates/` — the wave's live lanes all session; zero product bytes by me.
- The cumulative `./verify.sh` — NOT run (T38 §1.3: live writers on core +
  workspace until 03:40; the 03:30 night close measured EXIT 0 / 159 PASS on
  the settled snapshot and the sweep-13b session re-verified on a later
  tree).

## NOT PROVEN (unchanged)

User verdicts (all visual), rung-04 patient, desktop E2E resume,
real-browser hot-reload measure, live-model quality, payment and margin.
Not committed — the commit is the user's act.
