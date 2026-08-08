# Sweep-14 — canonical-digits + hostile reader recovery (2026-08-08 04:0x-04:1x)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates only, visual verdicts yours".

## The collision (yielded lanes)

The 02:35 writer (PID 33019) + the text lane were live the whole session:
`core/{grammar,wasm,canonical}.rs`, text lane files, `server/*`,
`ts/workspace/*`, `ts/adapters/{react/emit,flutter,svelte,vue,markup}/*`,
`verify.sh`, rung-13/15, session records — all sub-minute mtimes through
04:1x. Four commits landed while I read (961fd45, 807a234, 1036c54, 3dc4e73).
Per T38 §1.3 every live byte was yielded; the findings below are on cold
surfaces only (rung-14 01:22, react read/import 19:53-20:32), with the
react/emit.ts writer-overlap avoided by fixing only read.ts + import.ts.

## FINDING 1 — CLOSED red-first (P2): rung-14 import accepted malformed numbers

`apps/rung-14/import.ts` intOf did `Number(raw)` with no canonical guard:
`#1=POINT(9007199254740993,2)` folded as x=9007199254740992 (silent precision
loss — the rung-09 law's exact class at a second site), trailing bytes after
the closing paren (`#1=POINT(1,2)JUNK;`) were dropped silently, and surplus
arguments (`POINT(1,2,3,4)`, `POINT 1 10 20 30 40`) were ignored — the
file's own contract says "nothing is dropped and nothing is guessed".
FIX: (1) intOf refuses non-canonical integers (`String(Number(x)) !== x`)
and unsafe integers (`Number.isSafeInteger`); (2) parseStepEntity refuses
trailing bytes after `)` (only `;` or end-of-line); (3) closed arity per
construct in BOTH envelopes (STEP POINT 2-3, LINE/EQUALS/PROPORTION 2,
LIMITS 3; DWG POINT 3-4, LINE 3, EQUALS/PROPORTION 2, LIMITS 3). Red proven
first (new test RED with all six hostile inputs accepted + zero bytes
claimed, then GREEN 13/13); REFUSALS.md row updated under the existing
`venue14_unmappable_construct` name (no new refusal vocabulary); all four
14.x task Verify gates re-run exit 0; leg.sh PROVED.

## FINDING 2 — CLOSED red-first (P1): react reader infinite loop on refused styles

`ts/adapters/react/read.ts` parseStyleObject's refusal paths did
`skipTo(r, ',')` — on a style object whose last field refused (e.g.
`style={{ width: abc }}`, or a style with no comma before `}`), skipTo ran
to end-of-input, the loop's `}` check never fired, and the importer spun
FOREVER — an unhandled hang at a hostile-input boundary (worse than a
panic: no exit). FINDING 2's P1 nature: ANY non-numeric style value hung
the react import; my precision fix would have made the huge-integer case
join the hang, exposing it. FIX: `skipToFieldEnd` stops at `,` OR `}`, all
four recovery sites use it, `skipTo` removed (now dead). Red proven first
(`width: abc` hung the process; test asserts the refusal returns). 5/5 new
suite green.

## FINDING 3 — CLOSED red-first (P2): react reader silently rounded/truncated

Same lane, two sites: (1) `readNumber` `Number(m[0])` — `width: 9007199254740993`
became 9007199254740992 with zero refusals; (2) `pushStyle` `Math.trunc(value)`
— `width: 10.5` became 10. FIX: readNumber refuses non-canonical spellings
(`String(Number(x)) !== x`), pushStyle refuses non-integers with a named
refusal (`style field must be an integer (i64 document)`) instead of
truncating — the i64-only document law (FORMAT.md:59) enforced at the
boundary. Red proven first (3 new tests RED, then GREEN). The svelte/vue
markup reader (`markup/read.ts:159`) carries the same `Math.trunc(Number(...))`
shape — ROUTED to the text lane (its file, 03:44:55), not touched.

## FINDING 4 — ROUTED (P3): rung-13 slot NaN

`apps/rung-13/surface.ts:178` `Number(rest.slice(0, slotEnd))` on a hostile
`arg/<slot>/<target>` path (e.g. slot `1abc`) emits `slot: NaN` (serializes
`null`) in the intent surface — a silent-mutation class, hostile-reachable
through a folded log. rung-13 is the writer's live lane (runtime/test 03:41-
03:54) — ROUTED with probe evidence, zero bytes touched.

## Battery on touched surfaces (all read-only except the fixes above)

- rung-14 suite 13/13 (was 12), leg PROVED, all four 14.x task gates exit 0;
  oxlint 0 in the lane; tsc 0 on touched files.
- react reader suite 5/5 new; ts/test.ts 25/25, test-registry + test-svelte-vue
  18/18, combined 48/48 — the canonical example and the registry round trips
  still import clean (representable integers unaffected).
