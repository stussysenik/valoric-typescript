//! Grammar validation for operations and state.
//!
//! Validates path formats, field types, expression well-formedness,
//! and depth bounds. Returns a detailed refusal on any violation.

use crate::fold::State;
use crate::op::Op;
use crate::expr::{Operator, MAX_DEPTH};
use std::collections::BTreeSet;

/// A grammar violation record. Identifies the violated rule and the offending path.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Refusal {
    pub rule: String,
    pub path: String,
}

impl Refusal {
    #[must_use]
    pub fn new(rule: &str, path: &str) -> Self {
        Self {
            rule: rule.to_owned(),
            path: path.to_owned(),
        }
    }

    #[must_use]
    pub fn render(&self) -> String {
        format!("{}: {}", self.path, self.rule)
    }
}

/// Validate if an operation applied to a state preserves all grammar rules.
///
/// Returns `Ok(())` if the operation is valid, or `Err(Refusal)` if it violates any rule.
pub fn validate_op(state: &State, op: &Op) -> Result<(), Refusal> {
    // 1. Validate the paths in the op itself
    for path in op.fwd.keys().chain(op.inv.keys()) {
        validate_path_format(path)?;
    }

    // 2. Apply op to a candidate state and validate the state
    let candidate = crate::op::apply_op(state, op);
    validate_state(&candidate)
}

/// Validate the format of a single path.
fn validate_path_format(path: &str) -> Result<(), Refusal> {
    if path.is_empty() {
        return Err(Refusal::new("empty_path", ""));
    }

    if let Some(body) = path.strip_prefix("wire:") {
        let (from, to) = body
            .split_once("->")
            .ok_or_else(|| Refusal::new("malformed_wire", path))?;
        
        let validate_endpoint = |endpoint: &str| -> Result<(), Refusal> {
            let (_, field) = endpoint
                .rsplit_once('.')
                .ok_or_else(|| Refusal::new("malformed_wire", path))?;
            if field.is_empty() {
                return Err(Refusal::new("malformed_wire", path));
            }
            Ok(())
        };

        validate_endpoint(from)?;
        validate_endpoint(to)?;
    } else if let Some(body) = path.strip_prefix("motion:") {
        if body.is_empty() {
            return Err(Refusal::new("empty_motion_target", path));
        }
    } else if let Some(body) = path.strip_prefix("expr/") {
        if body.is_empty() {
            return Err(Refusal::new("empty_expr_path", path));
        }
    }

    Ok(())
}

/// Validate the entire state against all grammar rules.
pub fn validate_state(state: &State) -> Result<(), Refusal> {
    // Validate path formats of all nodes in state
    for path in state.nodes.keys() {
        validate_path_format(path)?;

        // Specific field checks for special nodes
        if path.starts_with("wire:") {
            let active = state.field(path, "active")
                .ok_or_else(|| Refusal::new("missing_active", path))?;
            if active != 0 && active != 1 {
                return Err(Refusal::new("invalid_active", path));
            }
        } else if path.starts_with("motion:") {
            let active = state.field(path, "active").unwrap_or(0);
            if active == 1 {
                let _start = state.field(path, "start")
                    .ok_or_else(|| Refusal::new("missing_motion_fields", path))?;
                let _end = state.field(path, "end")
                    .ok_or_else(|| Refusal::new("missing_motion_fields", path))?;
                let duration = state.field(path, "duration")
                    .ok_or_else(|| Refusal::new("missing_motion_fields", path))?;
                if duration <= 0 {
                    return Err(Refusal::new("invalid_motion_duration", path));
                }
            }
        }
    }

    // Validate expression trees
    validate_expressions(state)?;

    Ok(())
}

fn validate_expressions(state: &State) -> Result<(), Refusal> {
    // Find all expr/ paths
    let expr_paths: Vec<&String> = state.nodes.keys()
        .filter(|p| p.starts_with("expr/"))
        .collect();

    if expr_paths.is_empty() {
        return Ok(());
    }

    // Determine which are roots.
    // A path is a child (not root) if it can be split into parent + "/" + digit,
    // and parent is an expression path in the state.
    let mut child_paths = BTreeSet::new();
    for path in &expr_paths {
        if let Some((parent, last_seg)) = path.rsplit_once('/') {
            if last_seg.chars().all(|c| c.is_ascii_digit()) && state.node(parent).is_some() {
                child_paths.insert((*path).clone());
            }
        }
    }

    let roots: Vec<&String> = expr_paths.iter()
        .filter(|p| !child_paths.contains(p.as_str()))
        .copied()
        .collect();

    let mut visited = BTreeSet::new();

    // Decode and validate each root recursively
    for root in roots {
        validate_expr_node(state, root, 0, &mut visited)?;
    }

    // Check for orphans: any expr/ path in the state that wasn't visited by any root
    for path in expr_paths {
        if !visited.contains(path) {
            return Err(Refusal::new("orphan_node", path));
        }
    }

    Ok(())
}

fn validate_expr_node(
    state: &State,
    path: &str,
    depth: usize,
    visited: &mut BTreeSet<String>,
) -> Result<(), Refusal> {
    if depth > MAX_DEPTH {
        return Err(Refusal::new("depth_bound_exceeded", path));
    }

    visited.insert(path.to_owned());

    let fields = state.node(path)
        .ok_or_else(|| Refusal::new("missing_node", path))?;

    let kind = fields.get("kind")
        .ok_or_else(|| Refusal::new("missing_kind", path))?;

    match *kind {
        0 => {
            // Lit: must have value
            if !fields.contains_key("value") {
                return Err(Refusal::new("missing_value", path));
            }
        }
        1 => {
            // Ref: must have a target:path.field key
            let target_key = fields.keys()
                .find(|k| k.starts_with("target:"))
                .ok_or_else(|| Refusal::new("malformed_ref", path))?;
            
            let target_val = target_key.strip_prefix("target:").unwrap();
            let (_, target_field) = target_val.rsplit_once('.')
                .ok_or_else(|| Refusal::new("malformed_ref", path))?;
            if target_field.is_empty() {
                return Err(Refusal::new("malformed_ref", path));
            }
        }
        2 => {
            // Call: must have op in 0..=6 and arity matched children
            let op_code = fields.get("op")
                .ok_or_else(|| Refusal::new("missing_op", path))?;
            
            let op = operator_from_code(*op_code)
                .ok_or_else(|| Refusal::new("unknown_op", path))?;
            
            let arity = op.arity();
            
            // Check that exactly the slots 0..arity exist, and no slot >= arity exists
            for i in 0..arity {
                let child_path = format!("{}/{}", path, i);
                if state.node(&child_path).is_none() {
                    return Err(Refusal::new("wrong_arity", path));
                }
                validate_expr_node(state, &child_path, depth + 1, visited)?;
            }

            // Check if there is an extra child slot
            let extra_child = format!("{}/{}", path, arity);
            if state.node(&extra_child).is_some() {
                return Err(Refusal::new("wrong_arity", path));
            }
        }
        3 => {
            // Clock: no extra fields required
        }
        _ => {
            return Err(Refusal::new("unknown_kind", path));
        }
    }

    Ok(())
}

// Helper to match the private from_code of Operator
fn operator_from_code(code: i64) -> Option<Operator> {
    Some(match code {
        0 => Operator::Add,
        1 => Operator::Sub,
        2 => Operator::Mul,
        3 => Operator::Div,
        4 => Operator::Min,
        5 => Operator::Max,
        6 => Operator::Lerp,
        _ => return None,
    })
}
