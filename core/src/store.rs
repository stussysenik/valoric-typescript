//! The durable store, core side: pure and in-memory. Append assigns `seq`
//! densely, snapshot renders canonical NDJSON, load reads it back. There is no
//! file I/O here and no wall clock — the I/O seam is `ts/store.ts` (node fs in
//! tests, Tauri's fs in the app), so the core and the wasm leg stay pure.

use crate::canonical::{parse_log, serialize_log};
use crate::event::{Event, Kind, Payload, Writer};

/// A pure store over a `Vec<Event>`. Append is the only write.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Store {
    events: Vec<Event>,
}

impl Store {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Load from canonical NDJSON. The tolerant reopen: a torn trailing line
    /// is skipped per `DOCS/FORMAT.md` §1; a corrupt complete line stops the
    /// read at the last valid event. The strict seam (the fold and the load
    /// path) is `parse_log_strict` — this store is fed by the app's own
    /// writes, canonical by construction.
    #[must_use]
    pub fn load(log: &str) -> Self {
        Self { events: parse_log(log) }
    }

    /// Record one event. Returns its dense `seq`.
    pub fn append(&mut self, t: u64, w: Writer, kind: Kind, payload: Payload) -> u64 {
        let seq = self.events.len() as u64;
        self.events.push(Event { seq, t, w, kind, payload });
        seq
    }

    /// The whole log as canonical NDJSON — the bytes a file or a relay carries.
    #[must_use]
    pub fn snapshot(&self) -> String {
        serialize_log(&self.events)
    }

    /// The events in order. Read-only — append is the only write.
    #[must_use]
    pub fn events(&self) -> &[Event] {
        &self.events
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.events.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.events.is_empty()
    }
}