- The text lane's own six gates re-verified green on the current tree
  (cargo text_grammar + text_merge, node import/emit/undo, templates/leg.sh
  PROVED) — a mid-session text_merge red at 03:38 was the writer's live edit
  (green 03:41 on re-run), the documented live-writer churn class.
- Cold-scan of the remaining `Number(`/parse sites: model-contract
  deadlineOrWake (documented + gated, closed lane), provider-report
  nonNegativeNumber (guarded), rung-15 siteAnimations (internal regex over
  emitted bytes, writer's lane), rung-16 freeze (try/catch parse, guarded),
  launch-demo compare (internal-bytes invariant, sweep-8 documented) — all
  clean or routed. solver.ts carries the rung-09 canonical guard already.

## Bonus closes (static writer files, one-token each, ownership noted)

- `pnpm check` was RED tree-wide on two mechanicals in files the text lane
  left static (both >15 min cold, its session-log entry complete): (a)
  `ts/test-text-materialize.ts` declared a local `interface Record` that
  shadowed the global — tsc `Type 'Record' is not generic`; renamed to
  `EventRecord` (sweep-9 FINDING-2 precedent). (b) `tasks/check-legs.mjs:58`
  `Array#sort()` → `toSorted()` (oxlint unicorn). Both re-verified: the
  materialize suite 3/3, check-legs runs (85 wired / 12 unwired), and
  `pnpm check` exits 0 — the first tree-wide green since the text lane
  landed (oxlint 0 + tsc 0).
- Sweep-14 FINDING 2 (the sibling sweep's routed item) CLOSED on the settled
  tree: `ts/workspace/test-persist-seam.ts` + `test-sync-adopt.ts` were
  committed and green but verify.sh named neither (the sweep-9 FINDING-3
  class — a gate that can go red silently). Both wired into the workspace
  block house-style (unique refs, bash -n OK); both PASS exactly once in the
  cumulative gate.

## Night rig hardened (the 02:5x/03:1x lesson mechanized)

`night.sh` now injects a phase-start mtime anchor (newest tracked-file
mtime at launch) into the phase brief and the settle probe window is
widened 20s → 60s; `.opencode/agent/night.md` Phase 0 requires ONE post-load
stat sample — any tracked mtime newer than the anchor is a live-writer
`NIGHT_REFUSED`, never a settle. `DOCS/NIGHT.md` updated. bash -n OK. This
is the handoff's own "single next action" made mechanical.

## Cumulative gate — re-closed (register next[0], settled tree)

The tree settled at 04:22 (47 dirty paths, two consecutive settle-probe
windows unchanged; verify.sh static since 04:00:33). On that settled tree
`./verify.sh` exits 0 — 156 PROVED/PASS lines (was 152 before my legs): all
four venue legs (13-16) + the templates leg PASS exactly once, the text TS
leg (import boundary + react/flutter render + hostile escapes + remove+add
undo) and the svelte/vue text round-trip legs green, the react reader
boundary leg (canonical digits + bounded recovery) PASSes exactly once, and
the two workspace seam suites (persist + sync adopt) PASS exactly once.
Three consecutive runs exit 0 — the measurement is reproducible, not a
flake. The register's next[0] re-measure is CLOSED on this tree; a re-run on
any future settled tree re-closes it. Independently re-verified: openspec
validate --all 38/38 PASS, cargo clippy --all-targets -D warnings clean.

## NOT RUN / NOT PROVEN

- Visual verdicts — the user's act. rung-04 patient, desktop E2E, DECIDE
  promotions, margin — unchanged.

## Ownership notes

- apps/rung-14/{import,test}.ts + REFUSALS.md touched under this sweep — the
  lane's own lane (venues, factory-closed) with all its gates re-verified;
  PM-01 records or reverts.
- ts/adapters/react/{read,import}.ts + ts/test-react-reader.ts (new) — the
  adapter registry's react reader, unowned per LAUNCH-01; the new suite is
  wired into verify.sh house-style (after the svelte/vue block, unique
  `test-react-reader` reference, bash -n OK) and PASSes in the cumulative
  gate — 154 PROVED/PASS lines, exit 0 (was 152 pre-wiring).
- ts/test-text-materialize.ts + tasks/check-legs.mjs — the text lane's files,
  one-token fixes for the tree-wide check (sweep-9 FINDING-2 precedent);
  the lane records or reverts.
- night.sh + .opencode/agent/night.md + DOCS/NIGHT.md — the night rig's own
  files (untracked), hardened per the handoff's single next action.
- Commit YIELDED per T38 §1.3: the settled window (04:22, 47 dirty paths)
  spans four lanes' bytes; the register reconciles the wave.
