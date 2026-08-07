//! The document core: append-only log, pure fold, reversible ops.
//!
//! `openspec/changes/ledger/tasks.md` is the build order. §2 (events, log), §3
//! (fold), and §4 (expr) are closed; everything past them is specified and
//! unimplemented.

pub mod analysis;
pub mod canonical;
#[cfg(not(target_arch = "wasm32"))]
pub mod durable;
pub mod event;
pub mod expr;
pub mod fold;
pub mod grammar;
pub mod history;
pub mod log;
pub mod merge;
pub mod op;
pub mod relay;
pub mod store;
pub mod theme;
pub mod wasm;

pub use analysis::{Analysis, OpStats, WriterStats};
pub use canonical::{serialize_log, parse_log, parse_log_strict};
#[cfg(not(target_arch = "wasm32"))]
pub use durable::LogFile;
pub use event::{Event, Kind, Payload, Writer};
pub use expr::{EvalError, Node, Operator as ExprOp, decode_tree, encode_tree, eval, eval_at, evaluate};
pub use fold::{State, fold, fold_from};
pub use grammar::{Refusal, validate_op, validate_state};
pub use history::{Version, History};
pub use log::Log;
pub use merge::merge;
pub use op::{Op, coalesce, apply_op, invert};
pub use relay::relay_sync;
pub use store::Store;
// Lane 03's theme draft ships `PALETTES`, `SPACING`, `TOKENS`, `WORKING_SET`,
// `ACTIVE_PATH`, `validate`, `working_set_map` (theme::Kind and theme::Refusal
// stay module-qualified — they collide with event::Kind and grammar::Refusal).
pub use theme::{
    ACTIVE_PATH, PALETTES, SPACING, TOKENS, WORKING_SET, validate, working_set_map,
};
