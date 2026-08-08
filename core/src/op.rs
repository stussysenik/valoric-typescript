//! Reversible operations. `coalesce` groups events, `apply_op` mutates state, and
//! `invert` generates the undo operation.

use crate::event::{Event, Kind};
use crate::fold::State;
use crate::canonical::{Json, serialize, sha256};
use std::collections::BTreeMap;
use std::rc::Rc;

/// A named reversible operation. Contains forward changes (`fwd`) to apply the op,
/// and inverse changes (`inv`) to undo it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Op {
    pub id: String,
    pub name: String,
    pub fwd: BTreeMap<String, BTreeMap<String, Option<i64>>>,
    pub inv: BTreeMap<String, BTreeMap<String, Option<i64>>>,
    pub from: u64,
    pub to: u64,
}
impl Op {
    /// Convert Op to its Json representation for hashing (id is set to empty).
    #[must_use]
    pub fn to_json_for_hashing(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("name".to_owned(), Json::String(self.name.clone()));
        map.insert("from".to_owned(), Json::Int(self.from as i64));
        map.insert("to".to_owned(), Json::Int(self.to as i64));
        map.insert("id".to_owned(), Json::String(self.id.clone()));

        let mut fwd_map = BTreeMap::new();
        for (path, fields) in &self.fwd {
            let mut fields_map = BTreeMap::new();
            for (k, v) in fields {
                fields_map.insert(k.clone(), match v {
                    Some(val) => Json::Int(*val),
                    None => Json::Null,
                });
            }
            fwd_map.insert(path.clone(), Json::Object(fields_map));
        }
        map.insert("fwd".to_owned(), Json::Object(fwd_map));

        let mut inv_map = BTreeMap::new();
        for (path, fields) in &self.inv {
            let mut fields_map = BTreeMap::new();
            for (k, v) in fields {
                fields_map.insert(k.clone(), match v {
                    Some(val) => Json::Int(*val),
                    None => Json::Null,
                });
            }
            inv_map.insert(path.clone(), Json::Object(fields_map));
        }
        map.insert("inv".to_owned(), Json::Object(inv_map));

        Json::Object(map)
    }

    /// Compute the stable SHA-256 hash of the operation.
    #[must_use]
    pub fn hash(&self) -> String {
        let mut json = self.to_json_for_hashing();
        if let Json::Object(ref mut map) = json {
            map.insert("id".to_owned(), Json::String("".to_owned()));
        }
        let serialized = serialize(&json);
        sha256(serialized.as_bytes())
    }

    /// Parse an Op from its Json representation.
    pub fn from_json(json: &Json) -> Result<Self, String> {
        let map = match json {
            Json::Object(m) => m,
            _ => return Err("Expected op to be an object".to_owned()),
        };
        let id = match map.get("id") {
            Some(Json::String(s)) => s.clone(),
            _ => String::new(),
        };
        let name = match map.get("name") {
            Some(Json::String(s)) => s.clone(),
            _ => return Err("Missing or invalid 'name'".to_owned()),
        };
        let from = match map.get("from") {
            Some(Json::Int(i)) => *i as u64,
            _ => return Err("Missing or invalid 'from'".to_owned()),
        };
        let to = match map.get("to") {
            Some(Json::Int(i)) => *i as u64,
            _ => return Err("Missing or invalid 'to'".to_owned()),
        };
        
        let parse_patch_map = |val: &Json| -> Result<BTreeMap<String, BTreeMap<String, Option<i64>>>, String> {
            let m = match val {
                Json::Object(m) => m,
                _ => return Err("Expected patch to be an object".to_owned()),
            };
            let mut res = BTreeMap::new();
            for (path, fields_val) in m {
                let fields_map = match fields_val {
                    Json::Object(fm) => fm,
                    _ => return Err("Expected patch fields to be an object".to_owned()),
                };
                let mut path_fields = BTreeMap::new();
                for (k, v) in fields_map {
                    let opt_val = match v {
                        Json::Int(i) => Some(*i),
                        Json::Null => None,
                        _ => return Err("Expected field value to be integer or null".to_owned()),
                    };
                    path_fields.insert(k.clone(), opt_val);
                }
                res.insert(path.clone(), path_fields);
            }
            Ok(res)
        };

        let fwd_json = map.get("fwd").ok_or("Missing 'fwd'")?;
        let fwd = parse_patch_map(fwd_json)?;

        let inv_json = map.get("inv").ok_or("Missing 'inv'")?;
        let inv = parse_patch_map(inv_json)?;

        Ok(Self { id, name, fwd, inv, from, to })
    }
}

/// Invert an operation. Swaps `fwd` and `inv`, and prepends `"undo:"` to the name.
/// The original event bounds `from`/`to` are preserved.
#[must_use]
pub fn invert(op: &Op) -> Op {
    let mut inverted = Op {
        id: "".to_owned(),
        name: format!("undo:{}", op.name),
        fwd: op.inv.clone(),
        inv: op.fwd.clone(),
        from: op.from,
        to: op.to,
    };
    inverted.id = inverted.hash();
    inverted
}

/// Apply a reversible operation to a State, returning the new State.
/// Setting a field to `None` removes it from the node. Empty nodes are removed.
///
/// Structural sharing: the clone shares every untouched node with the input;
/// only the paths the op touches are cloned (`Rc::make_mut`).
#[must_use]
pub fn apply_op(state: &State, op: &Op) -> State {
    let mut next_state = state.clone();
    for (path, fields) in &op.fwd {
        let node = next_state
            .nodes
            .entry(path.clone())
            .or_insert_with(|| Rc::new(BTreeMap::new()));
        let node = Rc::make_mut(node);
        for (field, value) in fields {
            if let Some(v) = value {
                node.insert(field.clone(), *v);
            } else {
                node.remove(field);
            }
        }
        if node.is_empty() {
            next_state.nodes.remove(path);
        }
    }
    next_state
}

