//! removal (openspec/changes/removal) — the delete verb in the event format.
//!
//! Fold deletes, the parse law holds in both directions, coalesce journals
//! removals as reversible ops, and the grammar gate refuses structural breaks
//! by name. Every test here runs on both legs (native `cargo test` and
//! `wasm-pack test --node`) from this one file.

use valoric_core::{Kind, Log, Payload, Writer, apply_op, coalesce, fold, invert, parse_log, serialize_log, validate_op};

fn log_with_box() -> Log {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    log.append(2000, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    log
}

// ---------------------------------------------------------------------------
// The fold deletes (spec R2)
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_remove_deletes_the_named_fields_and_the_node_left_empty_vanishes() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1").absent("x").absent("y").absent("w").absent("h"));

    let state = fold(log.events());
    assert_eq!(state.len(), 0, "a node with no fields left is absent");
    assert_eq!(state.field("box/1", "x"), None);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_partial_remove_leaves_the_other_fields() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1").absent("x"));

    let state = fold(log.events());
    assert_eq!(state.field("box/1", "x"), None, "the removed field is gone");
    assert_eq!(state.field("box/1", "y"), Some(20), "an untouched field survives");
    assert_eq!(state.field("box/1", "w"), Some(160));
    assert_eq!(state.len(), 1, "the node survives while it has fields");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn an_empty_map_remove_deletes_the_whole_node() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1"));

    let state = fold(log.events());
    assert_eq!(state.len(), 0, "the whole node is gone regardless of its fields");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn removing_an_absent_field_is_a_noop() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Remove, Payload::at("box/9").absent("x"));

    let state = fold(log.events());
    assert_eq!(state.len(), 0, "deleting nothing changes nothing");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_remove_can_be_written_back_by_a_later_set() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1").absent("x"));
    log.append(4000, Writer::Golem, Kind::Set, Payload::at("box/1").with("x", 42));

    let state = fold(log.events());
    assert_eq!(state.field("box/1", "x"), Some(42), "a set after a remove writes the field");
}

// ---------------------------------------------------------------------------
// The parse law (spec R1.3)
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_set_with_a_null_value_is_malformed() {
    let mut log = Log::new();
    log.append(1, Writer::Human, Kind::Set, Payload::at("a").with("x", 1));
    let bytes = serialize_log(log.events());
    let bad = bytes.replace(r#""x":1"#, r#""x":null"#);

    let parsed = parse_log(&bad);
    assert_eq!(parsed.len(), 0, "a set with a null is refused — one spelling per fact");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_remove_with_an_integer_value_is_malformed() {
    let mut log = Log::new();
    log.append(1, Writer::Human, Kind::Remove, Payload::at("a").absent("x"));
    let bytes = serialize_log(log.events());
    let bad = bytes.replace(r#""x":null"#, r#""x":1"#);

    let parsed = parse_log(&bad);
    assert_eq!(parsed.len(), 0, "a remove with an integer is refused");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_remove_round_trips_byte_identically() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Remove, Payload::at("box/1").absent("x").absent("y"));
    log.append(2000, Writer::Golem, Kind::Remove, Payload::at("box/2"));
    let bytes = serialize_log(log.events());

    let reparsed = parse_log(&bytes);
    assert_eq!(serialize_log(&reparsed), bytes, "parse → serialize is the identity on remove bytes");
    assert_eq!(reparsed.len(), 2);
}

// ---------------------------------------------------------------------------
// Coalesce journals removals as reversible ops (spec R3)
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_standalone_remove_coalesces_to_remove_op_with_null_fwd_and_old_inv() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1").absent("x"));

    let ops = coalesce(log.events());
    let remove_ops: Vec<_> = ops.iter().filter(|op| op.name.starts_with("remove:")).collect();
    assert_eq!(remove_ops.len(), 1, "the remove group becomes its own op");
    let op = remove_ops[0];
    assert_eq!(op.name, "remove:box/1");

    let fwd = op.fwd.get("box/1").expect("fwd touches box/1");
    assert_eq!(fwd.get("x").copied().flatten(), None, "fwd carries the absence");
    let inv = op.inv.get("box/1").expect("inv touches box/1");
    assert_eq!(inv.get("x").copied().flatten(), Some(10), "inv holds the derived old value");

    // apply-then-invert is identity across the removal.
    let state = fold(log.events());
    let undone = apply_op(&state, &invert(op));
    assert_eq!(undone.field("box/1", "x"), Some(10), "undo of a remove re-sets the old value");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_whole_node_remove_marks_every_field_modified() {
    let mut log = log_with_box();
    log.append(3000, Writer::Human, Kind::Remove, Payload::at("box/1"));

    let ops = coalesce(log.events());
    let op = ops.iter().find(|op| op.name == "remove:box/1").expect("the whole-node remove is an op");
    let fwd = op.fwd.get("box/1").expect("fwd touches box/1");
    for key in ["x", "y", "w", "h"] {
        assert_eq!(fwd.get(key).copied().flatten(), None, "{key} is absent in fwd");
    }
    let inv = op.inv.get("box/1").expect("inv touches box/1");
    assert_eq!(inv.get("h").copied().flatten(), Some(90), "every old value is derivable");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn removes_inside_a_gesture_belong_to_the_gesture_op() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 5));
    log.append(1020, Writer::Human, Kind::Remove, Payload::at("box/1").absent("y"));
    log.append(1030, Writer::Human, Kind::MarkClose, Payload::at("box/1"));

    let ops = coalesce(log.events());
    assert_eq!(ops.len(), 1, "the gesture is one op");
    assert_eq!(ops[0].name, "gesture:box/1");
    let fwd = ops[0].fwd.get("box/1").expect("fwd touches box/1");
    assert_eq!(fwd.get("x").copied().flatten(), Some(5));
    assert_eq!(fwd.get("y").copied().flatten(), None, "the remove rides inside the gesture");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn set_and_remove_in_one_group_coalesce_to_one_op() {
    let mut log = Log::new();
    log.append(3000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 77).with("y", 20));
    log.append(3005, Writer::Human, Kind::Remove, Payload::at("box/1").absent("y"));

    let ops = coalesce(log.events());
    let ops: Vec<_> = ops.iter().filter(|op| op.name.starts_with("set:") || op.name.starts_with("remove:")).collect();
    assert_eq!(ops.len(), 1, "same writer, same path, under 12ms — one op");
    let fwd = ops[0].fwd.get("box/1").expect("fwd touches box/1");
    assert_eq!(fwd.get("x").copied().flatten(), Some(77));
    assert_eq!(fwd.get("y").copied().flatten(), None);
}

