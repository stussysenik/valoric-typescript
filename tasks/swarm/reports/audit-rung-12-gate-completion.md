# Audit: rung-12 gate completion + wave findings (spot session, 23:3x–23:5x)

Auditor: unallocated spot session ("take a spot, continue working"). Headless
only — no browser, no GUI, no screenshots. All findings verified mechanically
with node tests or grep before being written. The tree was mid-wave: rungs
09/10/11/12 and model-contract were under live construction (62 opencode
processes observed at 23:31).

## 1. Completed: rung-12 red-first gate (tasks 4.1–4.6)

The rung-12 wave delivered `apps/rung-12/` (document, runtime, emit, host,
REFUSALS, leg.sh, build.sh) but NO `apps/rung-12/test.ts` — the lane's own
leg.sh printed `NOT PROVEN: rung 12 — apps/rung-12/test.ts absent`. This
session completed the build lane:

- **`apps/rung-12/test.ts`** — 15 tests, every spec §5 clause mapped to an
  assertion: scene folds grammar-valid as ONE gesture; game-only kinds refuse
  by name; physics (curve outside the closed easing set) refuses
  `rung12_physics`; Haxe import refuses `rung12_haxe_import` with zero bytes;
  a write outside the closed path set refuses `rung12_schema_edit`; the
  runtime holds no second model (`read() === fold(events())`); the haxe
  target is registered; emit is deterministic twice; the target-blindness
  absence grep (word-bounded haxe/lua/openfl over core/src + core/tests)
  holds; input journals through the standard writer (`w:"human"`, set verb)
  and replay reproduces the folded state; reload replays byte-identically;
  a torn tail is skipped (FORMAT.md §1) and a corrupt complete line refuses
  by name without killing the boot (T23); NOT PROVEN lines printed.
- **`document.ts` gateKinds fix** — FINDING F1 below, closed red-first.
- **`runtime.ts` journalRaw seam** — FINDING F2 below.
- **REFUSALS.md** table row updated to name the node-kind enforcement.
- **`tasks.md` 4.1–4.6 closed** — every Verify gate ran green; `dist/` built
  (4.5); build.sh additionally compiled the emitted Haxe (`haxe compile:
  PROVED (emitted Main.hx is valid Haxe)` — a haxe toolchain is present).
- My audit probe file removed after use; zero other bytes left in the
  rung's directory.

## 2. Finding F1 (CLOSED here): game_only_kind enforced on fields, not node kinds

The spec's refusal table and scenario name NODE KINDS: "a node kind that only
a game needs — sprite, physics, audio, scene — is refused `game_only_kind`".
The landed `gateKinds` checked only FIELD names on nodes under the root. A
node path `rung12/sprite/hero {tag:3}` passed the gate (probe at 23:50:
`gateKinds(candidate)` → null), and `journalInput`'s closed-path check
accepted it (starts with `rung12/`) — a sprite NODE journaled into the log.
A `sprite/hero` node outside the root got mislabeled `rung12_schema_edit`
instead. The spec scenario was unmet.

Fix (red-first): added `GAME_ONLY_KINDS = ['sprite','physics','audio','scene']`
and a kind-segment check in `gateKinds` — the kind of a path is the segment
after the root (or the first segment outside it); a game-only kind refuses
`game_only_kind` wherever it sits. Test added: `rung12: a game-only NODE KIND
refuses game_only_kind (spec §1 scenario)` — red before the fix, green after.

## 3. Finding F2 (CLOSED here): rung12_schema_edit was unobservable

