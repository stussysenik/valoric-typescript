# Robust audit (lane 25) — sweep 5: the rung-07 convergence runtime and the frozen build-lane contracts

Read-only sweep per CLAUDE.md §13 across the surfaces that landed after
sweep 4: `apps/rung-07/` (lane 08, closed 11/11), and the frozen contracts
the build lanes will implement — rung-09 (constraint layout), rung-10 (pack),
rung-11 (generated review), rung-12 (game/Haxe), venues 13–16, and the deploy
change (closed 5/5). Failure classes: unhandled states, unnamed refusals,
offline-first breaks.

## FINDING 1 (P1) — rung-07 `adopt()` replays a lying relay's malformed bytes unguarded: an unnamed uncaught throw

`apps/rung-07/runtime.ts:144-160` — `adopt(merged)` calls
`replayLog(merged, engine)` directly. `replayLog` (`ts/persist.ts:113-122`)
does `JSON.parse(line)` per line with **no try/catch**. A relay that answers
200 with a body that is not valid JSON (a truncated line, a lying relay —
exactly the rung-07 spec §4 hazard "a sync adopting bytes the grammar
refuses") throws a raw `SyntaxError` out of `syncWith` → `sync()` → the
caller. `syncWith` catches only `RelayError` (runtime.ts:133-136).

The REFUSALS.md table claims a refused sync is `replay refused <rule>` — but
that name only fires when `rebuildDag` finds a grammar refusal *after* a
successful JSON parse. A parse failure is an unhandled state: uncaught
exception, no named refusal, surface crash instead of a byte-neutral named
refusal.

The boot path handles this class correctly (`loadDocument` wraps
`canonicalizeLog` in a `RefusalError`, runtime.ts:76-84, FORM §1); the adopt
path does not.

**Gate coverage gap:** `test-rung-07.ts:59-66` (the poisoned relay) returns a
grammar-invalid but **JSON-valid** log — `replayLog` parses it, `rebuildDag`
refuses by name, gate green. A JSON-malformed body (200 + garbage) is never
tested.

**Route:** lane 08. Wrap `replayLog(merged, engine)` in the same
`RefusalError` boundary as `loadDocument` (rule = `err.message` or
`corrupt_log_line`, zero local bytes), and add a red-first test: a call that
resolves 200 with a torn final line must refuse `corrupt_log_line` and keep
the local log byte-identical. This is the same class lane 25 sweep 2 found in
the workspace shell (`syncWithRelay` discarded refused bytes; routed to lane
01, BREACH 3 CLOSED) — the rung-07 runtime is the newest copy of that hole.

## FINDING 2 (P2) — rung-07 `journal()` inverse fabricates `0` for never-set fields: undo writes a set, not a remove

`apps/rung-07/runtime.ts:175-191`:

```ts
inv[path]![field] = prior[field] ?? 0;
```

The canonical inverse pattern is `ts/golem/index.ts:122`:
`currentFields[k] !== undefined ? currentFields[k] : null` — a never-set
field's inverse is `null`, which `journalGesture` (runtime.ts:26-33) journals
as a **remove**. rung-07's `?? 0` journals a **set-to-zero** instead.

Consequence: undoing a write to a field that never existed leaves
`{ field: 0 }` in the folded state instead of removing it — the fold after
undo differs from the fold before the write. The removal law ("undo restores
the true previous value") and the DAG law (fold == DAG at every step; undo
is a read of the log) both break the moment a caller journals a brand-new
field.

**Masked by fixture:** the seeded document always carries `value: 0` and
`x: 0, y: 0` (document.ts:38-39) and `wireValue`/`pointPosition` only write
those fields — `prior[field]` is always defined in the current gate, so the
gate is green while the defect is real.

**Sibling note WITHDRAWN (checked before routing):** `apps/rung-05/runtime.ts:274`
(`priorByPath.has(path) ? priorFields : {}`) initially looked like the same
divergence, but rung-05's `journalGesture` (runtime.ts:61-67) treats an
**empty field map as a whole-node remove** (removal law R1.2) — so `inv[path]
= {}` there is correct by convention, and its own gate proves it
(test.ts:126-127: "undo restores the pre-refresh list"). Not a finding.

**Route:** lane 08 (rung-07). Red-first: journal a write to a never-set
field, undo, assert the field is absent (fold before write == fold after
undo, byte-identical log prefix).

## CHECKED CLEAN — the frozen contracts

- **rung-09 constraint spec** — cold solver (never journals), i64-only, 8
  named refusals incl. `rung09_layout_unsolvable`/`rung09_underdetermined`,
  round-trip gate 8 clauses, derive-never-store, T23 boot law. The
  under-determined clause carries a recommendation (named defaults, 0.7) —
  honest, not a hole.
- **rung-10 pack spec** — version-as-data with caller-spelled version
  refused, pinned fingerprint with a second seed, preview fold-equality as
  the gate, runnable-from-own-bytes. The four "existing seam law" refusals
  verified against the code: `publish_invalid_header`, `publish_truncated`,
  `publish_invalid_manifest`, `publish_unexpected_bytes` all exist in
  `ts/publish.ts:69-87`. No drift.
- **rung-11 review spec** — typed rule+path findings, prose refused
  (`rung11_prose_review`), fix validated whole before append, decisions
  recoverable from the log alone, no new event kind, out-of-scope named
  (no server, no human-in-the-loop). Sound.
- **rung-12 game spec** — target-blind emitter (absence grep), Haxe import
  refused (T2), OpenFL-on-HTML5 with Lua named NOT BUILT, physics refused,
  no schema extension. `game_only_kind`/`rung12_haxe_import` names pinned
  by task gates. Sound.
- **venues 13–16** — each venue: falsifiable claim, first-rung shape, named
  refusals, byte-neutral law, precondition (venue-16 freeze suite refuses
  the build by name until the freeze passes). The hardware venue's freeze
  gate is a property suite, not a date — matches the law.
- **deploy** — 5/5 closed; the local-proof gate is a hard five-part
  precondition (verify.sh PASS, live-model leg, rung 08, user verdicts,
  two-device E2E), tiers are caches not vaults, `deploy02_not_proven`
  refuses early builds by name. Sound.

## Summary

Two findings, both in `apps/rung-07/` (P1 unnamed uncaught throw on the
adopt path; P2 fabricated inverse for never-set fields, masked by the
seeded fixture) — both FIXED by lane 08 (agent 08, 21:5x): adopt() now
refuses `corrupt_log_line` by name (13/13 red-first), journal() inverses
are null-for-absence (public write() verb proves undo leaves the field
absent). The rung-05 sibling note was withdrawn on inspection (empty-map =
whole-node-remove is rung-05's tested convention). All frozen contracts
(rung-09..12, venues, deploy) audited clean — their refusal names are real
and their seams reference existing law correctly.
