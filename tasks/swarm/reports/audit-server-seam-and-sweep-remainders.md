# Audit: the server seam and the sweep-8/9 remainders (P3 hardening + clean lines)

Read-only sweep (CLAUDE.md §13) by an artisan spot session over the settled
surfaces the 00:57 audit-8 rewrite, the 01:00 audit-9, and the lane-11
sweep-10 (model-contract) did not cover: `server/src/{lib,store}.rs` (the
merge-gate code landed post-sweeps-2-4, never line-swept since),
`src-tauri/**` (never swept in 5-9), `ts/adapters/haxe/emit.ts` (only the
host embed class was swept), and the model-contract remainder read
line-by-line. The venue wave's lanes (rungs 13-16) were live at audit
time and are NOT audited. Failure classes: unnamed throws past named seams
(BREACH-3), request-influenced unwraps, rule-name drift (FINDING-2).

## FINDING 1 (P3) — `server/src/lib.rs:203` unwraps a request-influenced origin into a header

```rust
if let Some(o) = self.cors_origin {
    res.headers_mut().insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, o.parse().unwrap());
}
```

`cors_origin` is a `String` cloned from the REQUEST's `Origin` header
(`handle()`, lib.rs:148) and reflected into the response. The unwrap is
safe TODAY by two independent guards (verified by code trace, not
asserted): (1) hyper refuses control bytes in header values, so any
reachable origin is header-legal; (2) non-loopback origins are refused
403 with `cors_origin: None` before `into_response`, and a loopback-passing
origin must host EXACTLY `localhost`/`127.0.0.1`/`::1` (origin_host strips
port/brackets), which bounds its shape. But the pattern is a panic one
refactor away (a dynamic content-type or a loosened host check), and the
FINDING-2 class has a name for this: the seam should not trust the caller's
shape. Recommended shape (lane 03's call): build from bytes with a
fallback — `HeaderValue::from_bytes(o.as_bytes()).unwrap_or_else(|_| header::HeaderValue::from_static(""))` — and mirror the `unwrap_or` on `content_type` (a `&'static str` today, same one-refactor-away class).

**Route:** lane 03 (server/**). Not a defect at the current byte level.

## FINDING 2 (P3) — `is_loopback_origin` is scheme-blind: `evil://localhost` passes

`origin_host("evil://localhost")` splits on `://` and returns `localhost` —
the scheme is never validated. The consequence: `Access-Control-Allow-Origin:
evil://localhost` is reflected for any origin whose host is loopback,
whatever its scheme. Exposure is theoretical under the bind law (the relay
binds 127.0.0.1; a remote page cannot reach it), and browsers only honor
well-formed origins for CORS — but a page running under a custom-scheme
origin (a protocol-handler webview) would be granted read access to the
relay. One-line hardening: require the scheme to be `http` or `https`
(plus `tauri`/`capacitor` if the desktop face ever speaks the relay from
its own origin). Not a defect today; a defense-in-depth line.

**Route:** lane 03 (server/**).

## CHECKED CLEAN (evidence, not sentences)

- `src-tauri/src/lib.rs` — the desktop seam (never swept 5-9): all three
  commands return `Result<_, String>`; `save_log`/`load_log` are a byte
  pipe (no canonicalization, no folding); the only `unwrap`/`expect`
  outside `#[cfg(test)]` is the Tauri app-launch `.expect()` (the process
  cannot meaningfully recover there); tests use fresh temp dirs with a
  pid-scoped counter (no shared-state flake).
- `src-tauri/desktop-drive.sh` + `desktop-e2e.sh` — drive helpers assert
  the seam file as ground truth ("a click only counts when the log proves
  it"); the e2e gate derives the seam path from tauri.conf.json's
  identifier (drift-proof by construction); `desktop_input_unreachable` is
  the named refusal. Both stay user-driven (the lane's session drives the
  app; the gate asserts evidence).
- `ts/adapters/haxe/emit.ts` — target-blind by construction (no log
  embedding, no `JSON.stringify`, no host string — the rung-12 host.ts
  embed class is the host's, already swept); emitted Main.hx/Scene.hx
  compile mechanically (rung-12 leg).
- `apps/model-contract/work-order.ts`, `refusals.ts`, `provider-report.ts`
  — line-by-line: refusals.ts is the one source of truth (constants, a
  pinned `MODEL_REFUSALS` table); `validateWorkOrder` is structural (no
  provider call possible on a refused order); the deadline gate is
  deterministic (fixture clock number, `Number.isFinite` guard);
  `provider-report.ts` parses through typed guards only
  (`isRecord`/`nonNegativeNumber`/`isProviderCase`) into a closed outcome
  set; `recommendNextAction` returns only terminal/resume strings.
  Independent convergence: the lane-11 sweep-10 reached the same clean
  verdicts on work-order/refusals.
- `server/src/store.rs` merge-gate — `ErrorKind::InvalidData` with the
  `merge_refused` name at the commit seam, mapped to a named 400 in
  lib.rs:114-118; the store refuses BEFORE `write_atomic` (byte-neutral
  proven by merge-gate.rs 3/3). The unwraps at store.rs:180-183 are
  test-only (barrier-join).
- `apps/rung-11/runtime.ts` + `document.ts` + `suite.ts` — typed boundary
  only (propose -> review -> offer -> accept -> reopen, each refusal
  named); no persist seam at all (in-memory round trip); the audit-8
  rewrite (00:57) independently verified the same lanes.

## The 01:00 measurement snapshot (not findings — mid-flight attribution)

- `npx tsc --noEmit` exit 0 at 00:59. The 4 errors observed at 00:57
  (`result.refusal` possibly null in ts/test-launch.ts:169-170 and
  ts/test-rung-02.ts:216-217, both files mtime 00:48 = the wave's edit)
  were fixed IN LANE at 00:58 with the `assert.ok(result.refusal !== null)`
  narrowing (both files mtime 00:58) — the audit-8 "OPEN" line is stale.
- `npx oxlint` (full tree): 11 errors, ALL in the wave's in-flight
  files (`apps/rung-14/{build-dist,runtime,test}.ts` unused imports/params,
  `apps/rung-16/{freeze,test-freeze}.ts` no-await-in-loop) — the
  live-writer churn class; no settled-file lint reds.
- Rung-10 closure (this session: the missing `apps/rung-10/index.html`
  host-page source + tasks 4.1-4.8, all eight Verify gates green) survived
  the wave's parallel pack.ts hardening: `unpackPinned` guards the manifest
  parse (`publish_invalid_manifest`), clause 6 asserts the well-sized
  non-JSON construct singly, suite 9/9, `bash apps/rung-10/leg.sh` PROVED
  at 01:08 (re-run).
- The wave's venue closures verified mechanically this session: all ten
  ticked tasks (15.1-15.6, 16.1-16.4) GREEN against their Verify gates;
  rung-15 suite 15/15, rung-16 freeze suite 12/12.

## NOT AUDITED / NOT PROVEN

- The venue wave (rungs 13-16) — live writers at audit time; rung-13's
  document.ts (resolveIntent design) and runtime.ts (INTENT_NS/EDIT_NS
  imports) were OUT OF SYNC at 01:10 (their own test.ts 10/13 red) —
  their lane to settle; rung-14's test.ts was deleted mid-refactor at
  01:09, dist absent.
- `ts/gl-rate.ts` (golem rate seam) and the workspace scan/play/gate
  modules — audit-9's remainder, next sweep.
- The cumulative `./verify.sh` re-measure — PM-01's act on a settled tree
  (the tree was NOT settled at fold time).
- Desktop E2E resume, user verdicts, rung-04 patient — user gates.

## Files touched

This report only — zero product-code bytes, no gates run beyond the
read-only measurements above (tsc, oxlint, the rung-10 leg re-run, and the
venue gate verifications).