REFUSALS.md claims `rung12_schema_edit` fires at `runtime.ts journalInput`,
but every public runtime verb (input, moveBox, clockTick) uses closed paths —
no public act could trigger it; the refusal was dead code. Added a public
`journalRaw(path, fields, t)` seam (a thin wrapper over the same
`journalInput`; the game's own verbs stay closed by construction) and a test
(`inventory/coins` → `rung12_schema_edit`, zero bytes). The lane may prefer
its own seam; the refusal is at least observable now.

## 4. Findings left OPEN (the waves' live state, not mine to fix)

- **F3** — `apps/model-contract/` lane tests red at 23:56: test-live-loop +
  test-quality showed 12 failures (e.g. `Expected state to be an object` at
  quality.ts:111, live-loop session failures across accept/provenance/repair/
  budget gates). The directory converged at 23:37–23:49 (boundary, work-order,
  refusals, tape, quality all rewritten by the lane since 23:37). CLOSED by
  the lane itself by 00:1x: test-live-loop + test-quality re-run 14/14 green.
  MY files from earlier (work-order.ts, refusals.ts, test-work-order.ts,
  boundary.ts) were superseded/absorbed by the lane; the lane's
  test-live-loop.ts imports `completeWorkOrder` from test-work-order.ts
  (23:39) — the 3.1 helper survived as their fixture.
- **F4** — lint reds in fresh wave files: `ts/test-rung-09.ts:88`
  (consistent-function-scoping), `ts/test-rung-09.ts:171`
  (no-constant-binary-expression), `ts/test-rung-11.ts:28` (unused ROOT
  import). `pnpm check` (verify.sh) reds on them until fixed.
- **F5** — observed and FIXED by the wave itself: the new
  `publish_version_not_document_data` law in ts/publish.ts (documented at
  23:34) briefly reded media-factory/launch; ts/launch.ts now journals a
  `doc: PROJECT_VERSION` node in the first gesture. Verified green: launch
  10/10, media-factory 4/4, persist/convergence/isolation 41/0.

## 5. Yields recorded

- `apps/model-contract/` — full yield to the live lane after the 23:30
  provider-report.ts overwrite revealed the concurrent writer (three-writer
  lesson). My boundary.ts rewrite raced their provider.ts/live-loop.ts call
  contracts; all superseded by their 23:37–23:49 rewrites.
- `apps/rung-12/` — NOT yielded: the lane had stopped at 23:48 with an
  honest `NOT PROVEN` leg; the missing red-first gate was the only open
  slice and is now closed.

## 6. Completed after the first fold: rung-09 rebuild (the wave's orphan)

At 00:0x the dispatch note's "active writer" for rung-09 had vanished: `apps/
rung-09/` and `ts/layout/solver.ts` were DELETED, leaving the wave's own red-
first gate `ts/test-rung-09.ts` orphaned (`ERR_MODULE_NOT_FOUND`). Nothing in
the tree referenced the missing modules except the gate itself. This session
rebuilt the rung-09 build lane to satisfy the wave's own frozen gate:

- **`ts/layout/solver.ts`** — the cold solver: `solveLayout(state, width)` ->
  solved integer geometry or a named refusal. Closed constraint set
  `eq`/`prop`/`min`/`max`; fills clamp to bounds ("a fill clamped by max
  resolves to the bound" — my first pass refused instead of clamping; fixed
  red-first), prop shares split the projection by share (i64, `floor`),
  `eq` resolves transitively, fixed widths are projection-independent, the
  box law stacks rows by height with the default 48. Eight refusals named:
  `rung09_constraint_kind`, `rung09_physics`, `rung09_solved_geometry`,
  `rung09_layout_unsolvable`, `rung09_underdetermined`,
  `rung09_orphan_constraint`, `rung09_constraint_on_constraint` (a cycle in
  the eq graph), plus `unregistered_source` by registry law.
- **`apps/rung-09/document.ts`** — WIDTHS (390/768/1440) + eight frozen
  fixture documents (form, kind, unsolvable, physics, orphan, chain,
  geometry, zero-share), one gesture each, boxes 2–5 journaling constraint
  fields only (T30).
- **`apps/rung-09/emit.ts`** — `emitSolvedReactFiles`: per-box JSX carrying
  the solved width and its document path, never a constraint field; throws
  `RefusalError` on a refused projection.
- **`apps/rung-09/`** — REFUSALS.md (the eight-refusal table), main.tsx
  (three projections from one document), index.html, build.sh, leg.sh,
  dist built; host gate PASS.
- **Gate**: the wave's `ts/test-rung-09.ts` 9/9 green (was ERR_MODULE_NOT_
  FOUND); its two TS errors (union access at boxW) and the wave's own lint
  reds were resolved — mine + theirs converging to `pnpm check` GREEN
  (tsc exit 0, oxlint exit 0 across the whole tree at 00:1x — the first
  clean TS-leg measurement since the 23:49 fold's 43 errors).

## 7. NOT PROVEN (unchanged)

rung-12 OpenFL-on-HTML5 run and visual verdict (user), Haxe→Lua (NOT BUILT),
model-contract live-model quality (tape only), margin/payment.