// ---------------------------------------------------------------------------
// The grammar gate (spec R3.5) — removal is gated by candidate-state
// validation, not by a special rule.
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn removing_an_expression_root_is_refused_by_orphan_node() {
    // expr/e1 is a Call with a child at expr/e1/0. Removing the root orphans
    // the child — the grammar refuses by name.
    let mut log = Log::new();
    log.append(1000, Writer::Golem, Kind::Set, Payload::at("expr/e1").with("kind", 2).with("op", 0));
    log.append(2000, Writer::Golem, Kind::Set, Payload::at("expr/e1/0").with("kind", 0).with("value", 7));
    let state = fold(log.events());

    let mut op_fwd = std::collections::BTreeMap::new();
    let mut fields = std::collections::BTreeMap::new();
    fields.insert("kind".to_owned(), None);
    fields.insert("op".to_owned(), None);
    op_fwd.insert("expr/e1".to_owned(), fields);
    let op = valoric_core::Op {
        id: String::new(),
        name: "remove:expr/e1".to_owned(),
        fwd: op_fwd,
        inv: std::collections::BTreeMap::new(),
        from: 0,
        to: 0,
    };

    let refusal = validate_op(&state, &op);
    assert!(refusal.is_err(), "a removal that orphans a subtree is refused");
    let refusal = refusal.unwrap_err();
    assert_eq!(refusal.rule, "orphan_node", "the refusal names the rule");
    assert_eq!(refusal.path, "expr/e1/0", "the refusal names the orphan");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn removing_an_ordinary_node_passes_the_gate() {
    let state = fold(log_with_box().events());

    let mut op_fwd = std::collections::BTreeMap::new();
    let mut fields = std::collections::BTreeMap::new();
    fields.insert("x".to_owned(), None);
    op_fwd.insert("box/1".to_owned(), fields);
    let op = valoric_core::Op {
        id: String::new(),
        name: "remove:box/1".to_owned(),
        fwd: op_fwd,
        inv: std::collections::BTreeMap::new(),
        from: 0,
        to: 0,
    };

    assert_eq!(validate_op(&state, &op), Ok(()), "a plain removal is not special-cased");
}
