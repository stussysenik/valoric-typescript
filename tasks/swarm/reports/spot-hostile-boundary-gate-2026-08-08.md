# Sweep-13: the hostile-byte boundary gate (spot session, 2026-08-08)

Auditor: spot session ("take a spot, continue until 150k worth of work"). Headless
only — unit tests and programmatic gates; no browser, no GUI, no screenshots. The
tree was live all session (workspace GUI session PID 33019 writing
`ts/workspace/*`, `ts/design/*`, `ts/layout/responsive.ts` 03:30-03:43; the text
lane in `core/src/{grammar,log,fold}.rs` settled 02:26-02:59; the analysis lane in
`core/src/{op,analysis}.rs` writing 03:20-03:43). This session touched only cold
paths and yielded everywhere else.

## The deliverable: `core/tests/hostile.rs` — the boundary gate (14/14)

The audits hand-verified "no panic path on hostile input" (sweep-8/12, the 4
guarded unwraps); this file turns each sentence into a running gate at the exact
seam the face, the venues, and launch read through. Assertions are shape pins,
not prose:

- **No panic** on a hostile matrix: 27 log inputs × 7 log seam fns
  (`fold_events`, `canonicalize_log`, `coalesce_events`, `analyze_events`,
  `merge_events`, `relay_sync`, `parse_log_strict`), 22 state inputs ×
  `validate_state`/`eval_at`, 15 op inputs × `invert_op`/`hash_op`/
  `apply_op_to_state`/`validate_op_against_state`. Native leg wraps every call
  in `catch_unwind`; wasm leg relies on the test binary failing the run.
- **Determinism**: every hostile input refuses with the identical answer on a
  second call (the replay law, at the boundary).
- **Named-refusal pins**: `canonicalize_log` Err is structured JSON
  `{"rule":"corrupt_log_line","path":...}` that round-trips through
  `canonical::parse` (control bytes escaped, never raw); `parse_log_strict`
  Err carries the byte offset ("line at byte N: …"); `relay_sync` Err carries
  `relay_malformed:` / `merge_refused:`; parseable grammar refusals name their
  rule.
- **Byte-neutrality**: after the hostile matrix, the next valid fold equals the
  virgin fold; refused appends/commits journal zero bytes (virgin-engine
  equality); the engines' hostile path lines journal but the fold stays
  canonical (see FINDING 2).
- **Depth cap (FINDING 4, closed red-first):** `canonical::parse` was
  unbounded-recursive — a hostile document could overflow the stack (a SIGSEGV
  is not unwindable and refuses by no name). `canonical.rs` now carries
  `MAX_PARSE_DEPTH = 128` (127-level `nested_object` — no legitimate document
  nests past a few levels): documents up to 127 levels parse, 128+ refuse by
  name (`JSON nesting exceeds depth 128`). Red-first: the gate asserted
  refusal before the cap existed (deep nesting parsed Ok → RED), then GREEN
  with the cap; recursion stops at the cap, so even 65k-deep input is probe
  safe. This closes the only unsealed hostile class.
- **Valid controls**: the frozen v0.1.0 fixture folds through the seam
  identically to the native path; `eval_at` = 5; self-merge and self-sync are
  idempotent; a torn tail (final unterminated line) is skipped per FORMAT.md §1.

## FINDING 1 (P1) — CLOSED at the seam: `analyze_events` panicked on unordered logs

