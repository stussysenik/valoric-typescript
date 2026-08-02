//! The Version DAG and History engine.
//! Resolves undo, redo, and branching dynamically via the DAG, without any stack structures.

use crate::fold::State;
use crate::op::{Op, apply_op, invert};
use crate::canonical::{Json, serialize, sha256};
use std::collections::BTreeMap;

/// A version node in the DAG.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Version {
    pub v: String,
    pub parents: Vec<String>,
    pub ops: Vec<String>,
}

impl Version {
    /// Create a new Version and compute its stable hash.
    #[must_use]
    pub fn new(parents: Vec<String>, ops: Vec<String>) -> Self {
        let mut ver = Self {
            v: String::new(),
            parents,
            ops,
        };
        ver.v = ver.hash();
        ver
    }

    /// Compute the stable hash of this version, based on empty `v`.
    #[must_use]
    pub fn hash(&self) -> String {
        let mut map = BTreeMap::new();
        map.insert("v".to_owned(), Json::String(String::new()));
        map.insert(
            "parents".to_owned(),
            Json::Array(self.parents.iter().map(|p| Json::String(p.clone())).collect()),
        );
        map.insert(
            "ops".to_owned(),
            Json::Array(self.ops.iter().map(|o| Json::String(o.clone())).collect()),
        );
        let serialized = serialize(&Json::Object(map));
        sha256(serialized.as_bytes())
    }
}

/// History tracking using the Version DAG.
/// History tracking using the Version DAG.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct History {
    pub versions: BTreeMap<String, Version>,
    pub children: BTreeMap<String, Vec<String>>,
    pub ops: BTreeMap<String, Op>,
    pub head: String,
    pub tip: String,
    pub state: State,
}

impl History {
    /// Create a new History tracker at genesis.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Commit a new operation, appending it as a child version under the current head.
    /// Clears the redo tip (forking/branching).
    pub fn commit(&mut self, _name: &str, op: Op) {
        let op_id = op.id.clone();
        self.state = apply_op(&self.state, &op);
        self.ops.insert(op_id.clone(), op);

        let parent = self.head.clone();
        let parents = if parent.is_empty() {
            Vec::new()
        } else {
            vec![parent.clone()]
        };

        let mut version = Version::new(parents, vec![op_id]);
        version.v = version.hash();
        
        let version_id = version.v.clone();
        self.versions.insert(version_id.clone(), version);
        self.children.entry(parent).or_default().push(version_id.clone());

        self.head = version_id;
        self.tip = String::new();
    }

    /// Returns whether undo is possible.
    #[must_use]
    pub fn can_undo(&self) -> bool {
        !self.head.is_empty()
    }

    /// Returns whether redo is possible.
    #[must_use]
    pub fn can_redo(&self) -> bool {
        !self.tip.is_empty() && self.tip != self.head
    }

    /// Undo the current head operation. Moves head to its parent version.
    /// Applies the inverted operation to the current state.
    pub fn undo(&mut self) -> Option<Op> {
        if !self.can_undo() {
            return None;
        }

        let (parent, op_id) = {
            let current_version = self.versions.get(&self.head)?;
            let parent = if current_version.parents.is_empty() {
                String::new()
            } else {
                current_version.parents[0].clone()
            };
            let op_id = current_version.ops[0].clone();
            (parent, op_id)
        };

        let op = self.ops.get(&op_id)?;
        let inverted = invert(op);

        self.state = apply_op(&self.state, &inverted);
        if self.tip.is_empty() {
            self.tip = self.head.clone();
        }
        self.head = parent;

        Some(inverted)
    }

    /// Redo an operation towards the tip. Moves head down the active branch.
    /// Re-applies the operation to the current state.
    pub fn redo(&mut self) -> Option<Op> {
        if !self.can_redo() {
            return None;
        }

        let (op_id, next_v) = {
            let next_version = self.find_down(&self.tip, &self.head)?;
            (next_version.ops[0].clone(), next_version.v.clone())
        };

        let op = self.ops.get(&op_id)?.clone();

        self.state = apply_op(&self.state, &op);
        self.head = next_v.clone();
        if self.head == self.tip {
            self.tip = String::new();
        }

        Some(op)
    }

    fn find_down(&self, tip: &str, head: &str) -> Option<&Version> {
        if let Some(kids) = self.children.get(head).filter(|k| k.len() == 1) {
            return self.versions.get(&kids[0]);
        }

        let mut current = tip;
        let mut next_version: Option<&Version> = None;

        while !current.is_empty() {
            let version = self.versions.get(current)?;
            next_version = Some(version);

            if version.parents.is_empty() {
                break;
            }

            let parent = &version.parents[0];
            if parent == head {
                return Some(version);
            }
            current = parent;
        }

        if head.is_empty() {
            next_version.filter(|ver| ver.parents.is_empty())
        } else {
            None
        }
    }
}
