# Tasks: removal — the delete verb in the event format

## 1. The kind, the payload, the fold

- [x] 1.1 `core/src/event.rs` — `Kind::Remove` (wire `"remove"`); `Payload.fields`
      becomes `BTreeMap<String, Option<i64>>` (null = absence, mirroring the Op
      layer); a `check(kind, payload)` law: set ⇒ all `Some`, remove ⇒ all
      `None` or empty; marks unchanged. Surface needles (surface.rs) still pass
      — no `pub fn remove*`. Evidence: `core/src/event.rs:34-38`, `57-102`
      (`Kind::Remove`, `as_str()`, `absent()`, `Payload::check`).
- [x] 1.2 `core/src/canonical.rs` + `core/src/wasm.rs` — payload JSON accepts
      integers and nulls; `Event::from_json` and the wasm `append` boundary
      enforce the kind law before an event is constructed; `serialize_log`
      round-trips nulls. Evidence: `core/src/canonical.rs:209` (`from_json`
      calls `payload.check(kind)`), `:224-231` (null serialization),
      `:252-261` (null parsing); `core/src/wasm.rs:200` (append boundary
      checks the law).
- [x] 1.3 `core/src/fold.rs` — `Kind::Remove` arm: delete named fields; node
      left empty is removed; empty map removes the whole node; missing field
      is a no-op. Evidence: `core/src/fold.rs:99-119`.
- [x] 1.4 **Gate:** `core/tests/removal.rs` on both legs — fold (field, whole
      node, empty-node vanish, absent field no-op), parse law both directions,
      round-trip byte identity; the v0.1.0 fixture still parses (pinned SHA
      untouched). Evidence: 14 tests, `cargo test` and `wasm-pack test --node`
      both 14/14 green; fixture SHA pin untouched (`core/tests/merge.rs:20`).

## 2. Ops and the grammar gate

- [x] 2.1 `core/src/op.rs` — `coalesce` handles `Kind::Remove`: collect keys as
      modified (empty map ⇒ all current fields), apply phase deletes from the
      running state, name `remove:<path>` (gestures keep their name and wrap
      remove events). Evidence: `core/src/op.rs:232` (name), `:245-257`
      (modified), `:280-300` (apply phase).
- [x] 2.2 **Gate:** coalesce tests in `core/tests/removal.rs` — standalone
      remove → `remove:<path>` with null `fwd` and old-value `inv`; gesture
      with removes → one op; set+remove mixed group; whole-node remove;
      apply-then-invert identity extended with removal ops (`core/tests/op.rs`
      generator gains nulls); a grammar refusal on a structurally-breaking
      removal (`orphan_node`, `empty_router`) is named and byte-neutral.
      Evidence: removal.rs R3 tests; `core/tests/op.rs:97-102` (generator
      emits null fwd half the time); the orphan_node refusal is named and
      asserted on both legs (removal.rs R3.5).

## 3. The merge law with removals

- [x] 3.1 `core/tests/merge.rs` — `random_log` emits remove events (null
      payloads) alongside sets; merge laws re-asserted; set-vs-remove LWW
      conflict test; `MERGE_FINGERPRINT` re-pinned to the new generator's
      bytes and the re-pin recorded in NOTES.md. Evidence:
      `core/tests/merge.rs:85-112` (generator), `:231` (re-pinned literal
      16_958_348_345_293_197_380), NOTES.md decision 6.
- [x] 3.2 **Gate:** merge tests green on both legs; the new fingerprint is
      asserted by both. Evidence: merge 12/12 on `cargo test` and
      `wasm-pack test --node`, both asserting the same literal.

## 4. The seam: journal removals, journal undo

- [x] 4.1 `ts/index.ts` + `ts/canvas/binding.ts` — `Kind` gains `"remove"`;
      `Payload.fields` and `LogEngine.append` accept `number | null`.
      Evidence: `ts/index.ts:4,8,164-168`; `ts/canvas/binding.ts:98-102`.
- [x] 4.2 `ts/journal.ts` — one law, extracted: `journalOp(log, writer, op)`
      writes one gesture (mark-open, per-path `set`/`remove` events, mark-close)
      for any op, nulls included. `ts/workspace/shell.ts` uses it for accept.
      Evidence: `ts/journal.ts` (new), `shell.ts:1275` (accept via journalOp).
- [x] 4.3 `ts/workspace/shell.ts` — the `removal_unjournalable` refusal and
      `firstRemovedPath` are deleted; undo/redo append the op's patch through
      `journalOp` with `w: "human"` before persist+render. Evidence:
      `shell.ts:1143-1152` (undo/redo journal the returned op — undo() returns
      the inverted op, redo() the original, so the journaled fwd is the effect
      the DAG just applied).
- [x] 4.4 **Gate:** `ts/test-removal.ts` — an accepted removal-bearing proposal
      journals a remove event and a reload does not resurrect the node; an
      undo survives a reload (journaled); a refused structural removal leaves
      bytes unchanged. `ts/test-mvp.ts`'s refusal test is replaced by the
      accept behavior. Evidence: `ts/test-removal.ts` 4/4, `ts/test-mvp.ts`
      7/7, both green; the mvp accept helper now IS journalOp.

## 5. Format doc and the gate's honesty

- [x] 5.1 `DOCS/FORMAT.md` — the remove kind, the null spelling, the
      set/remove parse law, the empty-map whole-node rule, and the note that
      v0.1.0 bytes parse unchanged (additive). Evidence: `DOCS/FORMAT.md` §5
      (kind table gains "remove", payload nulls, §5.1-5.4).
- [x] 5.2 `verify.sh` — the mvp leg's NOT PROVEN removal lines are replaced by
      a PROVED line for removal journaling + journaled undo, printed only when
      the removal test legs pass; the mvp PROVED line's wording updated.
      Evidence: `verify.sh` — `cargo test --test removal` leg + TS removal leg,
      both with conditional PROVED lines; the removal NOT PROVEN entries are
      gone from the bounded list.
- [x] 5.3 **Gate:** `./verify.sh` exits 0 with the new PROVED lines and the
      removal NOT PROVEN entries gone. Evidence: exit 0, golem rejection
      unchanged at 10.0% (2/20), NOT PROVEN list now bounds only durable
      power-loss, desktop seam, relay/conflict UI, structural sharing, and the
      face.

## 6. The face

- [x] 6.1 Served on :4173 (verify.sh serves; `pnpm dev` for a live session) and
      stopped — the serve-and-stop act is done. Browser E2E (chrome-devtools)
      proved the mechanics: a box drag → a counter proposal whose diff shows
      `box-1.h/w/x/y → delete` → Accept journals ONE remove event and the
      frame swaps to the counter without a reload → reload does not resurrect
      the box → ⌘Z journals the undo with `w:"human"` (27 events · 3 ops) →
      reload replays the undone state. Whether the face reads as a professional
      tool is the user's verdict — no visual gate is self-certified. The
      user's live verdict lands in `tasks/state.json`.
