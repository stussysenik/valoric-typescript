# Sweep-8 — load-seam refusal law (byte offset delivered, rule never drifts)

Date: 2026-08-08 01:0x
Session: artisan spot (unit tests + programmatic gates only; no browser/visual)

## FINDING 1 (P2 → FIXED red-first): the load seam promised "refuses by name
## with a byte offset" (DOCS/FORMAT.md §1, canonical.rs parse_log_strict) but
## dropped the byte offset, and its rule extraction was inverted logic.

The strict parse (`parse_log_strict`) refuses a corrupt COMPLETE line with
`"line at byte N: ..."` — the byte offset is the whole point of the seam (the
durable path's law). Through wasm-bindgen the throw is a plain string; the TS
load boundary (`ts/persist.ts loadDocument`) did:

    const rule = err instanceof Error ? err.message : 'corrupt_log_line';

Two defects in one line:

- The byte offset was DROPPED — every boot refusal carried `path: ''` while
  rung-12's own comment claimed "the byte detail rides in the refusal's path".
- The rule extraction was inverted: a real Error (e.g. a broken wasm binding,
  a future wasm-bindgen glue change) would promote its drifting message to
  the RULE — the FINDING-2 class (err.message-as-rule) that sweeps 5-7 closed
  on five other seams. The rule today is stable only by luck (the throw is a
  string, so the Error branch is dead).

### The fix (structured refusal, merge_events precedent)

- `core/src/wasm.rs canonicalize_log`: the parse error now throws a structured
  refusal `{"rule":"corrupt_log_line","path":"line at byte N: ..."}` — the
  same boundary `merge_events` already uses for grammar refusals.
- `ts/canvas/binding.ts`: new shared helper `refusalFromThrown(err, fallback)` —
  the load law in one place: a structured throw yields rule + byte detail, a
  RefusalError carries its own refusal, anything else falls back to the stable
  name. A raw throw is NEVER promoted to the rule.
- `ts/persist.ts loadDocument`: uses the helper; the refusal's path now carries
  the byte offset every boot can render.
- `ts/canvas/app.ts loadFromContent` (the face's hand-edit load, lane-25 P1
  seam): had the same inverted pattern (`rule = typeof err === 'string' && err
  !== '' ? err : 'corrupt_log_line'`) — a raw throw BECAME the rule, and my
  structured throw would have rendered as raw JSON there; now uses the helper.
- `ts/workspace/adopt.ts` audited CLEAN (rule stable, detail in path — no
  change needed). `apps/rung-07/runtime.ts adopt` audited CLEAN (rule stable).

### Gates (red-first, all strengthened)

- `ts/test-persist.ts` 10/10: existing corrupt-line test now pins rule
  `corrupt_log_line` AND path `/byte/` (was `rule.length > 0`); new test pins
  `refusalFromThrown` across all four throw shapes.
- `ts/test-launch.ts` 8/8, `ts/test-rung-02.ts` 8/8, `apps/rung-05/test.ts`
  9/9, `apps/rung-08/test.ts` 8/8, `apps/rung-12/test.ts` 15/15: boot gates
  changed from `deepEqual({rule, path: ''})` to rule + `/byte/` in path.
- `apps/rung-07/test-rung-07.ts` 15/15 and `apps/rung-13/test.ts` (rule-only
  pins) untouched — stay green on the new shape.

### Verification

- cargo core + clippy -D warnings: green (native parse_log_strict unchanged).
- wasm-pack rebuilds under the verify.sh lock: core/pkg + core/pkg-web.
- Consolidated runs: ts battery 113/113 (incl. convergence, adversarial,
  isolation, relay-clone, publish, format-boundary, launch-checkpoint),
  apps/workspace battery 199/201 — the 2 reds are the LIVE lanes' own
  mid-edit state at run time: apps/model-contract/test-corpus.ts (lane
  rewritten 01:02-01:05, refuses with a new vocabulary) and one more in the
  live lane. No red in any file this session touched. tsc 0, oxlint 0 on all
  touched files (the tree's 15 lint reds are all in live wave files:
  apps/rung-14/16, apps/model-contract, templates/test.ts).

## Observations (NOT fixed — status quo, own conventions)

- `relay_sync` parse errors remain name-prefixed prose
  (`relay_malformed: cache line at byte ...`) — the established relay
  convention (name in message, RelayError surfaces it verbatim); the server
  maps to named 400s. Out of the load-seam slice.
- `fold_events` / `coalesce_events` parse errors remain raw strings; their
  consumers fold only their own canonical events (program errors). Untouched.
- `merge_events` doc-comment promises "a malformed input is a named refusal"
  but parse errors are raw strings (grammar refusals ARE structured). The
  function is test-only (no production consumer; the server does its own
  validated merge, FINDING B). Noted, not fixed.
- `ts/index.ts` (node leg) `validateOpAgainstState`/`validateState` still
  parse `err.message || err`; the wave hardened the web leg (binding.ts) to
  `err: unknown` at 01:0x. Node-leg parity is the wave's file — not touched.

## Collisions / three-writer record

- apps/rung-13/14/15/16: LIVE venues wave mid-build (00:47-01:0x, files
  churning; rung-13's gate reds on a missing export in their own surface.ts;
  rung-14/16 lint reds; model-contract lane rewritten 01:02-01:05 with
  test-corpus red under its new vocabulary). NOT touched — the wave owns
  those files; their reds are theirs, the cumulative re-measure waits for a
  settled tree.
- ts/test-launch.ts, ts/test-rung-02.ts, apps/rung-05/test.ts,
  ts/canvas/binding.ts: the wave landed compatible additions alongside mine
  (null guards, persist_failed tests on launch/rung-05 seams, the binding.ts
  catch hardening). Both changes coexist; all gates green.

## Ownership notes

- core/src/wasm.rs (lane 02 owned): canonicalize_log structured refusal.
- ts/persist.ts, ts/canvas/binding.ts, ts/canvas/app.ts, ts/test-persist.ts,
  ts/test-launch.ts, ts/test-rung-02.ts (lane 04 owned): load seam + gates.
- apps/rung-05/test.ts, apps/rung-08/test.ts, apps/rung-12/test.ts (lane 05
  owned): boot-gate assertions strengthened to the byte-offset shape.
