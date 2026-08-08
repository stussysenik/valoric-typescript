# Robust audit (artisan spot session) — sweep 11: the settled venue lanes and the wired cumulative gate

Sweep per CLAUDE.md §13 across the surfaces sweep-9 deferred ("sweep-9
after they settle"): the venue lanes (rungs 13-16) settled 01:20-01:22 and
were factory-closed by the wave; this sweep re-derived the known defect
classes on their final bytes and closed what it found red-first.

## FINDING 1 (P3, CLOSED) — venue-15's price edit never persisted; the T23 reload test compensated for the runtime

`apps/rung-15/runtime.ts` `setPrice` journaled the gesture and returned —
`saveDocument` ran ONLY at boot-seed (`doc === ''`). The venue's own test
masked the gap: the T23 reload test called `saveDocument(io, logAfterEdit)`
manually (test.ts:216), so the gate proved "a reload replays byte-
identically" only when the caller did the runtime's persist. Every other
surface (rung-02/05/07/08/13/14) persists after each awaited act through
the sweep-7 named seam (`persist_failed`); venue 15 was the one surface
that dropped a save silently — the exact FINDING-1 class sweep-7 closed
everywhere else, in a factory-closed lane whose own Verify gates never run
lint or a persist-path check.

**CLOSED 2026-08-08 (red-first, the rung-13/14 seam verbatim):**
`setPrice` is now async and awaits the private `persist()` seam —
`persist_failed` named on rejection (path `rung15`), the in-memory log
stays authoritative, the store keeps its last settled snapshot, the next
act retries and clears; `persistRefusal()` exposes the outcome. Red
proven first: the two new/honest tests failed against the unfixed runtime
(reload test without the manual save: RED; new flaky-io test: RED), then
green after the seam landed. Suite 16/16 (was 15/15): the reload test no
longer saves by hand (`io.read() === logAfterEdit` asserted — the runtime
persists the edit itself), and a new flaky-io test pins write-2-rejects ->
named refusal -> store keeps the settled snapshot -> write-3 retries and
clears. REFUSALS.md gains the `persist_failed` row (rung-13/14 wording);
leg.sh needle list grows it. All six 15.x task Verify gates still exit 0;
leg PROVED; oxlint 0; tsc 0.

## FINDING 2 (P2, CLOSED) — verify.sh wired the venue 13/14 legs TWICE (a double-writer duplicate)

`verify.sh` carried two full venue 13 + venue 14 blocks (lines ~294-316 and
~327-351 in the pre-fix file), both calling the same `leg.sh` scripts — the
double-writer duplicate class (svelte/vue precedent). The cumulative gate
ran both venue legs twice, doubling the run and printing each PASS twice;
the leg-coverage harness counts by leg.sh file, so it could not see it.

**CLOSED 2026-08-08:** deduped to ONE block per venue (the richer Apple-
intents/CAD-viewport wording kept); `bash -n` OK; leg-coverage 5/5 still
agrees; the full cumulative re-run executes each venue leg exactly once.

## FINDING 3 (P3, VERIFIED CLEAN) — FINDING 3 of sweep-9 (rung-14 lint) is already closed in the tree

The sweep-9 fold routed 5 oxlint errors in apps/rung-14 to the lane or the
next sweep; the wave's final bytes are lint-clean (`npx oxlint apps/rung-14`
exit 0 at audit time). No action needed.

## VERIFIED CLEAN (this sweep)

- **rung-13 (Apple intents):** the act/undo/redo seams all persist through
  the named seam (act.ts:157-178, `persist_failed` at ROOT); clause-4 test
  proves the act is undoable across the DAG AND the journaled undo survives
  a reload (the removal law); T23 reload byte-identity pinned; suite 13/13.
- **rung-14 (CAD):** import/movePoint/journalRaw/undo all await the seam;
  suite 12/12.
- **rung-16 (freeze):** pure property code — every parse and round trip
  records into the failures array, never a throw path; the corpus loop's
  sequential design is the justified no-await-in-loop (the gl-rate
  precedent); suite 12/12.
- **templates/ (depth gate + registry union):** suite 10/10, oxlint 0.
- **Cumulative gate on the settled tree (register next[0] + next[4]):**
  `./verify.sh` exit 0 — 159 PASS/PROVED lines (was 149); all four venue
  legs + the templates leg PASS exactly once; verify: PASS bounded by the
  NOT PROVEN list. This is the first cumulative green WITH the venue legs
  wired and measured after the 12-lane ladder.

## NOT AUDITED / NOT PROVEN (unchanged)

- Visual verdicts on every served face (user gates).
- rung-04 FIRST PATIENT (user, Tue Aug 11).
- Lane 16 desktop E2E resume + dialog buttons (user REVIEW).
- DECIDE promotions (T1-T8/T10), the text decision, live-model quality,
  margin.
- Spec-contract migration (22 legacy changes — lane 01's backlog, PM-03's
  decision), the templates dual-design reconciliation (PM-03), and the
  PM-01 wiring of templates/leg.sh + the second cumulative re-measure
  (PM-01's act; the register records this sweep's run as the re-measure).
