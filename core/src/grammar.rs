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

    // 2. Validate router at field changes statically
    validate_router_op(state, op)?;

    // 3. Apply op to a candidate state and validate the state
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
        if !body.is_empty() {
            return Ok(());
        }
        return Err(Refusal::new("empty_expr_path", path));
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

    // Validate clock
    validate_clock(state)?;

    // Validate expression trees
    validate_expressions(state)?;

    // Validate router nodes
    validate_routers(state)?;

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
    // A path is a child (not root) if its last segment is a digit.
    let mut child_paths = BTreeSet::new();
    for path in &expr_paths {
        if let Some((_, last_seg)) = path.rsplit_once('/')
            && last_seg.chars().all(|c| c.is_ascii_digit())
        {
            child_paths.insert((*path).clone());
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

/// Validate all router nodes (tag: 7) in the state.
fn validate_routers(state: &State) -> Result<(), Refusal> {
    // Find all nodes with tag: 7 (router nodes)
    let router_paths: Vec<&String> = state.nodes.keys()
        .filter(|p| state.field(p, "tag") == Some(7))
        .collect();

    if router_paths.is_empty() {
        return Ok(());
    }

    // Build a set of all router paths for quick lookup
    let router_set: BTreeSet<&String> = router_paths.iter().cloned().collect();
    
    // Build a set of all repeater (tag: 4) paths for quick lookup
    let repeater_set: BTreeSet<String> = state.nodes.keys()
        .filter(|p| state.field(p, "tag") == Some(4))
        .cloned()
        .collect();

    // Validate each router
    for &router_path in &router_paths {
        validate_router_node(state, router_path, &router_set, &repeater_set)?;
    }

    Ok(())
}

/// Validate the clock node.
fn validate_clock(state: &State) -> Result<(), Refusal> {
    // 1. If "expr/clock" exists, it must have kind: 3.
    if let Some(fields) = state.nodes.get("expr/clock") {
        let kind = fields.get("kind")
            .ok_or_else(|| Refusal::new("missing_kind", "expr/clock"))?;
        if *kind != 3 {
            return Err(Refusal::new("invalid_clock_kind", "expr/clock"));
        }
    }

    // 2. Refuse any duplicate clock definitions (kind: 3 at any path other than "expr/clock")
    for (path, fields) in &state.nodes {
        if fields.get("kind") == Some(&3) && path != "expr/clock" {
            return Err(Refusal::new("duplicate_clock", path));
        }
        // 3. Refuse invalid shapes: clock path cannot have children (like "expr/clock/0")
        if path.starts_with("expr/clock/") {
            return Err(Refusal::new("invalid_clock_shape", path));
        }
    }

    Ok(())
}

/// Validate a single router node.
fn validate_router_node(
    state: &State,
    router_path: &str,
    router_set: &BTreeSet<&String>,
    repeater_set: &BTreeSet<String>,
) -> Result<(), Refusal> {
    // Find all direct children of the router (paths of the form <router_path>/<index>)
    let children: Vec<String> = state.nodes.keys()
        .filter(|p| {
            if let Some(rest) = p.strip_prefix(&format!("{}/", router_path)) {
                // Check if the next segment is a digit (child index)
                !rest.contains('/') && rest.chars().all(|c| c.is_ascii_digit())
            } else {
                false
            }
        })
        .cloned()
        .collect();

    // Must have at least one child screen
    if children.is_empty() {
        return Err(Refusal::new("empty_router", router_path));
    }

    // Check for duplicate child indices
    let mut seen_indices = BTreeSet::new();
    for child in &children {
        if let Some(index_str) = child.strip_prefix(&format!("{}/", router_path))
            && !seen_indices.insert(index_str.to_string()) {
            return Err(Refusal::new("duplicate_screen_index", router_path));
        }
    }

    // Must have an 'at' field
    let at_value = state.field(router_path, "at")
        .ok_or_else(|| Refusal::new("invalid_router_at", router_path))?;

    // 'at' must be a valid index (0 to children.len() - 1)
    let child_count = children.len() as i64;
    if at_value < 0 || at_value >= child_count {
        return Err(Refusal::new("out_of_bounds_screen", router_path));
    }

    // Check for nesting: no router descendant can be a router
    for child in &children {
        validate_no_nested_router(state, child, router_set)?;
    }

    // Check that router is not inside a repeater (tag: 4) or another router
    validate_router_ancestry(state, router_path, router_set, repeater_set)?;

    Ok(())
}

/// Recursively check that no descendant of the given path is a router.
fn validate_no_nested_router(
    state: &State,
    path: &str,
    router_set: &BTreeSet<&String>,
) -> Result<(), Refusal> {
    // Check if this node is a router
    if router_set.contains(&path.to_string()) {
        return Err(Refusal::new("nested_router", path));
    }

    // Recursively check all children
    let prefix = format!("{}/", path);
    for child_path in state.nodes.keys()
        .filter(|p| p.starts_with(&prefix) && !p[prefix.len()..].contains('/'))
    {
        validate_no_nested_router(state, child_path, router_set)?;
    }

    Ok(())
}

/// Check that the router is not inside a repeater (tag: 4) or another router.
#[allow(unused_variables)]
fn validate_router_ancestry(
    state: &State,
    router_path: &str,
    router_set: &BTreeSet<&String>,
    repeater_set: &BTreeSet<String>,
) -> Result<(), Refusal> {
    // Walk up the path segments and check each ancestor (excluding self)
    let segments: Vec<&str> = router_path.split('/').collect();
    
    for i in (0..segments.len().saturating_sub(1)).rev() {
        let ancestor = if i == 0 {
            segments[0].to_string()
        } else {
            segments[..i].join("/")
        };
        
        if repeater_set.contains(&ancestor) || router_set.contains(&ancestor) {
            return Err(Refusal::new("nested_router", router_path));
        }
    }

    Ok(())
}

/// Validate router-specific operation constraints.
/// Checks that set operations on router 'at' fields target valid screen indices.
#[allow(unused_variables)]
fn validate_router_op(state: &State, op: &Op) -> Result<(), Refusal> {
    // Build a map of router paths to their child counts
    let mut router_child_counts: std::collections::BTreeMap<String, usize> = std::collections::BTreeMap::new();
    
    // Find all routers and count their children
    for path in state.nodes.keys() {
        if state.field(path, "tag") == Some(7) {
            let prefix = format!("{}/", path);
            let children: Vec<String> = state.nodes.keys()
                .filter(|p| {
                    if let Some(rest) = p.strip_prefix(&prefix) {
                        !rest.contains('/') && rest.chars().all(|c| c.is_ascii_digit())
                    } else {
                        false
                    }
                })
                .cloned()
                .collect();
            router_child_counts.insert(path.clone(), children.len());
        }
    }

    if router_child_counts.is_empty() {
        return Ok(());
    }

    // Check all forward paths in the op
    for (path, fields) in &op.fwd {
        // Check if this is setting a router's 'at' field
        if let Some(Some(at_value)) = fields.get("at") {
            // Find the router ancestor
            let segments: Vec<&str> = path.split('/').collect();
            for i in (0..segments.len()).rev() {
                let ancestor = if i == 0 {
                    segments[0].to_string()
                } else {
                    segments[..=i].join("/")
                };
                
                if let Some(&child_count) = router_child_counts.get(&ancestor) {
                    if *at_value < 0 || *at_value >= child_count as i64 {
                        return Err(Refusal::new("out_of_bounds_screen", path));
                    }
                    break;
                }
            }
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
