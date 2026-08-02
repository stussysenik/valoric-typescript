//! tasks.md §1-5 — expression trees, evaluation, and compatibility checks.
//! The same file runs on native `cargo test` and `wasm-pack test --node`.

use std::collections::BTreeMap;

use valoric_core::{
    canonical::{self, Json},
    decode_tree,
    encode_tree,
    eval_at,
    fold,
    ExprOp,
    Node,
    State,
};

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn expression_tree_round_trips_byte_identically() {
    let tree = Node::Call(
        ExprOp::Lerp,
        vec![
            Node::Lit(10),
            Node::Ref { path: "a".to_owned(), field: "x".to_owned() },
            Node::Clock,
            Node::Lit(500),
        ],
    );
    let state = encode_tree(&tree, "root");
    let bytes = canonical::serialize(&state.to_json());
    let reparsed = State::from_json(&canonical::parse(&bytes).expect("canonical json"))
        .expect("state");

    assert_eq!(canonical::serialize(&reparsed.to_json()), bytes);
    assert_eq!(decode_tree(&reparsed, "expr/root").expect("decode"), tree);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn v010_log_still_folds_the_same_way() {
    let log = [
        r#"{"seq":0,"t":1000,"w":"human","kind":"mark_open","payload":{"path":"box/1","fields":{}}}"#,
        r#"{"seq":1,"t":1010,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":10,"y":20}}}"#,
        r#"{"seq":2,"t":1020,"w":"human","kind":"mark_close","payload":{"path":"box/1","fields":{}}}"#,
    ]
    .join("\n")
        + "\n";

    assert_eq!(fold(valoric_core::parse_log(&log).as_slice()).canonical(), "box/1\n\tx=10\n\ty=20\n");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn eval_is_total_and_matches_the_closed_node_set() {
    let state = sample_state();

    assert_eq!(eval_at(&state, "expr/lit", 0).unwrap(), 7);
    assert_eq!(eval_at(&state, "expr/ref", 0).unwrap(), 7);
    assert_eq!(eval_at(&state, "expr/call/add", 0).unwrap(), 10);
    assert_eq!(eval_at(&state, "expr/call/div", 0).unwrap(), -3);
    assert_eq!(eval_at(&state, "expr/clock", 41).unwrap(), 41);
    assert_eq!(eval_at(&state, "motion:box-1.x", 0).unwrap(), 0);
    assert_eq!(eval_at(&state, "motion:box-1.x", 1000).unwrap(), 100);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn cycles_and_unknown_nodes_return_named_errors() {
    let state = sample_cycle_state();

    let cycle = eval_at(&state, "wire:a.x->b.x", 0).unwrap_err();
    assert!(matches!(cycle, valoric_core::EvalError::Cycle { .. }));

    let unknown = eval_at(&state, "expr/unknown", 0).unwrap_err();
    assert!(matches!(unknown, valoric_core::EvalError::UnknownKind { .. }));
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn both_legs_assert_the_same_fingerprint() {
    let state = sample_state();
    let results = [
        eval_at(&state, "expr/lit", 0).unwrap(),
        eval_at(&state, "expr/ref", 0).unwrap(),
        eval_at(&state, "expr/call/add", 0).unwrap(),
        eval_at(&state, "expr/call/div", 0).unwrap(),
        eval_at(&state, "expr/clock", 1000).unwrap(),
        eval_at(&state, "motion:box-1.x", 1000).unwrap(),
    ];

    assert_eq!(fnv1a(&results), 9_482_406_328_025_323_672);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn core_src_contains_no_system_clock_calls() {
    let sources = [
        include_str!("../src/lib.rs"),
        include_str!("../src/event.rs"),
        include_str!("../src/expr.rs"),
        include_str!("../src/fold.rs"),
        include_str!("../src/history.rs"),
        include_str!("../src/log.rs"),
        include_str!("../src/op.rs"),
        include_str!("../src/analysis.rs"),
        include_str!("../src/wasm.rs"),
    ];
    let needles = [
        "SystemTime::now",
        "Instant::now",
        "Utc::now",
        "Local::now",
        "OffsetDateTime::now_utc",
        "std::time::SystemTime",
        "std::time::Instant",
    ];

    for source in sources {
        for needle in needles {
            assert!(!source.contains(needle), "found system clock call: {needle}");
        }
    }
}

fn sample_state() -> State {
    State::from_json(&Json::Object(BTreeMap::from([
        (
            "a".to_owned(),
            Json::Object(BTreeMap::from([("x".to_owned(), Json::Int(7))])),
        ),
        (
            "expr/clock".to_owned(),
            Json::Object(BTreeMap::from([("kind".to_owned(), Json::Int(3))])),
        ),
        (
            "expr/call/add".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(2)),
                ("op".to_owned(), Json::Int(0)),
            ])),
        ),
        (
            "expr/call/add/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(3)),
            ])),
        ),
        (
            "expr/call/add/1".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(1)),
                ("target:a.x".to_owned(), Json::Int(1)),
            ])),
        ),
        (
            "expr/call/div".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(2)),
                ("op".to_owned(), Json::Int(3)),
            ])),
        ),
        (
            "expr/call/div/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(-7)),
            ])),
        ),
        (
            "expr/call/div/1".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(2)),
            ])),
        ),
        (
            "expr/lit".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(7)),
            ])),
        ),
        (
            "expr/ref".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(1)),
                ("target:a.x".to_owned(), Json::Int(1)),
            ])),
        ),
        (
            "motion:box-1.x".to_owned(),
            Json::Object(BTreeMap::from([
                ("active".to_owned(), Json::Int(1)),
                ("duration".to_owned(), Json::Int(500)),
                ("end".to_owned(), Json::Int(100)),
                ("start".to_owned(), Json::Int(0)),
            ])),
        ),
    ])))
    .expect("sample state")
}

fn sample_cycle_state() -> State {
    State::from_json(&Json::Object(BTreeMap::from([
        (
            "expr/unknown".to_owned(),
            Json::Object(BTreeMap::from([("kind".to_owned(), Json::Int(9))])),
        ),
        (
            "wire:a.x->b.x".to_owned(),
            Json::Object(BTreeMap::from([
                ("active".to_owned(), Json::Int(1)),
            ])),
        ),
        (
            "wire:b.x->a.x".to_owned(),
            Json::Object(BTreeMap::from([
                ("active".to_owned(), Json::Int(1)),
            ])),
        ),
    ])))
    .expect("cycle state")
}

fn fnv1a(values: &[i64]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for value in values {
        for byte in value.to_le_bytes() {
            hash ^= u64::from(byte);
            hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
        }
    }
    hash
}