Red-first, proven by the new gate: `analyze_events` on a 2-event log with
out-of-order seqs panicked `index out of bounds: the len is 2 but the index is
2` at `analysis.rs:35`. Root cause: `op.rs:331-332` sets `Op.from/to` from the
events' SEQ VALUES, while the Analysis queries index `events[op.from]` — the two
coincide only for canonical dense logs. A hostile (or merged-without-sort) log
escapes the slice. **Fix (landed, cold path):** `wasm.rs` `analyze_events` now
refuses an unordered log by name — structured `analysis_unordered_log`, zero
bytes, before any Analysis call. Root-cause fix routed to the op lane: set
`from/to` from POSITIONS in the event slice (`position`/`position+len-1`,
in-bounds by construction; positions == seqs on canonical logs, so nothing
observable changes). NOTE: this session's position-semantics patch to op.rs was
overwritten at 03:43:41 by the analysis lane's live writer (three-writer
lesson) — the lane owns op.rs; the seam is protected regardless. Until the
lane's fix lands, the raw native `Analysis::per_op_stats` API still panics on
unordered events (NOT PROVEN for direct native callers; every shipped consumer
goes through the seam).

## FINDING 2 (observed, not a defect) — path-hostile lines journal at the boundary

`LogEngine.append` accepts control-char and `box/..` paths (they journal; the
canonical serializer escapes the control bytes so the bytes stay canonical).
The grammar's path law is prefix-based (`validate_path_format` checks
wire:/motion:/expr:/content: forms only; other names are legal document paths),
so these lines fold and validate today. Naming-law question → PM-03 DECIDE;
nothing is corrupted by it. Recorded as a pin in the gate (the seam contract is
no-panic; refusal is the grammar's job at commit).

## FINDING 3 (this session's own test bug) — torn-tail byte math

`&FIXTURE[..len-1]` removed the trailing newline, leaving a complete final line
(6 events) — not a torn tail. Truncating the closing `}\n` (len-2) yields the
genuine unterminated-tail case (5 events, skipped per FORMAT.md §1).

## Battery (settled paths only)

- `cargo test --workspace`: **186/186 PASS** (all 22 suites incl. server relay
  bind law + the new hostile suite 14/14).
- `cargo clippy --workspace --all-targets`: exit 0; 0 warnings on my files
  (hostile.rs mechanically cleaned).
- TS suites NOT re-measured: the workspace GUI lane owns `ts/workspace/*`,
  `ts/design/*`, the responsive seam (03:30-03:43 writes observed during this
  session); the cumulative gate stays the register's act on a settled tree.

## Files touched (mine)

- `core/tests/hostile.rs` — NEW, the boundary gate (14 tests).
- `core/src/wasm.rs` — the `analysis_unordered_log` seam guard (cold file,
  00:49; sweep-8's zone — lane 02 / PM-01 records or reverts).
- `core/src/canonical.rs` — the `MAX_PARSE_DEPTH` cap (cold file, 20:21;
  unowned — ownership note filed in the register).
- `tasks/swarm/reports/spot-hostile-boundary-gate-2026-08-08.md` — this report.

## Yields (three-writer lesson)

`core/src/op.rs` + `core/src/analysis.rs` (analysis lane, live 03:20-03:43 —
my op.rs patch was overwritten and is NOT in this session's bytes),
`core/src/{grammar,log,fold}.rs` + `text_grammar.rs`/`text_merge.rs` (the text
lane), `ts/workspace/*`, `ts/design/*`, `ts/layout/responsive.ts` +
`ts/canvas/render.ts` (workspace GUI lane, live during the session),
`verify.sh` (PM-01's), `templates/registry.ts`, `tasks/state.json` (register
folding live). Not committed — the commit is the user's act / the night loop's,
on a settled tree.

## NOT PROVEN

- The wasm leg of hostile.rs (no wasm32 target installed; the dual-leg attrs
  follow the house pattern — the CI/lane runs it).
- ~~JSON nesting beyond the cap~~ CLOSED 03:5x: `MAX_PARSE_DEPTH` refuses by
  name; the class is sealed (canonical.rs, red-first).
- Invalid UTF-8 at the seam (the boundary takes `&str`; malformed encodings
  never reach it).
- The raw native `Analysis` API on unordered events (op lane's root fix).
- User verdicts, rung-04 patient, desktop E2E, DECIDE promotions (incl. the
  path-naming law), live-model quality, margin — unchanged.
