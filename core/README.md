# core/ — the durable document kernel (car-part: kernel)

OWNS:
The append-only event log, the pure fold, reversible ops, and deterministic
runtime. Authority files: `src/event.rs` (Event/Kind/Payload/Writer),
`src/log.rs` (Log), `src/fold.rs` (State, fold, fold_from), `src/op.rs` (Op,
coalesce, apply_op, invert), `src/canonical.rs` (serialize_log, parse_log,
parse_log_strict), `src/expr.rs` (eval, eval_at, Node, ExprOp),
`src/analysis.rs` (Analysis, OpStats, WriterStats), `src/merge.rs` (merge),
`src/relay.rs` (relay_sync), `src/history.rs` (Version, History),
`src/store.rs` (Store), `src/grammar.rs` (Refusal, validate_op, validate_state),
`src/durable.rs` (LogFile — native only, compiled out on wasm32), `src/theme.rs`,
and `src/wasm.rs` (the WASM seam). The full re-export surface is pinned in
`src/lib.rs`. Events are the only durable truth; versions and state are reads
of the log and are never persisted (no second model of the document).

REFUSES:
- No filesystem on wasm32 — `durable.rs` is compiled out there; the browser
  persists through the surface seam, not the core.
- A corrupt COMPLETE log line is refused by name with a byte offset
  (`parse_log_strict`, per `DOCS/FORMAT.md` §1) — the load path never truncates
  damage silently; only a torn tail is dropped.
- A merge that would fold to a document the commit path refuses is refused by
  name, zero bytes (`grammar::validate_state` on the merged fold).
- Malformed relay input is a named refusal (`relay_malformed`), byte-neutral;
  the relay fabricates nothing and reads no wall clock.
- `unsafe_code` is "forbid" (`Cargo.toml` lints.rust) — no `unsafe` blocks.
- The fold is generic over State and carries no document schema.

INTERFACE:
Neighbors talk through ONE seam: the wasm-bindgen JSON-string boundary in
`src/wasm.rs`. Exported functions (string-in / string-out, `Result<String,String>`):
`fold_events`, `canonicalize_log`, `merge_events`, `relay_sync`, `coalesce_events`,
`eval_at`, `invert_op`, `apply_op_to_state`, `hash_op`, `validate_op_against_state`,
`validate_state`, `analyze_events`; plus the JS classes `HistoryEngine`
(new/commit/undo/redo/state/can_undo/can_redo/branch/state_at) and `LogEngine`
(new/append/events/len/is_empty). Compiles to `core/pkg/` (nodejs) and
`core/pkg-web/` (web). The TS side binds these via `ts/canvas/binding.ts`.

DONE-LIST:
Mechanically proven, with gates:
- `cargo test --workspace --exclude valoric-relay` (native unit + integration),
  plus per-target: `cargo test --test durable`, `--test merge`,
  `--test format-boundary`, `--test store`, `--test removal`, `--test grammar`,
  `--test expr`, `--test grammar motion`, `--test adversarial`, `--test sharing`,
  `--test theme`; and `cargo test -p valoric-core --test relay`.
- `cargo clippy --workspace --all-targets -- -D warnings`.
- `cargo build --package valoric-core --target wasm32-unknown-unknown`.
- `wasm-pack test --node core` (wasm32 leg, incl. wasm-bindgen-test).
