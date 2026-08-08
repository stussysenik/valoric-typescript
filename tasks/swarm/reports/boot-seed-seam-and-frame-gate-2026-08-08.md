# Robust audit (artisan spot session) — the boot-seed persist seam at venues 13/15, and the hot-reload frame gate

Read-only + red-first closure sweep per CLAUDE.md §13, taken as a spot
session on the settled tree (venues 13-16 factory-closed, templates closed,
model-contract settled; last cumulative gate green at 01:5x). Failure
classes re-run across the surfaces that landed since sweep-12 (rungs
13-16, templates/, apps/model-contract/, the launch seam): the sweep-7
persist class (an unguarded store write escaping a named seam), the
FINDING-4 class (a save failure reported under a lying name), `catch (err:
any)` / `(window as any)`, `parseInt` index parsing (the rung-09 class),
CWD-relative `readFileSync` (the rung-10 leg class), raw `JSON.parse` on
boundary bytes, and bare catches that swallow a refusal. All gates are
unit/programmatic; no browser, no visual verification, no test runs — the
user's boundary this session (the user runs the suites).

NOTE ON NUMBERING: the 03:4x session named its read-only close "sweep-13"
and its class battery "sweep-14"; this FINDING is a deeper class probe they
did not run (boot with a rejecting store) and is filed under its content,
not a sweep number.

## FINDING 1 (P2) — CLOSED: the sweep-7 persist class at the venue boot seed, two sites

`apps/rung-13/runtime.ts:91` and `apps/rung-15/runtime.ts:101` awaited
`saveDocument(io, doc)` bare in `boot()`'s blank-store seed branch — the
only unguarded store write left in either venue. A rejecting store on the
very first boot (blank store) rejected `boot()` as an UNHANDLED rejection:
no name, no boundary. The rung-15 seam's own doc comment claimed "Every
awaited act — price edit, boot seed — awaits it" while the seed line did
not — the comment contradicted the code. sweep-11's FINDING 1 fixed the
venue-15 `setPrice` act; the seed line survived that closure.

