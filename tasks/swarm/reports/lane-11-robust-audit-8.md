# Robust audit (lane 11 spot session) — sweep 8: the pack seam's unnamed parse, and the rungs 09-12 + model-contract surfaces

Read-only sweep per CLAUDE.md §13 over what sweeps 5-7 deferred or did not
cover: the rung-10 pack seam (`apps/rung-10/pack.ts` — live-rewritten 23:34,
never swept), `apps/rung-11/` (review + eval boundaries), `apps/rung-12/`
(post lane-05 rule fix), `apps/rung-09/` + `ts/layout/solver.ts` (the cold
solver), `apps/model-contract/` (post-settlement, 39/39), `ts/publish.ts`
(the canonical pack twin), `core/src/theme.rs`, and the host-embedding
class (`</script>` breakout, swept once for rung-12 only). Failure classes:
unnamed throws escaping named seams (BREACH-3), rule-name drift
(FINDING-2), unguarded parses, gates that imply more than they tested, and
register claims that the code does not honor.

## FINDING 1 (P1) — `unpackPinned` leaks a raw SyntaxError past a named seam; the register claims a rule the code does not deliver

`apps/rung-10/pack.ts:127` parses the manifest region unguarded:

```ts
const manifest = JSON.parse(decoder.decode(artifact.subarray(manifestStart, logStart))) as PinnedManifest;
```

A manifest region with plausible length headers but non-JSON bytes escapes
`unpackPinned` as a raw `SyntaxError` instead of the named
`publish_invalid_manifest` that `apps/rung-10/REFUSALS.md:21` promises for
"A malformed manifest (bad format, missing fields)". This is the exact
BREACH-3 class fixed at `ts/publish.ts:148-154` (the canonical twin, which
wraps the same parse and names the rule), at `adopt()` (lane 08,
`corrupt_log_line`), and at the shell sync ordering (sweep 6). The pack
seam is the only unpacker in the tree without the guard.

Mechanical probe (crafted bytes: `VPK1` + `manifestLength=9` + `logLength=1`
+ 9 garbage bytes + 1 byte — passes the truncation gate, then hits the
parse):

```
apps/rung-10/pack.ts unpackPinned        -> SyntaxError | Unexpected token 'x', "xxxxxxxxx" is not valid JSON
ts/publish.ts unpackPublishArtifact      -> Error       | publish_invalid_manifest
```

Gate coverage is a sentence, not evidence: `apps/rung-10/test.ts:150`
asserts `/publish_invalid_manifest|publish_truncated/` against a
TRUNCATED fixture — `publish_truncated` fires before the parse, so the
alternation never exercises the malformed-parse construct. The twin's gate
pins the construct by name: `ts/test-publish.ts:127` is literally titled
"a malformed manifest — non-JSON bytes — refuses publish_invalid_manifest,
never a raw SyntaxError".

Consumers: `apps/rung-10/runtime.ts:72,80` (the reload seam) and
`apps/rung-10/build-dist.ts:18`. A corrupted artifact on disk refuses with
an unnamed `SyntaxError` — a reload crash, not a named refusal.

**Route:** lane 05 (owns `apps/**`). Fix contract: mirror the
`ts/publish.ts:148-154` guard; red-first test feeding the probe's exact
bytes (well-sized, non-JSON manifest) asserting `publish_invalid_manifest`;
drop the alternation at test.ts:150 and assert the name singly.

## FINDING 2 (P3) — rule-name drift in the model-contract quality seam (FINDING-2 class, currently masked)

`apps/model-contract/quality.ts:153`:

```ts
publishRefusal = { rule: err instanceof Error ? err.message : 'publish_refused', path: 'artifact' };
```

The raw `err.message` becomes the refusal rule. It passes today only
because `createPublishArtifact` throws `Error(name)` where the message IS
the stable name (`publish_preview_drift` etc., asserted at
test-quality.ts:82). Any internal error (a TypeError in the wasm/TS seam,
a non-Error throw) leaks its raw message as a fake rule — the exact drift
sweep-6 closed in rung-05/adopt/launch. The honest shape: map the known
seam names, otherwise `publish_refused`.

