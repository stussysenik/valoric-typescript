//! The pure fold. Reads `seq`, `w`, `kind`, and payload — never `t`.

use crate::event::{Event, Kind};
use std::collections::BTreeMap;
use std::fmt::Write as _;

/// The folded document: path → sorted fields. The ledger refuses a document schema, so
/// this is the generic shape the payload already implies — not a node/graph vocabulary.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct State {
    nodes: BTreeMap<String, BTreeMap<String, i64>>,
}

impl State {
    #[must_use]
    pub fn node(&self, path: &str) -> Option<&BTreeMap<String, i64>> {
        self.nodes.get(path)
    }

    #[must_use]
    pub fn field(&self, path: &str, key: &str) -> Option<i64> {
        self.nodes.get(path)?.get(key).copied()
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.nodes.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.nodes.is_empty()
    }

    /// Deterministic bytes for comparison. Both maps are sorted, so one state has
    /// exactly one rendering. This is *not* the wire format — §7 owns that.
    #[must_use]
    pub fn canonical(&self) -> String {
        let mut out = String::new();
        for (path, fields) in &self.nodes {
            let _ = writeln!(out, "{path}");
            for (key, value) in fields {
                let _ = writeln!(out, "\t{key}={value}");
            }
        }
        out
    }
}

/// Replay a log from genesis. Pure: same events in, same state out, always.
#[must_use]
pub fn fold(events: &[Event]) -> State {
    let mut state = State::default();
    for event in events {
        match event.kind {
            Kind::Set => {
                let node = state.nodes.entry(event.payload.path.clone()).or_default();
                node.extend(event.payload.fields.iter().map(|(k, v)| (k.clone(), *v)));
            }
            // Marks are gesture boundaries for §4. They carry no state.
            Kind::MarkOpen | Kind::MarkClose => {}
        }
    }
    state
}
