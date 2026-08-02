//! The pure fold. Reads `seq`, `w`, `kind`, and payload — never `t`.

use crate::event::{Event, Kind};
use crate::canonical::Json;
use std::collections::BTreeMap;
use std::fmt::Write as _;

/// The folded document: path → sorted fields. The ledger refuses a document schema, so
/// this is the generic shape the payload already implies — not a node/graph vocabulary.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct State {
    pub(crate) nodes: BTreeMap<String, BTreeMap<String, i64>>,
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

    /// Convert State to its Json representation.
    #[must_use]
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        for (path, fields) in &self.nodes {
            let mut fields_map = BTreeMap::new();
            for (k, v) in fields {
                fields_map.insert(k.clone(), Json::Int(*v));
            }
            map.insert(path.clone(), Json::Object(fields_map));
        }
        Json::Object(map)
    }

    /// Parse State from its Json representation.
    pub fn from_json(json: &Json) -> Result<Self, String> {
        let map = match json {
            Json::Object(m) => m,
            _ => return Err("Expected state to be an object".to_owned()),
        };
        let mut nodes = BTreeMap::new();
        for (path, val) in map {
            let fields_map = match val {
                Json::Object(m) => m,
                _ => return Err("Expected node to be an object".to_owned()),
            };
            let mut fields = BTreeMap::new();
            for (k, v) in fields_map {
                match v {
                    Json::Int(i) => {
                        fields.insert(k.clone(), *i);
                    }
                    _ => return Err("Expected field value to be integer".to_owned()),
                }
            }
            nodes.insert(path.clone(), fields);
        }
        Ok(Self { nodes })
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
