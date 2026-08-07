//! The pure fold. Reads `seq`, `w`, `kind`, and payload — never `t`.

use crate::event::{Event, Kind};
use crate::canonical::Json;
use std::collections::BTreeMap;
use std::fmt::Write as _;
use std::rc::Rc;

/// The folded document: path → sorted fields. The ledger refuses a document schema, so
/// this is the generic shape the payload already implies — not a node/graph vocabulary.
///
/// Structural sharing (§3.3): each node map lives behind an `Rc`. Deriving a new state
/// from an old one (`apply_op`, `fold_from`) bumps the shared handles and clones only
/// the nodes the new events actually touch (`Rc::make_mut`). The state is still
/// immutable data — a mutator never writes through a shared handle.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct State {
    pub(crate) nodes: BTreeMap<String, Rc<BTreeMap<String, i64>>>,
}

impl State {
    #[must_use]
    pub fn node(&self, path: &str) -> Option<&BTreeMap<String, i64>> {
        self.nodes.get(path).map(|rc| rc.as_ref())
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

    /// The gate's instrument (tasks.md §3.3): how many handles point at the
    /// node map for `path`. One means exclusive ownership (cloned since the
    /// last sharing event); two means the node is shared with a previous
    /// state. Read-only; not part of the document model.
    #[doc(hidden)]
    #[must_use]
    pub fn node_sharing(&self, path: &str) -> Option<usize> {
        self.nodes.get(path).map(Rc::strong_count)
    }

    /// Deterministic bytes for comparison. Both maps are sorted, so one state has
    /// exactly one rendering. This is *not* the wire format — §7 owns that.
    #[must_use]
    pub fn canonical(&self) -> String {
        let mut out = String::new();
        for (path, fields) in &self.nodes {
            let _ = writeln!(out, "{path}");
            for (key, value) in fields.as_ref() {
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
            for (k, v) in fields.as_ref() {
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
            nodes.insert(path.clone(), Rc::new(fields));
        }
        Ok(Self { nodes })
    }
}

/// Replay a log from genesis. Pure: same events in, same state out, always.
///
/// `fold_from` is the incremental read: it starts from a previous state, applies
/// only the new events, and shares every node the new events do not touch
/// (the same copy-on-write rule `apply_op` uses). The law:
/// `fold_from(fold(prefix), suffix) == fold(prefix + suffix)`.
#[must_use]
pub fn fold(events: &[Event]) -> State {
    let mut state = State::default();
    for event in events {
        apply_event(&mut state, event);
    }
    state
}

/// Incremental fold: apply `events` on top of `prev`, sharing untouched nodes.
#[must_use]
pub fn fold_from(prev: &State, events: &[Event]) -> State {
    let mut state = prev.clone();
    for event in events {
        apply_event(&mut state, event);
    }
    state
}

/// One event, applied copy-on-write. The only writer of node maps.
fn apply_event(state: &mut State, event: &Event) {
    match event.kind {
        Kind::Set => {
            // A set that writes nothing materializes nothing: fold and the
            // coalesce/op path must agree on every legal event, and an empty
            // `{}` node would be a read that coalesce's fwd patch cannot
            // reproduce (lane 24 property: coalesce output folds to events).
            if !event.payload.fields.values().any(|v| v.is_some()) {
                return;
            }
            let node = state
                .nodes
                .entry(event.payload.path.clone())
                .or_insert_with(|| Rc::new(BTreeMap::new()));
            let node = Rc::make_mut(node);
            for (k, v) in event.payload.fields.iter().filter_map(|(k, v)| v.map(|v| (k, v))) {
                node.insert(k.clone(), v);
            }
        }
        Kind::Remove => {
            let removed = match state.nodes.get_mut(&event.payload.path) {
                Some(node) if event.payload.fields.is_empty() => {
                    state.nodes.remove(&event.payload.path);
                    return;
                }
                Some(node) => {
                    let node = Rc::make_mut(node);
                    for key in event.payload.fields.keys() {
                        node.remove(key);
                    }
                    node.is_empty()
                }
                None => return,
            };
            if removed {
                state.nodes.remove(&event.payload.path);
            }
        }
        // Marks are gesture boundaries for §4. They carry no state.
        Kind::MarkOpen | Kind::MarkClose => {}
    }
}
