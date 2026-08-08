# Spot audit — the army's edit wave, zero-bytes law (2026-08-08 15:2x)

Session: read-only audit of the edit wave lanes while the army owns them
(dispatch at 14:5x). Static gates for all four new changes (edit / read /
projections / rules) re-run: 42/42 openspec items valid; the lanes' static
Verify gates pass for every landed lane (edit 6/7 — edit-timeline pending;
projections 3/3 + registry pending; read 3/3; rules lanes in flight).
Collision: my edit-layers implementation attempt was overwritten twice by
the lane's live writer (15:15, 15:18) — YIELDED, zero bytes of mine remain.

## FINDING 1 (P1) — edit-layers journals before the grammar gate; a refused
write is NOT byte-neutral and the lane claims success

Probe (scratch/probe-edit-layers-wired.ts, army's own bytes at 15:17-15:18):

```
doc: box-0 (click), box-1 (value), wire:box-0.click->box-1.value active=1
deleteRow(state, seam, 'box-0'):
  -> lane checks pass (row exists, no children)
  -> appends mark_open/remove/mark_close + seam.settle (5 events -> 8 events)
  -> settleLastOperation -> hist.commit -> core validate_op REFUSES:
     RefusalError: wire:box-0.click->box-1.value: orphan_wire
  -> deleteRow returns null — the lane CLAIMED SUCCESS
  -> the log now carries the refused bytes (not byte-neutral)
  -> foldEvents(log) = box-0 GONE, wire still active = GRAMMAR-INVALID state;
     the store/log and the DAG disagree
```

The class: the lane's modules append raw events and settle through the seam;
the grammar gate lives only in `HistoryEngine.commit` (core/src/wasm.rs:176),
which runs AFTER the append. The house sealed this class everywhere else —
adopt.ts (refused adoption = zero store bytes), the boot-seed seams, sweep-6
FINDING 2, sweep-7 "every write incl. the boot seed" — and the edit-layers
lane reintroduces it at its write boundary. BOTH write shapes re-probed on
the 15:21 bytes: `deleteRow` of a wired box (5→8 events, wire orphaned in
the fold) and `reorderRow` of a wired box (5→11 events — the add's bytes
also persist — fold leaves box-0 gone, its fresh-name clone present, the
wire orphaned); both return null ("claimed success") with an uncaught
RefusalError thrown at the seam. `edit-inspector` (op-returning,
caller-gated) and `edit-motion` (staged gesture, pre-append gate) do NOT
carry the class.

Fix shape (routed-FINDING precedent — the lane's act, not mine):
- deleteRow / reorderRow build the prospective op (the fwd/inv the coalesce
  would produce), run validateOpAgainstState(state, op) BEFORE any append,
  and return the grammar's refusal name (e.g. `orphan_wire`) with zero
  bytes. Only a gate-clean op journals + settles.
- The lane's test gains a wired-box fixture (delete/reorder a wire endpoint)
  asserting: named refusal, log length unchanged, fold unchanged.

## FINDING 2 (P2) — reorderRow's `to` bounds-checks but does not position

`reorderRow(state, seam, from, to)` removes `rows[from]` and adds it under a
FRESH name (`box-N`, sorts last). The folded order therefore lands the moved
row LAST regardless of `to`; `to` only bounds-checks. The module comment says
"drag the row at from to index to" — a claim the fold does not honor for a
mid-list drop (from=0, to=1 on [A,B,C] folds [B, C, A], not [B, A, C]). The
current test only covers to=end (the case where both semantics agree).
Choose and document one: renumber the shifted rows (the lane's 15:15 draft
did exactly that) or document "lands at the append position".

## FINDING 3 (P3) — nextBoxPath leading-zero conflation

`/^box-(\d+)$/` + `Number(match[1])`: a representable `box-007` path
conflates with `box-7` in the max computation. Harmless today (fresh names
only increase from max+1), noted for the canonical-digits law (rung-09).

## Static gate sweep (the four new changes)

- `npx openspec validate --all`: 42/42 PASS (incl. edit/read/projections/rules).
- Edit: 6/7 lanes landed and pass their grep gates; edit-timeline files
  absent (lane pending); shell wiring gate (9.2) passes against edit-direct.
- Read: 3/3 gates pass (read-timing + read-golem landed, grep gates green).
- Projections: 3/3 lane gates pass; the registry wiring (5.2) pending.
- Rules: files partially landed; 4/6 gates failing on still-absent files
  (ts/layout/rules.ts, ts/motion/curves.ts, core/tests/expr.rs layout+format
  tokens) — lane in flight, not a defect.
- Defect-class sweep of the fresh bytes (edit-* / read-* / svelte / vue /
  tokens importers): zero cwd-relative fs reads, zero any-casts, zero bare
  catch-any; tokens importer JSON.parse guarded with named refusals
  (import_token_unreadable), hex/size laws refuse by name; anchors
  `/^box-(\d+)$/` + `/^#([0-9a-fA-F]{6})$/`-style spellings (no parseInt
  trailing-junk class).

## Collision record

- 15:08-15:18: my edit-layers lane attempt (red-first test + module, the
  append-position law) overwritten twice by the lane's live writer. Per T38
  §1.3: YIELDED — no revert-war, my design is recorded only in this report
  and the session log. The army's law (fresh-name renumbering via seam) is
  sound apart from FINDING 1.

## NOT RUN (the user's acts)

Cumulative ./verify.sh, pnpm check (20+ live writers), served-face review,
visual verdicts, the army's suites (their lanes, in flight).
