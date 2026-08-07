# Tasks: ledger

One commit per task. One `tasks/session.log` line per commit. A task is closed only when
its gate exits 0 — never when the code "looks right".

## 1. Repo skeleton
- [x] 1.1 `pnpm` workspace, strict `tsconfig.json`, `.oxlintrc.json` (correctness /
      suspicious / perf = error; style / pedantic = off), scripts `lint`, `typecheck`,
      `check`.
- [x] 1.2 `core/` Rust crate, `wasm-bindgen`, `cargo clippy -- -D warnings` clean.
- [x] 1.3 `verify.sh` running `pnpm check` + `cargo test` + `cargo clippy`, exiting
      non-zero on any failure. **Gate:** `./verify.sh` exits 0 on the empty skeleton.
      Closed 2026-08-02: `./verify.sh` → `exit=0`. `pnpm check` is *skipped*, not run —
      no source exists under `ts/` yet, and the gate prints that as a NOT PROVEN line
      rather than claiming a green it did not earn. It starts running at §10.
      `cargo build --target wasm32-unknown-unknown` was added to the gate now so the
      WASM leg §3.2 depends on is proved from the first commit, not discovered at §3.

## 2. Events and the log
- [x] 2.1 `Event { seq, t, w, kind, payload }`, integers only, floats unrepresentable.
      `core/src/event.rs`. Payload is `{ path, BTreeMap<String, i64> }` — no document
      schema (the proposal refuses one), sorted keys so §7 has one canonical spelling,
      and `i64` fields so a float has no way in. `Kind` is the closed set
      `Set | MarkOpen | MarkClose`; `Writer` carries its stable wire spelling.
- [x] 2.2 `Log::append` — the only write. `core/src/log.rs`. `seq` is assigned by the
      log, not passed in, so density is a property of the structure rather than the
      caller's discipline. The `Vec<Event>` is private and only ever handed out as `&[]`.
- [x] 2.3 **Gate:** `./verify.sh` → `exit=0`, 6 tests. Dense-monotonic: 1000 appends
      across all three writers with *descending* `t` read `seq 0..999`. Surface test
      lives in `core/tests/surface.rs`, outside the sources it greps, so its needles
      cannot match themselves — it asserts no `pub fn remove/clear/insert/truncate/pop/
      retain/sort/reverse/drain`, no `-> &mut`, no `f32`/`f64`, private event vector.
      Closed 2026-08-02. **NOT PROVEN:** durability, on-disk persistence, and concurrent
      appenders — the log is in-memory only and the gate now prints that.

## 3. Fold
- [x] 3.1 `fold(events) -> State`, pure, reading `seq`/`w`/`kind`/payload only.
      `core/src/fold.rs`. `State` is `path -> BTreeMap<String, i64>` — the generic shape
      the payload already implies, not a node/graph vocabulary, because the proposal
      refuses a document schema. Marks fold to nothing; they are §4's boundaries only.
      `State::canonical` renders sorted-map text for comparison — it is *not* the wire
      format, which is §7's job and is still unwritten.
- [x] 3.2 **Gate:** `./verify.sh` → `exit=0`, 11 tests. `core/tests/fold.rs` runs on both
      legs from one file (`cfg_attr` picks `#[test]` or `wasm_bindgen_test`), so the wasm
      leg cannot drift from the native one. Timestamp-scramble: the same 600-event
      scenario built with ascending, descending, and all-zero `t` folds to identical
      bytes. 100× replay determinism. Cross-leg identity is a pinned FNV-1a literal both
      legs assert, so native and wasm32 prove the *same* bytes rather than each proving
      its own stability. `verify.sh` now runs `wasm-pack test --node core`, and prints a
      NOT PROVEN line if `wasm-pack`/`node` are absent rather than skipping quietly.
      Closed 2026-08-02.
