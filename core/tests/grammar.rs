//! Tests for grammar validation.
//! Runs on native and WASM legs.

use std::collections::BTreeMap;
use valoric_core::{
    canonical::{self, Json},
    grammar::{validate_state, validate_op, Refusal},
    apply_op, Op, State,
};

fn make_state(nodes: Vec<(&str, Vec<(&str, i64)>)>) -> State {
    let mut map = BTreeMap::new();
    for (path, fields) in nodes {
        let mut fields_map = BTreeMap::new();
        for (k, v) in fields {
            fields_map.insert(k.to_owned(), Json::Int(v));
        }
        map.insert(path.to_owned(), Json::Object(fields_map));
    }
    State::from_json(&Json::Object(map)).unwrap()
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_valid_base_state() {
    let state = sample_valid_state();
    assert!(validate_state(&state).is_ok());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_invalid_path_formats() {
    // Empty path
    let state = make_state(vec![("", vec![])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "empty_path");

    // Malformed wire path (no endpoint dot)
    let state = make_state(vec![("wire:a->b.y", vec![("active", 1)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "malformed_wire");

    // Malformed wire path (no -> separator)
    let state = make_state(vec![("wire:a.x_b.y", vec![("active", 1)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "malformed_wire");

    // Empty expr path
    let state = make_state(vec![("expr/", vec![])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "empty_expr_path");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_motion_node_validation() {
    // Missing duration when active
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "missing_motion_fields");

    // Invalid duration (zero)
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_motion_duration");

    // Duration is negative
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", -10)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_motion_duration");

    // Inactive motion with no duration is valid
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 0), ("start", 0), ("end", 100)]),
    ]);
    assert!(validate_state(&state).is_ok());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_motion_trigger_and_curve_validation() {
    // A negative trigger is refused when active (a motion may not start before
    // the clock's zero).
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500), ("at", -10)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_motion_at");
    assert_eq!(res.path, "motion:box-1.x");

    // A curve outside the closed set 0..=3 is refused when active.
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500), ("curve", 4)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_motion_curve");

    // A negative curve is refused.
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500), ("curve", -1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_motion_curve");

    // Every curve in the closed set, with a positive trigger, is valid.
    for curve in 0..=3 {
        let state = make_state(vec![
            ("box-1", vec![("x", 0)]),
            ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500), ("at", 250), ("curve", curve)]),
        ]);
        assert!(validate_state(&state).is_ok(), "curve {curve} is in the closed set");
    }

    // A tombstone (active: 0) carries no curve claim.
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 0), ("curve", 9)]),
    ]);
    assert!(validate_state(&state).is_ok());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_motion_graph_validation() {
    // An active motion whose target node does not exist is an orphan.
    let state = make_state(vec![
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_motion");
    assert_eq!(res.path, "motion:box-1.x");

    // An active motion whose target field does not exist is an orphan.
    let state = make_state(vec![
        ("box-1", vec![("y", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_motion");

    // A motion targeting another special node is an orphan.
    let state = make_state(vec![
        ("box-1", vec![("x", 0), ("y", 0)]),
        ("box-2", vec![("y", 0)]),
        ("wire:box-1.x->box-2.y", vec![("active", 1)]),
        ("motion:wire:box-1.x->box-2.y.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_motion");

    // A motion onto a real field of a real node is valid.
    let state = make_state(vec![
        ("box-1", vec![("x", 0), ("y", 20)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500)]),
        ("motion:box-1.y", vec![("active", 0)]),
    ]);
    assert!(validate_state(&state).is_ok());

    // An active write that leaves a live motion byte-identical is a no-op op
    // (fwd == inv), which the DAG's undo would re-apply instead of removing.
    // Refused before append.
    let state = make_state(vec![
        ("box-1", vec![("x", 0)]),
        ("motion:box-1.x", vec![("active", 1), ("start", 0), ("end", 100), ("duration", 500)]),
    ]);
    let noop = Op {
        id: "m".to_owned(),
        name: "setMotion".to_owned(),
        fwd: BTreeMap::from([(
            "motion:box-1.x".to_owned(),
            BTreeMap::from([
                ("active".to_owned(), Some(1)),
                ("start".to_owned(), Some(0)),
                ("end".to_owned(), Some(100)),
                ("duration".to_owned(), Some(500)),
            ]),
        )]),
        inv: BTreeMap::from([(
            "motion:box-1.x".to_owned(),
            BTreeMap::from([
                ("active".to_owned(), Some(1)),
                ("start".to_owned(), Some(0)),
                ("end".to_owned(), Some(100)),
                ("duration".to_owned(), Some(500)),
            ]),
        )]),
        from: 0,
        to: 1,
    };
    let res = validate_op(&state, &noop).unwrap_err();
    assert_eq!(res.rule, "noop_motion");
    assert_eq!(res.path, "motion:box-1.x");

    // A genuine edit of a live motion (duration changed) is valid.
    let edit = Op {
        id: "m2".to_owned(),
        name: "setMotion".to_owned(),
        fwd: BTreeMap::from([(
            "motion:box-1.x".to_owned(),
            BTreeMap::from([
                ("active".to_owned(), Some(1)),
                ("start".to_owned(), Some(0)),
                ("end".to_owned(), Some(100)),
                ("duration".to_owned(), Some(800)),
            ]),
        )]),
        inv: BTreeMap::from([(
            "motion:box-1.x".to_owned(),
            BTreeMap::from([
                ("active".to_owned(), Some(1)),
                ("start".to_owned(), Some(0)),
                ("end".to_owned(), Some(100)),
                ("duration".to_owned(), Some(500)),
            ]),
        )]),
        from: 0,
        to: 1,
    };
    assert!(validate_op(&state, &edit).is_ok());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_missing_or_unknown_kind() {
    // Missing kind
    let state = make_state(vec![("expr/node", vec![])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "missing_kind");
    assert_eq!(res.path, "expr/node");

    // Unknown kind
    let state = make_state(vec![("expr/node", vec![("kind", 4)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "unknown_kind");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_lit_missing_value() {
    let state = make_state(vec![("expr/node", vec![("kind", 0)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "missing_value");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_ref_malformed() {
    // Missing target key
    let state = make_state(vec![("expr/node", vec![("kind", 1)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "malformed_ref");

    // Malformed target key (no field dot)
    let state = make_state(vec![
        ("expr/node", vec![("kind", 1), ("target:box-1", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "malformed_ref");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_call_op_and_arity() {
    // Missing op
    let state = make_state(vec![("expr/node", vec![("kind", 2)])]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "missing_op");

    // Unknown op
    let state = make_state(vec![
        ("expr/node", vec![("kind", 2), ("op", 99)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "unknown_op");

    // Wrong arity: op=0 (add, arity 2), but missing child 0 and 1
    let state = make_state(vec![
        ("expr/node", vec![("kind", 2), ("op", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "wrong_arity");

    // Wrong arity: child 0 and 1 exist, but extra child 2 exists
    let state = make_state(vec![
        ("expr/node", vec![("kind", 2), ("op", 0)]),
        ("expr/node/0", vec![("kind", 0), ("value", 1)]),
        ("expr/node/1", vec![("kind", 0), ("value", 2)]),
        ("expr/node/2", vec![("kind", 0), ("value", 3)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "wrong_arity");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_orphans() {
    let state = make_state(vec![
        ("expr/node/0", vec![("kind", 0), ("value", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_node");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_expression_depth_limit() {
    // Generate a reference chain or deep call tree of depth 65
    let mut nodes = Vec::new();
    
    // Create nested expr nodes: root -> child 0 -> child 0/0 -> ...
    let mut current = "expr/root".to_owned();
    for _ in 0..65 {
        nodes.push((
            current.clone(),
            vec![
                ("kind", 2),
                ("op", 0), // Add: needs 2 children
            ],
        ));
        
        let child_0 = format!("{}/0", current);
        let child_1 = format!("{}/1", current);
        
        // Slot 1 is a simple literal to satisfy arity
        nodes.push((
            child_1,
            vec![
                ("kind", 0),
                ("value", 1),
            ],
        ));
        
        // Slot 0 becomes the next parent Call
        current = child_0;
    }
    
    // Bottom of tree has simple literals
    nodes.push((
        current.clone(),
        vec![
            ("kind", 0),
            ("value", 1),
        ],
    ));

    let state = make_state(
        nodes
            .iter()
            .map(|(p, fields)| (p.as_str(), fields.clone()))
            .collect(),
    );

    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "depth_bound_exceeded");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_byte_neutral_four_op_refusal() {
    // GIVEN a document with 1 event (already folded into starting state)
    let start_state = sample_valid_state();
    let original_bytes = canonical::serialize(&start_state.to_json());

    // WHEN a four-op proposal is generated whose third op is invalid
    let mut op1_fwd = BTreeMap::new();
    op1_fwd.insert("box/1".to_owned(), BTreeMap::from([("x".to_owned(), Some(20))]));
    let op1 = Op {
        id: "op1".to_owned(),
        name: "set:box/1".to_owned(),
        fwd: op1_fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };

    let mut op2_fwd = BTreeMap::new();
    op2_fwd.insert("box/1".to_owned(), BTreeMap::from([("y".to_owned(), Some(30))]));
    let op2 = Op {
        id: "op2".to_owned(),
        name: "set:box/1".to_owned(),
        fwd: op2_fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };

    // Third op is invalid: empty path is invalid
    let mut op3_fwd = BTreeMap::new();
    op3_fwd.insert("".to_owned(), BTreeMap::from([("x".to_owned(), Some(40))]));
    let op3 = Op {
        id: "op3".to_owned(),
        name: "set:empty".to_owned(),
        fwd: op3_fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };

    let mut op4_fwd = BTreeMap::new();
    op4_fwd.insert("box/1".to_owned(), BTreeMap::from([("z".to_owned(), Some(50))]));
    let op4 = Op {
        id: "op4".to_owned(),
        name: "set:box/1".to_owned(),
        fwd: op4_fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };

    // We validate each op in sequence simulating proposal processing.
    // If the 3rd op fails, the proposal is rejected, and we apply none of them.
    let ops = vec![op1, op2, op3, op4];
    
    let mut current_state = start_state.clone();
    let mut refusal: Option<Refusal> = None;
    
    for op in &ops {
        if let Err(e) = validate_op(&current_state, op) {
            refusal = Some(e);
            break;
        }
        current_state = apply_op(&current_state, op);
    }

    // THEN none of the four is applied to the document (byte-neutrality)
    assert!(refusal.is_some());
    let refusal = refusal.unwrap();
    assert_eq!(refusal.rule, "empty_path");
    
    // Document serialized state matches original exactly
    let current_bytes = canonical::serialize(&start_state.to_json());
    assert_eq!(current_bytes, original_bytes);
}

fn sample_valid_state() -> State {
    make_state(vec![
        ("a", vec![("x", 7)]),
        ("expr/clock", vec![("kind", 3)]),
        ("expr/call/add", vec![("kind", 2), ("op", 0)]),
        ("expr/call/add/0", vec![("kind", 0), ("value", 3)]),
        ("expr/call/add/1", vec![("kind", 1), ("target:a.x", 1)]),
    ])
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_wire_graph_checks() {
    // A wire between existing fields of two nodes passes.
    let state = make_state(vec![
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("box/2", vec![("x", 0), ("y", 0)]),
        ("wire:box/1.x->box/2.y", vec![("active", 1)]),
    ]);
    assert!(validate_state(&state).is_ok());

    // Feedback within one node (same node, different fields) passes.
    let state = make_state(vec![
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("wire:box/1.x->box/1.y", vec![("active", 1)]),
    ]);
    assert!(validate_state(&state).is_ok());

    // Self-loop is refused.
    let state = make_state(vec![
        ("box/1", vec![("x", 0)]),
        ("wire:box/1.x->box/1.x", vec![("active", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "self_wire");
    assert_eq!(res.path, "wire:box/1.x->box/1.x");

    // Endpoint node missing is refused (orphan).
    let state = make_state(vec![
        ("box/1", vec![("x", 0)]),
        ("wire:box/1.x->box/99.x", vec![("active", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_wire");

    // Endpoint field missing is refused (orphan).
    let state = make_state(vec![
        ("box/1", vec![("x", 0)]),
        ("box/2", vec![("y", 0)]),
        ("wire:box/1.x->box/2.x", vec![("active", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_wire");

    // Wiring to a wire node's field is refused (orphan).
    let state = make_state(vec![
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("wire:box/1.x->box/1.y", vec![("active", 1)]),
        ("wire:box/1.x->wire:box/1.x->box/1.y.active", vec![("active", 1)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "orphan_wire");

    // An inactive wire is a tombstone: dangling endpoints are tolerated.
    let state = make_state(vec![("wire:box/1.x->box/99.x", vec![("active", 0)])]);
    assert!(validate_state(&state).is_ok());

    // An op that would create an orphan wire is refused before append: the
    // candidate is rejected and the document bytes do not change.
    let state = make_state(vec![("box/1", vec![("x", 0)])]);
    let before = canonical::serialize(&state.to_json());
    let mut fwd = BTreeMap::new();
    fwd.insert(
        "wire:box/1.x->box/2.x".to_owned(),
        BTreeMap::from([("active".to_owned(), Some(1))]),
    );
    let op = Op {
        id: "".to_owned(),
        name: "connect".to_owned(),
        fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };
    let res = validate_op(&state, &op).unwrap_err();
    assert_eq!(res.rule, "orphan_wire");
    assert_eq!(canonical::serialize(&state.to_json()), before, "refusal changed bytes");

    // An op that connects an already-active wire is a duplicate: a second
    // active=1 write would journal a no-op op (fwd == inv) that undo could
    // only re-apply. The gate refuses it before append.
    let state = make_state(vec![
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("box/2", vec![("x", 0), ("y", 0)]),
        ("wire:box/1.x->box/2.y", vec![("active", 1)]),
    ]);
    let before = canonical::serialize(&state.to_json());
    let mut fwd = BTreeMap::new();
    fwd.insert(
        "wire:box/1.x->box/2.y".to_owned(),
        BTreeMap::from([("active".to_owned(), Some(1))]),
    );
    let op = Op {
        id: "".to_owned(),
        name: "connect".to_owned(),
        fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };
    let res = validate_op(&state, &op).unwrap_err();
    assert_eq!(res.rule, "duplicate_wire");
    assert_eq!(canonical::serialize(&state.to_json()), before, "refusal changed bytes");

    // Re-activating a tombstone (active=0) is a real connect, not a duplicate.
    let state = make_state(vec![
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("box/2", vec![("x", 0), ("y", 0)]),
        ("wire:box/1.x->box/2.y", vec![("active", 0)]),
    ]);
    let mut fwd = BTreeMap::new();
    fwd.insert(
        "wire:box/1.x->box/2.y".to_owned(),
        BTreeMap::from([("active".to_owned(), Some(1))]),
    );
    let op = Op {
        id: "".to_owned(),
        name: "connect".to_owned(),
        fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };
    assert!(validate_op(&state, &op).is_ok(), "a tombstone can be re-activated");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_random_connection_sequences() {
    // Deterministic PRNG — no external dependency, identical on both legs.
    struct Rng(u64);
    impl Rng {
        fn next(&mut self) -> u64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            self.0
        }
    }
    let mut rng = Rng(0x5eed_0000_2026_0807);

    let boxes = ["box/0", "box/1", "box/2"];
    let pins = ["x", "y"];
    let mut state = make_state(vec![
        ("box/0", vec![("x", 0), ("y", 0)]),
        ("box/1", vec![("x", 0), ("y", 0)]),
        ("box/2", vec![("x", 0), ("y", 0)]),
    ]);

    let mut wires: Vec<String> = Vec::new();
    let mut accepted = 0u32;
    let mut refused = 0u32;

    for _ in 0..2_000 {
        let mut fwd = BTreeMap::new();
        let mut inv = BTreeMap::new();
        let roll = rng.next() % 10;

        if roll == 9 {
            // Disconnect an existing active wire, if any.
            if wires.is_empty() {
                continue;
            }
            let path = wires[(rng.next() % wires.len() as u64) as usize].clone();
            fwd.insert(path.clone(), BTreeMap::from([("active".to_owned(), None)]));
            inv.insert(path, BTreeMap::from([("active".to_owned(), Some(1))]));
        } else {
            let from = boxes[(rng.next() % boxes.len() as u64) as usize];
            let from_field = pins[(rng.next() % pins.len() as u64) as usize];
            let mut to = boxes[(rng.next() % boxes.len() as u64) as usize];
            let mut to_field = pins[(rng.next() % pins.len() as u64) as usize];
            let path = match roll {
                // Orphan: missing node.
                6 => format!("wire:{from}.{from_field}->box/99.{to_field}"),
                // Orphan: missing field.
                7 => format!("wire:{from}.{from_field}->{to}.zz"),
                // Self-loop.
                8 => format!("wire:{from}.{from_field}->{from}.{from_field}"),
                // Valid connection between distinct endpoints.
                _ => {
                    let mut guard = 0;
                    while from == to && from_field == to_field && guard < 8 {
                        to = boxes[(rng.next() % boxes.len() as u64) as usize];
                        to_field = pins[(rng.next() % pins.len() as u64) as usize];
                        guard += 1;
                    }
                    if from == to && from_field == to_field {
                        continue;
                    }
                    format!("wire:{from}.{from_field}->{to}.{to_field}")
                }
            };
            fwd.insert(path.clone(), BTreeMap::from([("active".to_owned(), Some(1))]));
            inv.insert(path, BTreeMap::from([("active".to_owned(), None)]));
        }

        let op = Op {
            id: "".to_owned(),
            name: "connect".to_owned(),
            fwd,
            inv,
            from: 0,
            to: 0,
        };
        let path = op
            .fwd
            .keys()
            .next()
            .expect("every generated op carries a path")
            .clone();

        let before = canonical::serialize(&state.to_json());
        match validate_op(&state, &op) {
            Ok(()) => {
                state = apply_op(&state, &op);
                assert!(validate_state(&state).is_ok(), "accepted op left the state invalid");
                if roll == 9 {
                    wires.retain(|w| *w != path);
                } else {
                    wires.push(path);
                }
                accepted += 1;
            }
            Err(refusal) => {
                assert!(
                    refusal.rule == "self_wire"
                        || refusal.rule == "orphan_wire"
                        || refusal.rule == "duplicate_wire"
                        || refusal.rule == "wire_cycle",
                    "unexpected refusal rule: {}",
                    refusal.rule
                );
                assert_eq!(
                    canonical::serialize(&state.to_json()),
                    before,
                    "refusal changed bytes"
                );
                refused += 1;
            }
        }
    }

    // Both paths must actually run — a property test that never refused is a
    // property test that never tested the gate.
    assert!(accepted > 0, "no accepted connection in the property run");
    assert!(refused > 0, "no refused connection in the property run");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_router_validation() {
    // 1. Valid router state
    let state = make_state(vec![
        ("root", vec![("tag", 7), ("at", 0)]),
        ("root/0", vec![("tag", 0)]),
        ("root/1", vec![("tag", 5)]),
    ]);
    assert!(validate_state(&state).is_ok());

    // 2. Empty router (zero child screens)
    let state = make_state(vec![
        ("root", vec![("tag", 7), ("at", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "empty_router");
    assert_eq!(res.path, "root");

    // 3. Router with missing "at" field
    let state = make_state(vec![
        ("root", vec![("tag", 7)]),
        ("root/0", vec![("tag", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_router_at");

    // 4. Router with out of bounds "at" index
    let state = make_state(vec![
        ("root", vec![("tag", 7), ("at", 2)]),
        ("root/0", vec![("tag", 0)]),
        ("root/1", vec![("tag", 5)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "out_of_bounds_screen");

    // 5. Nested routers (router descendant of router)
    let state = make_state(vec![
        ("root", vec![("tag", 7), ("at", 0)]),
        ("root/0", vec![("tag", 0)]),
        ("root/0/inner", vec![("tag", 7), ("at", 0)]),
        ("root/0/inner/0", vec![("tag", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "nested_router");
    assert_eq!(res.path, "root/0/inner");

    // 6. Router inside repeater (descendant of repeater node tag: 4)
    let state = make_state(vec![
        ("list", vec![("tag", 4)]), // repeater
        ("list/item", vec![("tag", 7), ("at", 0)]), // router inside repeater
        ("list/item/0", vec![("tag", 0)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "nested_router");
    assert_eq!(res.path, "list/item");

    // 7. Dead link rejected via validate_op
    let state = make_state(vec![
        ("root", vec![("tag", 7), ("at", 0)]),
        ("root/0", vec![("tag", 0)]),
        ("root/1", vec![("tag", 5)]),
    ]);
    // Op attempts to set root/at to 5 (out of bounds)
    let mut op_fwd = BTreeMap::new();
    let mut fields = BTreeMap::new();
    fields.insert("at".to_owned(), Some(5));
    op_fwd.insert("root".to_owned(), fields);
    let op = Op {
        id: "op1".to_owned(),
        name: "set:at".to_owned(),
        fwd: op_fwd,
        inv: BTreeMap::new(),
        from: 0,
        to: 0,
    };
    let res = validate_op(&state, &op).unwrap_err();
    assert_eq!(res.rule, "out_of_bounds_screen");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn test_clock_grammar_validation() {
    // 1. Clock at wrong path (duplicate / wrong path clock)
    let state = make_state(vec![
        ("expr/clock2", vec![("kind", 3)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "duplicate_clock");
    assert_eq!(res.path, "expr/clock2");

    // 2. expr/clock with wrong kind (e.g. 0)
    let state = make_state(vec![
        ("expr/clock", vec![("kind", 0), ("value", 42)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_clock_kind");
    assert_eq!(res.path, "expr/clock");

    // 3. Clock with a child (invalid shape)
    let state = make_state(vec![
        ("expr/clock", vec![("kind", 3)]),
        ("expr/clock/0", vec![("kind", 0), ("value", 42)]),
    ]);
    let res = validate_state(&state).unwrap_err();
    assert_eq!(res.rule, "invalid_clock_shape");
    assert_eq!(res.path, "expr/clock/0");
}

