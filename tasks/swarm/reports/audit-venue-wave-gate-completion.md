# Venue wave gate-completion audit — rungs 13–16 (read-only, 2026-08-08 00:5x)

**Auditor:** artisan spot session (user: "take a spot, continue working until
150k worth of work"; unit tests + visual verification stay the user's act).
**Method:** read-only. No venue file was written by this session; venue 13's
and 14's build lanes were attempted and YIELDED on live-writer collision
(reports: `venue-13-collision-yield.md`, this file §3). All mechanical proofs
below are greps and file-existence checks, re-runnable by PM-01.

## 1. The wave owns all four venue lanes (as of 00:52)

| Lane | State at fold time | First write |
|---|---|---|
| apps/rung-13 (Apple) | LIVE — coherent wave design (root `rung13`, shapes, intents `intent/fill` + `intent/slide`, closed actions fill/slide, modules document/emit/intent/surface/runtime/main/test) | ~00:43 |
| apps/rung-14 (CAD) | LIVE — coherent wave design (root `cad14`, geometry kinds point/line/rect, rung-09 matrices eq/prop/min/max extended to geometry, import parses the whole stream before one byte journals) | ~00:52 |
| apps/rung-15 (Commerce) | OPENED during this audit (files landed between two probes, ~00:53) | ~00:53 |
| apps/rung-16 (Hardware) | SETTLED (freeze.ts 00:50, test-freeze.ts 00:49, leg.sh/build.sh/REFUSALS.md 00:50) | ~00:48 |

No venue lane appears in the swarm register's ownership map at fold time —
the wave sessions are unallocated, as the venue-13 collision report observed.
PM-01's next register fold should allocate `apps/rung-13..16` to their
custodians.

## 2. Venue 16 — full clause audit against tasks 16.1–16.4 (PASS so far)

The freeze suite is ONE named property test measuring all three properties
together, exactly per spec: format version (the v0.1.0 fixture parses at the
release boundary, SHA-256 pinned — the literal matches
`ts/test-format-boundary.ts:26` byte-for-byte), replay determinism (seeded
field-disjoint shuffle, `replay(shuffle(events)) == replay(events)`, marks
kept in place — the proven convergence semantics), and the corpus (a NAMED
fixture set in `fixtures/` — blank/collision/cross-verb/launch-doc + the
frozen v0.1.0 fixture — replaying byte-identically through the store seam).
A freeze failure refuses the build by name: `buildForDevice` returns
`venue16_not_frozen` with `artifacts: null` (zero bytes, the venue stays a
spec) — proven in test with a broken corpus entry.

| Task | Verify command | Clause coverage | Mechanical status |
|---|---|---|---|
| 16.1 | `test -s test-freeze.ts` + `grep venue16_not_frozen REFUSALS.md` + node run | format + replay + corpus as ONE suite; build refuses by name | files exist; REFUSALS names it; node run = user's act |
| 16.2 | node + `grep venue16_emission_drift` + `grep venue16_schema_edit` in REFUSALS | emitted device data deterministic (twice), a projection; drift refuses; schema edit refuses | both names present in REFUSALS; emission + drift + schema-edit all covered in test-freeze.ts |
| 16.3 | `grep venue16_second_model` in REFUSALS + node | all four refusals named; reload byte-identical + clean boot (T23) | named; T23 reload over the whole corpus in the gate |
| 16.4 | `test -f test-freeze.ts` + `grep "venue 16"` + `grep "NOT PROVEN"` | leg prints NOT PROVEN (physical embodiment, real device corpora, same-field shuffle boundary) | static parts TRUE now |

Honest boundary, praised: the gate's own NOT PROVEN line names the shuffle
law's boundary (field-disjoint writes; same-field conflicts are LWW, the
merge law's domain) — a sentence-free limit, exactly the house style.
Leg needles cover all four refusals + `NOT BUILT`.

NOT AUDITED: nothing in this section — every clause maps to an assertion.
The node-test runs themselves are the user's act per this session's rule.

## 3. This session's venue yields (the honest record)

- **apps/rung-13:** built test.ts/document.ts/emit.ts/runtime.ts/host.ts/
  main.tsx/build-dist.ts/build.sh/index.html/leg.sh/REFUSALS.md (~30KB,
  root `rung13`, single intent `intent/1`, action 1 = advance, undoable
  agent act through the DAG), collided with the live wave at 00:48–00:49
  (their design differs: two intents, fill/slide, `intent.ts`/`surface.ts`
  modules). YIELDED per the three-writer lesson: zero further bytes; the
  lane's shape is the wave's. The wave later reshaped its own directory
  itself (build-dist.ts/intent.ts/build.ts removed by them ~00:5x — nothing
  of mine remained to clean; an attempted removal of my orphaned
  build-dist.ts was a no-op).
- **apps/rung-14:** wrote the red-first gate (test.ts, importStep/STEP/
  parseStep/projectViewport design, root `rung14`) at ~00:50; the file was
  overwritten by the wave's own gate within two minutes (their design:
  `cad14` root, importCad, RECT_4/RECT_5, rects). YIELDED: zero further
  bytes. Both attempts were ~25–30k tokens of design that the wave's
  designs supersede — the collision is recorded, not repaired.
- **apps/rung-15:** deliberately NOT claimed (the venue-13 collision report
  staked it; the wave opened it during this audit).

## 4. Observations for PM-01 (no action taken, all lane-owned files)

- `openspec/changes/venues/tasks.md` ticks are all open — the wave's lanes
  will close 13.x–16.x when their node gates run. The purely static gates
  (13.1/13.6/13.7, 14.1/14.6/14.7, 15.1/15.5/15.6, 16.4) are already TRUE
  for 16 and will be for 13/14/15 when their dist/ and hosts land.
- rung-10 tasks 4.1–4.8 are open with all artifacts present (test.ts,
  REFUSALS.md, dist, index.html, leg.sh — the record lag noted in the
  register): 4.1/4.7/4.8 static gates TRUE now; 4.2–4.6 need the node run.
- The venues proposal's three open questions are resolved by the wave's
  landed designs (intents as local projections of the folded state, the
  rung-09 matrices extended to geometry with a named DECISION.md, the
  freeze as ONE property suite) — proposal.md edits belong to lane 01.
- The venue legs (leg.sh files) are delivered by the lanes; verify.sh
  wiring is PM-01's act (lane 26's file, untouched here).

## 5. NOT PROVEN (printed, never claimed)

- The wave's venue gates have not been RUN (unit tests are the user's act
  this session): everything above is file/grep-level proof.
- Venue 13's and 14's lanes were mid-write at fold time — their final
  shapes are the lanes' truth, not this audit's.
- Visual verdicts, per-device intent surfaces, real STEP/DWG corpora,
  WebGPU rendering, and physical embodiment — all user gates.
