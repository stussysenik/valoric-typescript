# Robust audit (artisan spot session) — sweep 12: the persist seam at media-factory, the origin panic at the relay, and the templates leg wired

Read-only + red-first closure sweep per CLAUDE.md §13, taken as a spot
session after the venues wave settled (rung-13/14 at 01:20-22, all 12 lanes
closed). Failure classes: the sweep-7 persist class (an unguarded store
write escaping a named seam), the BREACH-3 class (a raw throw/panic where a
named refusal belongs), dead code that drifted past an audit, and gates that
imply more than they tested. All gates are unit/programmatic; no browser, no
visual verification (the user's boundary).

## CHECKED CLEAN (this sweep)

- `ts/golem/index.ts` (audit-10's NOT-AUDITED): the tape/provide seam throws
  only at the source; every call site (launch.ts x2, shell.ts, app.ts,
  rung-08 x2, run-measurement) catches and names the refusal
  (`golem_no_tape` / `rung08_prose_only` / an error view). No unnamed escape.
- `ts/canvas/binding.ts`: the load law holds — `refusalFromThrown` never
  promotes a drifting message to the rule; `validateOpAgainstState` parses
  only a structured refusal or rethrows.
- `ts/canvas/app.ts`: both catch seams named (golem error surface + the
  corrupt-log load refusal, `refusalFromThrown` at loadFromContent).
- `ts/publish.ts`: manifest JSON guarded as `publish_invalid_manifest`;
  fingerprint/truncation named; `unpackPublishArtifact` never raw-parses.
- `ts/relay.ts` + `ts/workspace/adopt.ts` + `shell.ts:2392`: adoption runs
  FIRST, `describeMerge` reads only bytes `replayLog` already parsed
  (sweep-6's ordering holds, grep-verified at the call site).
- `ts/projects.ts:32-54`: corrupt list reads as empty, constructive row
  validation — sweep-9's fix holds.
- `core/src/*.rs`: every `unwrap()` is guarded by a prior peek/contains/
  non-empty check (canonical.rs:367/372 peeked, grammar.rs:374
  starts_with-guarded, op.rs:199 non-empty-guarded).
- `apps/media-factory/`: STAGE_STEPS is ONE table in stages.ts, imported by
  roundtrip.ts (sweep-6's F1 closed in the tree); no `as any` anywhere.

## FINDING 1 (P3) — CLOSED: the sweep-7 persist class at media-factory's final store write (audit-10 deferred the lane)

`apps/media-factory/roundtrip.ts:239` awaited `input.store.write(log)`
bare — the round trip's own store seam. A rejecting write (disk full,
quota, io) rejected `runMediaRoundTrip` as an UNHANDLED rejection: no name,
no boundary, and the demo page (`launch-demo/main.tsx` try/finally, no
catch) would freeze on "running…" with nothing on the page. Sweep-7 closed
the same class at rung-07 and the shell with `persist_failed`; the media
lane's tests all use `memoryPersistIo`, which never rejects — the gate
implied more than it tested.

**Fix:** the write is wrapped; a rejection records `persist_failed` at
`log` in the report's provenance (`refusals`), the in-memory log stays
authoritative in the report, and the round trip returns normally. The
journey's own persist (ts/launch.ts:255) already carries the same name, so
the report's terminal refusal is `persist_failed` (or null) — never an
unnamed escape. Red-first: a rejecting-store test — failed red before the
fix (unhandled rejection), green after; media-factory suites 6/6 + 6/6.

## FINDING 2 (P2) — CLOSED: a header-invalid loopback origin PANICS the relay instead of refusing

`server/src/lib.rs:203` unwraps the echoed `cors_origin` into a
`HeaderValue`. `origin_host`'s bracket path (`[::1]`) returns the host
between `[` and `]` without validating what follows the bracket, so
`http://[::1]\x01bad` and `http://localhost:8080\x01x` PASS
`is_loopback_origin` and reach the response assembly — where
`HeaderValue::parse` rejects the control byte and `.unwrap()` panics the
handler. A refusal is a name, a path, and zero bytes; a panic is none of
those (BREACH-3 class, on attacker-supplied bytes).

**Fix:** the loopback gate refuses any origin that is not ALSO a valid
header value — `HeaderValue::from_str(o).is_err()` joins the filter, so the
403 `origin … is not loopback` refusal answers a header-injection attempt
and the assembly unwrap is unreachable for invalid bytes. Red-first: two
malformed origins refused 403 with the name, never a panic — failed red
(panic) before, green after; relay suite 15/15, clippy -D warnings clean.

## FINDING 3 (P3) — CLOSED: the rung-10 dead derivation audit-10 left open

`apps/rung-10/runtime.ts:64-65` — `const doc = buildLandingDocument();
void doc;` — a dead derivation in the round-trip seam (audit-10 found it,
left it to the lane; the lane had moved on). **Fix:** removed with the
builder import; only the `LandingDocument` type import remains. Red-first
grep-pin test in the rung's own gate (house style, test-sync-adopt
precedent): fails if `void doc` or the builder name reappears. 11/11 green.

## FINDING 4 (P3) — CLOSED: the launch interactive runtime mislabels an io rejection as an eval failure

`apps/launch/runtime.ts` click(): `await saveDocument` sat INSIDE the eval
try — a rejecting store was caught by the same catch that names eval
failures, so the refusal came back as `launch_click_eval` (a lying name; a
disk-full write was reported as an expression error). The sweep-7 law names
io failures `persist_failed` — the gesture IS journaled in the in-memory log
(which stays authoritative), and the store keeps its last settled snapshot.

**Fix:** the persist is split out of the eval try into its own named
boundary — `persist_failed` at `log`, after the gesture and commit have
already journaled. Red-first: a wired-button click on a rejecting store —
failed red (returned `launch_click_eval` / `launch_no_click_expr` on the
unwired probe), green after; launch suite 9/9, checkpoint 4/4, oxlint 0,
tsc 0.

## Wired (PM-01 act, cross-checked)

`verify.sh` carries the venue 13/14 legs once each (the wave's PM-01 wired
them; sweep-11's FINDING 2 deduped the double) and the templates leg once
(this session's addition, house-style after venue 16). `bash -n` clean.
Cumulative gate on the settled tree: `./verify.sh` exit 0, 94+ PASS legs
including `Venue 13 leg (Apple intents)`, `Venue 14 leg (CAD viewport)`,
`Templates leg (depth gate)` — each exactly once. The register's
"settled-tree re-measure" item is closed for this tree state.

## NOT AUDITED / NOT PROVEN (unchanged)

- `apps/rung-13/14` internals beyond seam reads — the wave's live lanes
  during this session; their 13/13 and 12/12 gates stand.
- Live-model quality, user value, the visual verdict, payment, margin —
  user gates, unchanged.
- The desktop E2E resume (lane 16) and the rung-04 patient (Tue Aug 11) —
  user gates, unchanged.

## Files touched by this sweep

`apps/rung-10/{runtime,test}.ts`, `apps/media-factory/{roundtrip,
test-media-factory}.ts`, `apps/launch/runtime.ts`, `ts/test-launch.ts`,
`server/src/lib.rs`, `server/tests/relay.rs`, `verify.sh` (templates leg +
cross-check), this report, the register fold.
Ownership notes: apps/** is lane 05's path, server/** is the relay lane's,
verify.sh is PM-01's — routed-FINDING precedent (audit-8/10 closed the same
paths the same way; the lanes record or revert).
