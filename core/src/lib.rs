//! The document core: append-only log, pure fold, reversible ops.
//!
//! `openspec/changes/ledger/tasks.md` is the build order. §2 (events, log) and §3
//! (fold) are closed; everything past them is specified and unimplemented.

pub mod event;
pub mod fold;
pub mod log;

pub use event::{Event, Kind, Payload, Writer};
pub use fold::{State, fold};
pub use log::Log;