**Route:** lane 05, P3. Fix contract: known-name map + fallback; one
red-first test feeding a non-seam error asserting `publish_refused`.

## FINDING 3 (P3, observation) — provider io failure is unnamed at the loop seam

`apps/model-contract/live-loop.ts:183-186` catches `RefusalError` (the
output-shape class) and rethrows everything else. A provider that REJECTS
(network outage, upstream 500) rejects `runModelLoop` as an unhandled
promise rejection — the crash/recovery class the reasoning contract asks
about ("what happens after retry/crash/provider failure"). The spec names
no provider-io refusal (conformant, not a defect), and no test covers a
rejecting provider (`test-live-loop.ts` only feeds `'{}'` and valid
packets). This is a decision, not a fix: either name `provider_down` at
the seam (repair budget does not spend on it — it is not a document
failure) or document the caller-catches contract in REFUSALS.md.

**Route:** the model-contract lane's decision; P3. Not a defect by the
current spec text.

## CHECKED CLEAN (the sweep's clean list)

- `ts/publish.ts` (the canonical pack): guarded parse,
  `publish_invalid_manifest` on non-JSON, fingerprint pin,
  truncation/unexpected-bytes gates, preview-drift gate; pinned by
  `ts/test-publish.ts` by name.
- `apps/rung-12/runtime.ts`: boot refusal path names EXACTLY
  `corrupt_log_line` (the lane-05 FINDING-2 fix holds); `journalInput`
  gate-first (kind gate on the candidate, `rung12_schema_edit` closed
  path set); no fire-and-forget persists in the runtime; `main.tsx` holds
  one fold.
- `apps/rung-12/host.ts`: `embedLog` escapes `<` (`\u003c`) — the
  `</script>` breakout class stays closed; rung-09/10/11 hosts embed no
  log (in-memory document or `script src` only).
- `apps/rung-11/review.ts`: fully typed boundary — prose/mutating/unknown
  rule/unknown path/fix-invalid all refuse by name; reverse-order finding
  run is deterministic (spec §4.2); `acceptFix` journals one `w:"golem"`
  gesture with rule/severity indexes.
- `apps/rung-11/eval.ts`: frozen suite; `nearest()` tie-break is
  deterministic (strict `<` over sorted scales); `parseRuleSet`/register
  refuse non-mechanical rules.
- `ts/layout/solver.ts` + `apps/rung-09/emit.ts`: named refusals only
  (`rung09_*`), no raw throws; integer clamp math, deterministic emit;
  `emitSolvedReactFiles` throws only the typed `RefusalError`.
- `apps/model-contract/`: `parseProviderOutput` (boundary.ts:75) is the
  single parse seam and maps to `RefusalError`; provider.ts rethrows
  named refusals as-is (documented); live-loop stage-order/repair/repeat
  gates all named; tape provider deterministic.
- `core/src/theme.rs`: no `panic`/`unwrap`/`expect`/`unsafe`.

## NOT PROVEN / NOT AUDITED (honest remainder)

- `apps/model-contract/{packet,work-order,corpus,refusals,tape}.ts` and
  `apps/rung-11/{suite,document,runtime,main}.tsx` read at the seam level
  only, not line-by-line.
- `apps/rung-09/document.ts` fixture builders trusted via the 9/9 gate.
- Core (`core/**`, `server/**`) unchanged since sweeps 2-4; out of this
  sweep's scope.
- The cumulative `./verify.sh` was NOT run by this session (a live
  `pnpm check` was in flight at audit time; the gate re-measure is
  PM-01's act on a settled tree).

## Files touched by this sweep

`tasks/swarm/reports/lane-11-robust-audit-8.md` (this report) and the
agent-11 budget checkpoint only. Zero product-code bytes written; no tests
written or run beyond the mechanical probe above (temporary file, outside
the tree).