- [x] 3.3 Gate prints `structural sharing NOT PROVEN` — the fold rebuilds the whole
      `State` on every call. Also printed: fold performance is unmeasured above 600
      events until §9. CLOSED 2026-08-07 (T18): `State` node maps are `Rc`-backed and
      copy-on-write; `apply_op`/`fold_from`/`clone` share untouched nodes, proven by
      strong-count observation on both legs (core/tests/sharing.rs); the incremental
      fold is the law — `fold_from(fold(prefix), suffix)` is byte-identical to
      `fold(prefix + suffix)`, removals included; no fingerprint or fixture re-pin.

## 4. Coalescing
- [x] 4.1 `Mark` event; gesture open/close.
- [x] 4.2 `coalesce(events) -> Vec<Op>`: same writer, same path, gap < 12ms; `Mark`
      breaks the group.
- [x] 4.3 **Gate:** the drag scenario (32 events + 2 marks → 1 op with final geometry),
      the 200ms non-merge, the mark-free programmatic op.

## 5. Ops
- [x] 5.1 `Op`, `invert`, `applyOp`.
- [x] 5.2 **Gate:** property test, 10,000 generated pairs — apply-then-invert is
      identity, `invert(invert(op)) == op`.

## 6. Version DAG
- [x] 6.1 Immutable versions, one head, parent links. Commit an op = new child version.
- [x] 6.2 Undo = head to parent + inverted op. Redo = re-apply. Edit from non-leaf head
      = sibling.
- [x] 6.3 **Gate:** undo-restores, sibling-on-edit-after-undo, redo-impossible-after-fork,
      10,000-undo unbounded-history, and a grep test proving no history stack exists.

## 7. Canonical serialization
- [x] 7.1 RFC 8785-style canonical JSON: sorted keys, no insignificant whitespace,
      integers only.
- [x] 7.2 **Gate:** round-trip byte identity; float rejection; a torn-file read that
      skips the incomplete trailing record rather than failing the whole log.
- [x] 7.3 `DOCS/FORMAT.md` — one page, sufficient for a third party to parse the log.

## 8. Timing and analysis
- [x] 8.1 Read-only query API: per-op duration, gesture duration, events-per-op,
      inter-op interval, per-writer breakdown. Derived from `t`/`seq`, nothing stored.
- [x] 8.2 **Gate:** the 240ms gesture-duration scenario; an assertion that running every
      query appends no event and changes no state.

## 9. Capacity
- [x] 9.1 Synthetic 36,000-event generator.
- [x] 9.2 **Gate:** fold under 6s native and WASM; the gate prints the measured time.

## 10. TypeScript binding
- [x] 10.1 Typed TS surface over the WASM core. No `any`, no `as` outside the parse
      boundary. The binding holds no state the core does not own.
- [x] 10.2 **Gate:** `pnpm check` at zero; a TS-side test that drives a full
      gesture → op → undo → redo cycle through the binding.

## 11. Format freeze audit (swarm lane 23)
- [x] 11.1 `core/tests/format-boundary.rs` freezes the v0.1.0 fixture: parse, fold,
      and re-serialize must be stable at every release boundary that added to the
      format (§4.1 expressions, §4.4 wires/motion, §5 removal — all additive), a
      drifted fixture is caught, and a torn tail is skipped. Pinned FNV-1a literals,
      both legs.
      Verify: `cargo test -p valoric-core --test format-boundary`
- [x] 11.2 `ts/test-format-boundary.ts` mirrors the freeze through the wasm binding:
      `canonicalizeLog(fixture) == fixture`, fold renders the pinned state, drift
      caught.
      Verify: `node --experimental-strip-types --test ts/test-format-boundary.ts`
- [x] 11.3 `DOCS/FORMAT.md` gains a §7 "Release boundaries" section naming the fixture
      path and the gate that freezes it, so the one-pager tells a third party how the
      freeze is enforced.
      Verify: `grep -q "Release boundaries" DOCS/FORMAT.md`

## Parked (user sittings)
- `DECIDE` — promote T1, T2, T3, T4, T5 in `DOCS/DECISIONS.md` from `proposed` to
  `agreed`. Until then this spec is built on recommendations, not law.
- `DECIDE` — the three open questions in `proposal.md` (timestamp source, 12ms gap,
  snapshot cadence). Recommendations are recorded with confidence; none blocks §1–§3.