/// Coalesce a log of events into named reversible operations.
///
/// Rules:
/// - Same writer, same path, timestamp gap < 12ms coalesce into one `Op`.
/// - A `MarkOpen` starts a gesture group. All events until (and including)
///   the corresponding `MarkClose` belong to that gesture and coalesce into one `Op`.
/// - A `remove` event deletes the named fields (or the whole node when the map
///   is empty); the inverse patch is derived from the state before the group.
/// - The forward and inverse patches are computed relative to the running state
///   as the log is processed from genesis.
#[must_use]
pub fn coalesce(events: &[Event]) -> Vec<Op> {
    if events.is_empty() {
        return Vec::new();
    }

    let mut ops = Vec::new();
    let mut groups: Vec<(usize, Vec<&Event>)> = Vec::new();
    let mut current_group: Vec<&Event> = Vec::new();
    let mut current_start = 0usize;
    let mut in_gesture = false;

    for (index, event) in events.iter().enumerate() {
        if current_group.is_empty() {
            in_gesture = event.kind == Kind::MarkOpen;
            current_start = index;
            current_group.push(event);
        } else {
            let prev = current_group.last().unwrap();
            let mut close = false;

            if in_gesture {
                if event.kind == Kind::MarkClose {
                    current_group.push(event);
                    groups.push((current_start, current_group));
                    current_group = Vec::new();
                    in_gesture = false;
                    continue;
                }
            } else if event.kind == Kind::MarkOpen
                || event.w != prev.w
                || event.payload.path != prev.payload.path
                || event.t.saturating_sub(prev.t) >= 12
            {
                close = true;
            }

            if close {
                groups.push((current_start, current_group));
                current_group = vec![event];
                current_start = index;
                in_gesture = event.kind == Kind::MarkOpen;
            } else if !in_gesture || event.kind != Kind::MarkClose {
                current_group.push(event);
            }
        }
    }

    if !current_group.is_empty() {
        groups.push((current_start, current_group));
    }

    let mut state = State::default();
    for (group_start, group) in groups {
        let first = group[0];

        let name = match first.kind {
            Kind::MarkOpen | Kind::MarkClose => format!("gesture:{}", first.payload.path),
            Kind::Set => format!("set:{}", first.payload.path),
            Kind::Remove => format!("remove:{}", first.payload.path),
        };

        // Collect all unique fields modified in this group. An empty-map remove
        // deletes the whole node, so every current field of that path is modified.
        let mut modified = BTreeMap::new();
        for e in &group {
            if e.kind == Kind::Set {
                let fields = modified.entry(e.payload.path.clone()).or_insert_with(BTreeMap::new);
                for k in e.payload.fields.keys() {
                    fields.insert(k.clone(), ());
                }
            } else if e.kind == Kind::Remove && e.payload.fields.is_empty() {
                let fields = modified.entry(e.payload.path.clone()).or_insert_with(BTreeMap::new);
                if let Some(node) = state.node(&e.payload.path) {
                    for k in node.keys() {
                        fields.insert(k.clone(), ());
                    }
                }
            } else if e.kind == Kind::Remove {
                let fields = modified.entry(e.payload.path.clone()).or_insert_with(BTreeMap::new);
                for k in e.payload.fields.keys() {
                    fields.insert(k.clone(), ());
                }
            }
        }

        // Build inverse patch from the state before applying this group
        let mut inv = BTreeMap::new();
        for (path, fields) in &modified {
            let mut path_inv = BTreeMap::new();
            for field in fields.keys() {
                let old_val = state.field(path, field);
                path_inv.insert(field.clone(), old_val);
            }
            inv.insert(path.clone(), path_inv);
        }

        // Apply group's state mutations to the running state
        for e in &group {
            match e.kind {
                Kind::Set => {
                    let node = state
                        .nodes
                        .entry(e.payload.path.clone())
                        .or_insert_with(|| Rc::new(BTreeMap::new()));
                    let node = Rc::make_mut(node);
                    for (k, v) in e.payload.fields.iter().filter_map(|(k, v)| v.map(|v| (k, v))) {
                        node.insert(k.clone(), v);
                    }
                }
                Kind::Remove => {
                    let removed = match state.nodes.get_mut(&e.payload.path) {
                        Some(node) if e.payload.fields.is_empty() => {
                            state.nodes.remove(&e.payload.path);
                            continue;
                        }
                        Some(node) => {
                            let node = Rc::make_mut(node);
                            for key in e.payload.fields.keys() {
                                node.remove(key);
                            }
                            node.is_empty()
                        }
                        None => continue,
                    };
                    if removed {
                        state.nodes.remove(&e.payload.path);
                    }
                }
                Kind::MarkOpen | Kind::MarkClose => {}
            }
        }

        // Build forward patch from the state after applying this group
        let mut fwd = BTreeMap::new();
        for (path, fields) in &modified {
            let mut path_fwd = BTreeMap::new();
            for field in fields.keys() {
                let new_val = state.field(path, field);
                path_fwd.insert(field.clone(), new_val);
            }
            fwd.insert(path.clone(), path_fwd);
        }

        let mut op = Op {
            id: "".to_owned(),
            name,
            fwd,
            inv,
            // Slice positions, in-bounds by construction — Analysis indexes
            // the events slice by from/to, and on canonical dense logs
            // positions == seqs, so nothing observable changes.
            from: group_start as u64,
            to: (group_start + group.len() - 1) as u64,
        };
        op.id = op.hash();
        ops.push(op);
    }

    ops
}
