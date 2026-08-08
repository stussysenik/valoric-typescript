# Sweep-13 — the write-path refusal law, the face's `any`, and the settled-tree re-measure

Date: 2026-08-08 03:5x (artisan spot session; unit tests + programmatic gates only,
no browser/visual — visual verdicts are the user's act).

Claim: two FINDING-1-class write-path surfaces closed red-first on the committed
tree, the whole settled battery re-measured green, and the openspec backlog pinned
to its two known items. The collision lesson re-learned with a price: a concurrent
writer's `git add -A` + reset swept one of my fixes away mid-session; it was
re-applied and re-proven.

## FINDING 1 (P2, closed red-first) — the project list's WRITE path threw raw Storage errors into the UI

- `ts/projects.ts` guarded its READ path (sweep-9: `parseList` reads `[]`, never
  throws) but every WRITE was a bare `storage.setItem` / `removeItem`:
  `create/rename/remove/remember` threw a raw `quota exceeded` (private mode, quota,
  a Tauri invoke error) straight into the shell's unguarded click handlers
  (shell.ts:1924 rename, :2044 create, :2098 remove) — the sweep-9 FINDING-1 class
  on the write side, the mirror of the read-side fix in the same file.
- RED proven first: a rejecting-store gate threw `Error: quota exceeded` out of
  `create` (test-projects.ts, red 0.25ms), then GREEN after the fix.
- FIX (smallest, no contract break): the store now holds the settled in-memory
  list (`projects ??= parseList(...)`), each act settles it, then writes through;
  a throwing write refuses by name — `projects_write_failed` (exported constant,
  `writeRefusal(): string | null` getter mirrors the rung-07 `persistRefusal()`
  seam) — the disk keeps its last settled snapshot, and the next settled act
  retries the whole list (each act writes the full list, so retry-and-clear holds
  without new state). `remove`'s doc-key `removeItem` and the last-open `setItem`
  are guarded the same way.
- Gate: 6/6 in `ts/test-projects.ts` (the new test pins act-settles-in-memory,
  refusal name, retry-and-clear on the next settled write, disk catch-up);
  consumers 19/19 (`test-mvp`, `test-graph`, `test-motion` — no read-through
  dependence existed: every suite uses one store per backing).
- Landed: swept into the night loop's commit `1036c54` (03:32) while I re-verified;
  re-measured green on the committed tree afterward.

## FINDING 2 (P2, closed red-first, TWICE) — `renderTracks(state, maxDuration, tracks: readonly any[])` in the face

- `ts/canvas/app.ts:301` typed the timeline tracks as `any` while
  `ts/canvas/render.ts` already exports a fully typed `AnimTrack` (`path`, `field`,
  `duration`) and `getAnimTracks` returns `readonly AnimTrack[]` — pure drift, a
  CLAUDE.md §4 defect (`any` is a defect) and the exact hiding place a wrong shape
  would need.
- RED proven first (negative-grep gate in `ts/workspace/test-sync-adopt.ts`, the
  sweep-8 shell-gate precedent — pins `: any`, `any[]`, `Array<any>` in app.ts),
  then GREEN: `type AnimTrack` added to the existing render import, parameter
  typed `readonly AnimTrack[]`. oxlint 0, tsc 0.
- COLLISION (three-writer lesson, my own): minutes after the fix went green, a
  concurrent writer's git operations (an `add -A` that staged it, then a reset)
  reverted the file to HEAD — my fix disappeared and my `git stash`/`pop` probe of
  the disappearance disturbed the writer's stash slot. RECORDED, not hidden: the
  fix was re-applied byte-for-byte and re-proven (workspace suite 61/61 ×3
  consecutive runs includes the gate). Lesson for the register: a spot session
  editing files while a night writer runs `add -A` + resets is a two-writer race;
  re-prove after every writer commit, and never touch git's stash slot.

## Verified clean (audited this session, zero bytes changed)

- `server/src/lib.rs` — sweep-12 FINDING 2's gate holds: `cors` is the echoed
  request origin, refused by name (403) when not loopback OR when
  `HeaderValue::from_str` fails, so `o.parse().unwrap()` at the response assembly
  is unreachable for attacker bytes; `handler`'s `to_str().unwrap_or("")` guarded.
- `apps/model-contract/live-loop.ts:381` — the persist seam is the closed
  sweep-12 shape: `persist_failed` named at `path: 'log'`, in-memory log
  authoritative, next-action branch present.
- `ts/launch.ts:256` — the same seam, closed; `apps/launch-demo/runtime.ts` — no
  persist seam (pure in-memory), checkpoint refuses by name; `ts/persist.ts` —
  load law intact (`corrupt_log_line` + byte offset, `refusalFromThrown` stable
  rule), `replayLog`'s `as` sits at the parse boundary (§4 legal), all persist
  call sites wrap through `settlePersist`/named refusals.
- `ts/workspace/shell.ts` — `settlePersist` (persist_failed named), `mountDocument`
  (RefusalError named, rethrow only for non-boundary errors), `syncWithRelay`
  (adoption law) — all closed.
- `ts/layout/responsive.ts` (committed 03:32) — named refusals
  (`layout_constraint_malformed` / `layout_constraint_unsatisfiable`), integer
  fields validated, no `as`/`any`.
- Class greps across the committed cold tree (ts/ apps/ templates/ core/ server/):
  zero `catch (err: any)`, zero `as any`, zero `: any` outside the two fixed
  sites, zero `Number.parseInt` index parsing (sweep-9 gate holds), zero bare
  `void persist()` outside the closed seams.
- `core/src/grammar.rs` unwraps: all four guarded by construction (sweep-8 gate
  holds after the text-grammar additions).

## Re-measures on the settled tree (batteries)

- Core TS battery: 142/142 (19 suites). Apps battery: 183/183 (18 suites).
  Workspace: 61/61 ×3 (writer's hot-reload additions included).
  Projects/responsive/templates: 23/23. Templates leg: PROVED (exit 0).
- `tsc --noEmit`: exit 0. One transient red during the session (hot-reload gate
  torn-bundle `logengine_new` undefined) re-ran green — the documented
  concurrent core/pkg rebuild race, not a defect; the same class appears once
  more as a workspace-suite 1-fail during the writer's mid-edit, green on re-run.
- `tests/test-leg-coverage`: 5/5; the venue 13/14/15/16 legs and the templates
  leg each wired exactly once in `verify.sh` even after the writer's edits
  (dedupe from sweep-11 FINDING 2 holds).
- Mechanical serve at fold time: `:5175` (workspace face) → 200 — matches the
  register's claim; `:4173` (main face) and `:4184` (launch demo) → 000 (dev
  servers down at this moment, not a defect; recorded as measured).
- Concurrent sessions' claims spot-verified: measure-hot-reload (4/4),
  hot-reload-gate (5/5), golem-route — 13/13 together; frame 8/8 (in the 77
  battery); responsive 6/6 (in the 23 battery). All hold at fold time.
- `openspec validate --all`: 36/38, no drift from the registered baseline —
  the two reds have precise, known causes: `rung-04` (patient not named; the
  change is deliberately spec-free — user gate) and `text` (see the routed note
  below).
- `check-spec-contract` full sweep: 14 PASS / 23 FAIL — venues (12/32),
  templates (5/11), model-contract (9/7), text (8/6), rung-07..12, media-factory,
  design-system, deploy PASS; the 23 FAILs are the documented legacy
  pre-delta backlog (relay's 16 tasks carry 1 Verify line by design — closed
  2026-08-07 before the migration; PM-03 decision, zero new failures).

## Routed note for the text lane (no bytes touched — their lane, live at fold time)

- The 03:5x session's fold claims "openspec validate text PASS". Independent
  re-measure at 03:5x on the current uncommitted file
  (`openspec/changes/text/specs/text/spec.md`, mtime 03:47:46): **FAIL** — two
  ADDED requirement lines lack SHALL/MUST: "rich text is refused in v1" and
  "editing text is one remove + one add, and undo restores it". The fix is
  mechanical wording (e.g. "rich text SHALL be refused in v1"; "editing text
  SHALL be one remove + one add, and undo SHALL restore it"). Left to the text
  lane; the claim is UNPROVEN until the re-run is green.

## NOT PROVEN / NOT RUN

- `./verify.sh` cumulative: NOT RUN this session — the night writer was building
  (rustc live) and editing `verify.sh` through most of it; running the gate would
  race their in-flight state (the documented churn class). The writer's own
  03:30 cumulative run (exit 0, 159 PASS/PROVED) stands; the next settled-tree
  re-measure re-closes.
- `cargo test` / `clippy`: NOT RUN (writer's core builds live).
- Desktop E2E, user verdicts on the served faces, rung-04 patient, text decision,
  live-model quality, margin: unchanged, user-gated.