FIX (both venues, the seam verbatim): the seed branch no longer writes
directly. The boot constructs the runtime, and only when the seed happened
does it `await runtime.persist()` — the same seam an act's write takes, so
a rejecting store is named `persist_failed` (readable via
`persistRefusal()`, which rung-13 gained as the rung-15/14 spelling), the
in-memory seeded log stays authoritative, the store keeps its blank state,
and the next act retries and clears. Bytes and timing unchanged for a
healthy store: the seed still writes exactly once during boot (the
existing venue-15 flaky-store test's `writes === 1` assertion holds).

LOST TO THE COLLISION, then re-recorded: the wave's 03:43-03:44
restore-to-HEAD reverted `apps/rung-13/{runtime,test}.ts`,
`apps/rung-15/{runtime,test}.ts`, both `REFUSALS.md`, and `verify.sh` to
the committed bytes (mtimes 03:43:41/03:44:37; grep-confirmed: zero
`seeded` flags, zero boot-seed tests, zero widened rows). The FINDING
stands in HEAD (the unguarded `await saveDocument` at rung-13:91 /
rung-15:101 is committed); the fix shape above is the re-application
recipe for a settled tree. Yielded — no revert-war with the live writer
(three-writer lesson); the next sweep or lane re-applies.

RED-FIRST by construction (no suite ran this session — the user runs
them): before the fix, `boot(rejectingStore)` rejected; the new tests
`apps/rung-13/test.ts` ("a rejecting store at first boot is named
persist_failed") and `apps/rung-15/test.ts` (same clause, venue-15
spelling) would have failed against the old boot. After the fix they pin:
boot returns normally with a null load refusal, the seed rejection is
named and readable, the in-memory seeded log is authoritative, the store
keeps its blank state, and the next act retries and clears. Suite counts
grow 13/13 -> 14/14 (venue 13) and 16/16 -> 17/17 (venue 15).
`REFUSALS.md` rows on both venues widen the firing site: "every write incl.
the boot seed". No leg.sh change (neither pins a numeric count).

POST-HOC VERIFICATION (the 03:4x session ran the tree between 03:3x-04x):
their sweep-13b report measured rungs 13/14/15/16 at 124/124 with the OLD
test counts (13/12/16/12) — consistent with my behavior-preserving runtime
fixes and a run before my test additions landed; the two new tests remain
the user's act. Their run ALSO verified the frame gate independently:
`ts/test-frame.ts` 8/8 and the PROVED line at verify.sh:167. (Both the
venue fixes and the verify.sh leg were subsequently wiped by the 03:43-44
restore — see above and below.)

## CHECKED CLEAN (this sweep)

- `apps/rung-14/runtime.ts` — no boot seed write exists (blank store boots
  empty by design); the only write is inside the persist seam. 12/12 shape
  untouched.
- `apps/rung-16/freeze.ts` — `corpus()` reads fixtures URL-absolute
  (`fileURLToPath(import.meta.url)`), the store round-trip writes sit
  inside named try/catch failure rows, `JSON.parse(line) as {...}` sits at
  the format-freeze parser boundary (the v0.1.0 writers/kinds gate).
  `gen-fixtures.ts` reads `rung-12/dist/data.json` URL-absolute; the `as
  { log: string }` is the sanctioned JSON.parse boundary spelling.
- `apps/launch/runtime.ts:142-148` — sweep-12 FINDING 4's closure holds: a
  rejected store write is named `persist_failed`, never the eval name.
- `apps/model-contract/` — `live-loop.ts:381` store write wrapped, named
  `persist_failed`, report returns with the log authoritative (the
  sweep-12 FINDING-1 class already closed in this lane); `corpus.ts` +
  `provider-report.ts` + `boundary.ts` parse loudly by field at their
  boundaries; the provider_down seams name their refusals in the reason,
  never the rule.
- `templates/` — zero matches for any class: no store writes (pure depth
  gate), no parseInt, no as-any, no raw boundary parses.
- Across all six surfaces: no `catch (err: any)`, no `(window as any)`, no
  `parseInt(` index parsing, no CWD-relative `readFileSync` in tests, no
  empty catch that swallows a refusal (every bare `catch {` sets a named
  refusal or failure row).

## DELIVERED (the session's main slice) — the hot-reload frame gate, mechanical leg

`ts/layout/frame.ts` (new): the frame is a pure projection of the log —
`VIEWPORTS` = [320, 768, 1440] (the FIGMA-VS-VALORIC §4 falsifier widths);
`liveCounts(log)` = the status strip's fact read from the log bytes (the
face's own spellings: line count events, coalesced ops); `projectFrame(log,
width)` and `projectFrames(log)` = canonicalize -> fold -> render ->
responsive resolve, one fold for all three widths, refusals are
responsive.ts's own names. No second model: the module composes the
existing pure reads and re-implements none.

`ts/test-frame.ts` (new): seven HOT GATE criteria — pure projection
(byte-deterministic), settle = append (a committed drag re-folds and
re-renders in the same breath; the live readout prints its numbers: 9
events · 3 ops -> 12 events · 4 ops; at 320 the constraint dominates and
the drag clamps, at 768/1440 the drag lands — one log, three projections),
live counts are one fact (`log.len()` events · coalesced ops), no second
model (composition equality against the manual chain), an unsatisfiable
constraint refuses by name at 320 while 768/1440 hold, a malformed
constraint refuses with the same name at every width, and reopen replays
byte-identically (canonicalization idempotent). The gate prints its NOT
PROVEN lines: a real browser at 320/768/1440px with live event counts and
the visual verdict stay the user's serve and judge.

`verify.sh`: the frame-gate leg wired after the responsive leg
(`TypeScript test (hot-reload frame gate: one log, three widths)`) with a
PROVED line that names the mechanical claim and the NOT PROVEN remainder.
The wave's 03:38 snapshot run verified it green (PROVED line at
verify.sh:167). LOST TO THE COLLISION: the wave's 03:43 restore-to-HEAD
reverted verify.sh to the committed bytes (bare responsive line at :162),
wiping this leg AND the wave's own measurement/text legs AND the
responsive PROVED printf. The leg's exact shape for the next re-wire:

```bash
  if run 'TypeScript test (hot-reload frame gate: one log, three widths)' node --experimental-strip-types --test ts/test-frame.ts; then
    printf '  PROVED: hot reload, mechanical leg — the frame is a pure projection of the log: one fold, the three falsifier widths (320/768/1440), live event/op counts read from the same bytes, refusals named at the boundary; a committed drag re-folds and re-renders in the same breath, and the real-browser measure stays NOT PROVEN by design (VISION 11.1, FIGMA-VS-VALORIC 4)\n'
  else
    ts_ok=0
  fi
```

Ownership note: verify.sh is PM-01's file (sweep-11 FINDING 2 + sweep-12
precedent) — PM-01 records or reverts.

## NOT AUDITED / NOT PROVEN (unchanged)

- The in-browser measure — a real served page at 320/768/1440px with live
  event counts (FIGMA-VS-VALORIC §4's falsifier, browser half): the user
  serves and judges; the gate says so by name.
- Visual quality at any width, the rung-04 patient (Tue Aug 11), the
  desktop E2E resume (lane 16), live-model quality, payment and margin —
  user gates, unchanged.
- No suite ran this session (the user's boundary): every claim above is by
  construction and the user's next `./verify.sh` re-measures it.

## Files touched by this sweep

`ts/layout/frame.ts` (new), `ts/test-frame.ts` (new), `verify.sh` (frame
leg — written, verified in the wave's 03:38 snapshot, then wiped by the
wave's 03:43 restore-to-HEAD; shape recorded above), `apps/rung-13/
{runtime,test}.ts`, `apps/rung-15/{runtime,test}.ts`, `apps/rung-13/
REFUSALS.md`, `apps/rung-15/REFUSALS.md` (all five written, then wiped by
the same restore; re-application recipe above), this report, the register
fold (session.log / SESSION.md / SESSION.json — state.json folded by the
register, untouched here).
Ownership notes: apps/rung-13 + apps/rung-15 are lane 05's path (the
audit-11 precedent closed venue-15 the same way), verify.sh is PM-01's —
the lanes record or revert.
