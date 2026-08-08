# Venue 13 + 14 gate completion — the wave's lanes closed red-first (2026-08-08 01:1x)

**Session:** artisan spot session (user: "take a spot, continue working until
150k worth of work"; unit tests + programmatic gates; visual verification is
the user's act). Method: the register's rescue precedent (audit-rung-12-gate-
completion, audit-rung-09 rebuild): a lane the wave shipped incomplete or
abandoned is completed against its own frozen files, gates closed via factory.

## 1. Venue 13 (Apple) — the wave's lane completed

The wave's rung-13 files (document/surface/runtime/emit/host/main/build/leg/
REFUSALS/index, 00:43-00:53) were internally inconsistent: surface.ts and
runtime.ts imported an API (`INTENT_NS`, `ACTION_NS`, `ARG_NS`, `EDIT_NS`,
`TARGETS`, `buildIntentDocument`) the document.ts on disk did not provide —
the lane could not load (ERR_MODULE_NOT_FOUND class). A writer (the wave or a
parallel session) churned surface.ts five times during completion; the final
coherent state:

- `document.ts` — rebuilt to the wave's REFUSALS.md contract: namespaces,
  the closed registered target set (`TARGETS = ['apple_intents']`), the
  venue fixture (root, two shapes, two action declarations, two intent
  declarations with arg + edit part nodes), and four refusal fixtures.
- `surface.ts` — three gate fixes completing the wave's design:
  1. `declarations()`/`declaredActions()` now check the namespace prefix
     (`path.startsWith(`${INTENT_NS}/`)`) BEFORE slicing — the old
     `path.includes('/')` skipped every intent path (surface emitted
     nothing) and the prefix-less slice misread `rung13/action/fill` as an
     intent declaration (phantom slugs 'fill'/'slide').
  2. `partTarget` strips the arg slot (`arg/<slot>/<target>`) — the shape
     the wave's own emit parses.
- `test.ts` — the red-first gate, 13/13: every spec §4 round-trip clause
  (grammar-valid ONE gesture; deterministic projection with args named by
  document path and values drawn from the fold; act journals ONE
  `w:"golem"` gesture, fold == declared result; undo across the DAG
  survives reload; six refusals by name, byte-neutral; T23 reload + corrupt
  line + empty-boot).
- `REFUSALS.md` — NOT BUILT section added (the leg's needle).
- dist built; `leg.sh` PROVED; tasks 13.1-13.7 closed via factory.

## 2. Venue 14 (CAD/BIM) — the wave's 3-file lane completed

The wave's document.ts (geometry gate, matrices extended to points/edges,
fixtures), import.ts (STEP/DWG readers) and runtime.ts (viewport projection,
movePoint, undo) were complete and coherent — missing test/REFUSALS/host/
build/leg/dist. Completion:

- `test.ts` 12/12 — import determinism (identical bytes -> identical
  writes, twice), ONE `w:"import"` gesture, grammar-clean fold, DWG speaking
  the same vocabulary (same fold), `venue14_unmappable_construct` at the
  parse seam, `venue14_geometry_kind` + `rung09_constraint_kind` at the gate
  (journalRaw probes), viewport as a deterministic projection of the fold,
  `venue14_viewport_mutation` (ghost move, out-of-root write), undo, T23
  reload + corrupt line.
- REFUSALS.md (five refusals + NOT PROVEN + NOT BUILT), host.ts, main.tsx,
  emit.ts, build.sh, leg.sh (PROVED), dist built, tasks 14.1-14.7 closed.
- Fixed two lint reds in the wave's runtime.ts (mutating `sort` ->
  `toSorted`; useless `?? {}` falls) — house law, zero behavior change.

## 3. Venue 16 (Hardware) — the orphaned freeze.ts rebuilt

The wave's rung-16 lane (freeze/test-freeze/build/leg/REFUSALS, 00:48-00:50)
lost its freeze.ts (a parallel session's yield-removal raced the wave's
write — its admission is on the record); test-freeze.ts imported the missing
module (rung-09's exact module-not-found class). Rebuilt freeze.ts against
the lane's frozen test (the rung-12 precedent: the wave's gate is the
contract): ONE suite measuring format version (canonical v0.1.0 at every
release boundary), replay determinism (`replay(shuffle(events)) ==
replay(events)` over seeded field-disjoint sweeps), and the named corpus
replaying byte-identical; `venue16_not_frozen` build refusal; deterministic
device emission with `venue16_emission_drift`; `venue16_schema_edit`.
12/12, leg PROVED, NOT BUILT section, tasks 16.1-16.4 closed.

## 4. Sweep-8 strict-bypass class closures (settled files)

Sweep-7 FINDING 3 closed one `catch (err: any)` site; this session closed
the rest of the class on settled seams:

- `catch (err: any)` -> `catch (err: unknown)` with a narrowed message path:
  ts/index.ts x3 (validateOpAgainstState, validateState, HistoryEngine.commit),
  ts/canvas/binding.ts x2 (validateOpAgainstState, HistoryEngine.commit),
  ts/golem/index.ts, ts/golem/run-measurement.ts.
- `response.json() as any` -> a typed response shape (ts/golem/index.ts).
- `(window as any)` debug surfaces x2 in ts/canvas/app.ts -> the typed
  `Record<string, unknown>` form (shell.ts's seven sites were converted by a
  parallel session in the same window, same pattern — sweep-8/9 convergence).

Verified: 54/54 on the touched seams (persist, convergence, relay,
registry, launch-checkpoint suites), tsc 0 tree-wide, oxlint 0 on all
touched files.

## 5. Collision record (honest)

- YIELDED venue 13 (00:44-46): my first red-first attempt (document/runtime/
  test) was overwritten by the wave — zero bytes of mine remain in that
  first design.
- YIELDED venue 16 (00:47-51): my freeze suite (gen-fixtures + fixtures +
  freeze + test + REFUSALS) was overwritten by the wave's lane. The wave's
  corpus kept four of my five fixture names (blank/collision/cross-verb/
  launch-doc) — my gen-fixtures.ts + fixtures/ survive in their lane.
- The parallel sessions' own yield records (venue-13-collision-yield.md,
  venue-14-collision-yield.md) and audits (audit-venue-wave-gate-
  completion.md, lane-11-robust-audit-8/9.md) cover the wave's other lanes.

## 6. NOT PROVEN (never claimed)

- All venue visual verdicts (the user's, law §9).
- Real-world STEP/DWG corpora and the relay-bound device surface.
- The cumulative ./verify.sh re-measure — PM-01's act on a settled tree
  (venues 13/14 legs delivered, not wired — verify.sh is lane 09's file).
- rung-04 first patient, DECIDE promotions, margin — unchanged user gates.
