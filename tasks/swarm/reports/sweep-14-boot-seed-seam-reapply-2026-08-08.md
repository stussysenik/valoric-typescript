# Sweep-14 — the boot-seed persist seam re-applied, red-first (2026-08-08)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates only, visual verdicts yours".

## The claim

The boot-seed FINDING recorded in `boot-seed-seam-and-frame-gate-2026-08-08.md`
was lost to the wave's 03:43-03:44 restore-to-HEAD; its re-application recipe
survived. This session re-applied it **red-first on the settled venues lanes**
(rung-13/15 cold since 03:44; the wave's live writers were the text lane, the
workspace shell, and verify.sh — all untouched here). Both venues now seed
through the persist seam: a rejecting store at first boot is named
`persist_failed`, never an unhandled rejection.

## Red first, then green

- New test on each venue ("a rejecting store at first boot is named
  persist_failed — the seed stays in memory, the next act retries"): **RED**
  against HEAD's boot (both panicked on the bare `await saveDocument` inside
  boot's blank-store branch, rung-13:91 / rung-15:101 — the unhandled
  rejection class), **GREEN** after the fix.
- Fix, both venues, the seam verbatim: boot no longer writes directly. It
  constructs the runtime and, only when the seed happened, `await
  runtime.persist()` — the same seam an act's write takes. A rejecting store
  sets `persistRefusalValue` to `{ rule: 'persist_failed', path: ROOT }`
  (readable via `persistRefusal()`, which rung-13 gained as the rung-15
  spelling); the in-memory seeded log stays authoritative; the store keeps its
  blank snapshot; the next act retries and clears. Bytes and timing unchanged
  for a healthy store — the seed still writes exactly once during boot.
- Suites: rung-13 13/13 -> 14/14, rung-15 16/16 -> 17/17 (the report's exact
  predicted counts); both leg.sh still PROVE; full venues battery 81/81
  (12+14+12+17+12+14 incl. rung-16 freeze + persist seam).
- REFUSALS.md rows on both venues widened: "every write incl. the boot seed
  (sweep-13 FINDING 1) goes through the seam".
- oxlint exit 0 on both lanes; tsc --noEmit clean tree-wide.

## Also verified this session (cold battery, read-only)

Sweep-13's clean bill holds on a later tree state: model-contract 47/47,
launch/persist/publish/projects 37/37, rungs 01-09 41/41, venues 12-16 68/68,
templates 11/11, media-factory 6/6, relay 15/15, merge-gate 3/3, clippy clean,
leg-coverage 10/10 wired / 0 unwired, inventory 6/6, openspec validate 38/38.
The hot-reload falsifier stack (wave's) verified green: frame 8/8, measure
4/4, hot-reload-gate 5/5, test-fit 6/6, workspace 35/35; `ts/measure-hot-reload.ts`
prints the gate's byte-shape (`MVP Hot Reload: 129 events / 44 ops ...`).
The relay corrupt-log test that was red at 03:34 was the wave's in-flight
churn, reverted by its own 03:43 commit — zero bytes mine, correctly.

## Lanes observed, not raced

core grammar/text, server, adapters, workspace shell, layout
frame/responsive, verify.sh (03:49 re-wire of the hot-reload gate legs), rung
dist rebuilds — all the wave's. Per T38 §1.3 the cumulative `./verify.sh` was
NOT run (live writers + verify.sh itself re-wired minutes before fold);
PM-01 re-runs it on a settled tree.

## NOT PROVEN (unchanged)

user verdicts; rung-04 patient; desktop E2E; the text change's own gates
(in-flight); real-browser hot-reload measure; live-model quality; margin.
Nothing committed — the commit is the user's act.

## Ownership note

apps/rung-13 + apps/rung-15 are lane 05's path (the audit-11 precedent closed
venue-15 the same way) — the lane records or reverts; the fix is the
registered re-application recipe, now in the tree.

## Postscript — parked "Text spec validate claim FALSE" resolved

The 03:5x parked item claims two ADDED requirement lines in
`openspec/changes/text/specs/text/spec.md` lack SHALL/MUST. Re-checked
mechanically this session: `npx openspec validate text` = PASS ("Change
'text' is valid"); both requirement BODIES carry SHALL (`rich text is
refused in v1` -> "Text SHALL be one plain string... SHALL be refused by
name"; `editing text is one remove + one add...` -> "Editing text SHALL be
one remove+add pair... undo SHALL walk the DAG back"). Only the requirement
TITLE lines omit the verb, which is not a validity condition. The parked
item is stale — mark CLOSED.
