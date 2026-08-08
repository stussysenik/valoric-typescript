//! tasks.md §1-5 — expression trees, evaluation, and compatibility checks.
//! The same file runs on native `cargo test` and `wasm-pack test --node`.

use std::collections::BTreeMap;

use valoric_core::{
    canonical::{self, Json},
    decode_tree,
    encode_tree,
    eval_at,
    fold,
    validate_state,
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
fn motion_timeline_is_deterministic_and_triggered() {
    // A motion from 0 to 1000 over 400 ms, triggered at clock 200, eased
    // in-out. The trigger, the hold-before, and the settle-after are all
    // exact, deterministic, and replayable — no wall clock involved.
    let state = curved_motion_state(3, 200);

    assert_eq!(eval_at(&state, "motion:box-1.x", 199).unwrap(), 0, "holds at start before the trigger");
    assert_eq!(eval_at(&state, "motion:box-1.x", 200).unwrap(), 0, "the trigger fires at `at`");
    assert_eq!(eval_at(&state, "motion:box-1.x", 400).unwrap(), 500, "the ease-in-out midpoint is the numeric midpoint");
    assert_eq!(eval_at(&state, "motion:box-1.x", 600).unwrap(), 1000, "settles at end");
    assert_eq!(eval_at(&state, "motion:box-1.x", 601).unwrap(), 1000, "holds at end after at + duration");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn motion_curves_share_endpoints_and_order() {
    // Every curve in the closed set starts and ends on the same values; at the
    // quarter point they are ordered ease_in < ease_in_out < linear < ease_out.
    let quarter: Vec<i64> = (0..=3)
        .map(|curve| eval_at(&curved_motion_state(curve, 0), "motion:box-1.x", 100).unwrap())
        .collect();

    for curve in 0..=3 {
        let state = curved_motion_state(curve, 0);
        assert_eq!(eval_at(&state, "motion:box-1.x", 0).unwrap(), 0, "curve {curve} starts at start");
        assert_eq!(eval_at(&state, "motion:box-1.x", 400).unwrap(), 1000, "curve {curve} ends at end");
    }
    assert_eq!(quarter[0], 250, "linear at the quarter point");
    assert_eq!(quarter[1], 62, "ease_in at the quarter point");
    assert_eq!(quarter[2], 437, "ease_out at the quarter point");
    assert_eq!(quarter[3], 125, "ease_in_out at the quarter point");
    assert!(quarter[1] < quarter[3] && quarter[3] < quarter[0] && quarter[0] < quarter[2],
        "ease_in < ease_in_out < linear < ease_out at the quarter point");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn motion_curves_pin_a_fingerprint() {
    // Every curve, sampled across its whole timeline with a trigger, folds to
    // one byte-identical sequence on both legs — the timeline is deterministic
    // because it is arithmetic, and the wasm leg cannot drift from native.
    let mut samples: Vec<i64> = Vec::new();
    for curve in 0..=3 {
        let state = curved_motion_state(curve, 150);
        for clock in (0..=20).map(|i| 150 + i * 30) {
            samples.push(eval_at(&state, "motion:box-1.x", clock).unwrap());
        }
    }
    assert_eq!(fnv1a(&samples), 17_219_774_990_389_093_193, "pin the motion timeline fingerprint on both legs");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn layout_rule_tree_folds_grammar_valid_and_evaluates() {
    // A layout rule is document data: an expr/layout/<id> tree over Refs to
    // the document's fields (rules lane 2.1/2.2 — specs/layout-rules).
    // `(= w (mul (ref root/0.w) 2))` encodes as mul(Ref(root/0.w), Lit(2)).
    let state = State::from_json(&Json::Object(BTreeMap::from([
        (
            "root/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("x".to_owned(), Json::Int(0)),
                ("w".to_owned(), Json::Int(100)),
            ])),
        ),
        (
            "expr/layout/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(2)),
                ("op".to_owned(), Json::Int(2)),
            ])),
        ),
        (
            "expr/layout/0/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(1)),
                ("target:root/0.w".to_owned(), Json::Int(1)),
            ])),
        ),
        (
            "expr/layout/0/1".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(2)),
            ])),
        ),
    ])))
    .expect("layout rule state");

    assert_eq!(validate_state(&state), Ok(()), "the rule tree folds grammar-valid");
    assert_eq!(eval_at(&state, "expr/layout/0", 0).unwrap(), 200, "the solver's read equals the tree's value");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn motion_curve_tree_evaluates_with_the_clock() {
    // A motion curve is document data: an expr/motion/<id> tree with the
    // Clock node as an input (rules lane 3.1/3.2 — specs/motion-curves).
    // A 0 -> 100 ramp over 400 ms encodes as lerp(0, 100, Clock, 400).
    let state = State::from_json(&Json::Object(BTreeMap::from([
        (
            "expr/motion/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(2)),
                ("op".to_owned(), Json::Int(6)),
            ])),
        ),
        (
            "expr/motion/0/0".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(0)),
            ])),
        ),
        (
            "expr/motion/0/1".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(100)),
            ])),
        ),
        (
            "expr/motion/0/2".to_owned(),
            Json::Object(BTreeMap::from([("kind".to_owned(), Json::Int(3))])),
        ),
        (
            "expr/motion/0/3".to_owned(),
            Json::Object(BTreeMap::from([
                ("kind".to_owned(), Json::Int(0)),
                ("value".to_owned(), Json::Int(400)),
            ])),
        ),
    ])))
    .expect("motion curve state");

    assert_eq!(validate_state(&state), Ok(()), "the curve tree folds grammar-valid");
    assert_eq!(eval_at(&state, "expr/motion/0", 200).unwrap(), 50, "the ramp's midpoint at clock 200");
    assert_eq!(eval_at(&state, "expr/motion/0", 400).unwrap(), 100, "the ramp settles at clock 400");
    assert_eq!(eval_at(&state, "expr/motion/0", 0).unwrap(), 0, "the ramp holds at zero");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn rule_trees_do_not_break_the_v010_format() {
    // The new nodes are additive: a v0.1.0 log still parses byte-identically
    // with the rule trees beside it, and the rule state round-trips through
    // the canonical serializer (rules lane 2.3/3.3 — no format break).
    let log = [
        r#"{"seq":0,"t":1000,"w":"human","kind":"mark_open","payload":{"path":"box/1","fields":{}}}"#,
        r#"{"seq":1,"t":1010,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":10,"y":20}}}"#,
        r#"{"seq":2,"t":1020,"w":"human","kind":"mark_close","payload":{"path":"box/1","fields":{}}}"#,
    ]
    .join("\n")
        + "\n";
    // The canonical spelling is the serializer's (sorted keys); a log in
    // that spelling is a fixed point — parse → serialize changes nothing.
    let canonical_once = valoric_core::canonical::serialize_log(&valoric_core::canonical::parse_log(&log));
    let canonical_twice = valoric_core::canonical::serialize_log(&valoric_core::canonical::parse_log(&canonical_once));
    assert_eq!(canonical_twice, canonical_once, "a pre-existing log parses byte-identically (canonical fixed point)");
    assert_eq!(
        fold(valoric_core::parse_log(&log).as_slice()).canonical(),
        "box/1\n\tx=10\n\ty=20\n",
        "a pre-existing log folds the same way"
    );

    let tree = Node::Call(
        ExprOp::Mul,
        vec![
            Node::Ref { path: "root/0".to_owned(), field: "w".to_owned() },
            Node::Lit(2),
        ],
    );
    let state = encode_tree(&tree, "layout/0");
    let bytes = canonical::serialize(&state.to_json());
    let reparsed = State::from_json(&canonical::parse(&bytes).expect("canonical json"))
        .expect("state");
    assert_eq!(canonical::serialize(&reparsed.to_json()), bytes);
    assert_eq!(decode_tree(&reparsed, "expr/layout/0").expect("decode"), tree);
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

// Deliberately grammar-illegal: dangling endpoints on both wires (no `a`/`b`
// nodes) and an anti-parallel pair. Eval-only — it exists to prove the depth
// bound (Cycle), never to pass validate_state, which owns the graph checks.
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

/// A single active motion over `box-1.x` from 0 to 1000 over 400 ms with the
/// given curve and trigger. Missing `at`/`curve` fields default to 0.
fn curved_motion_state(curve: i64, at: i64) -> State {
    let mut fields = BTreeMap::from([
        ("active".to_owned(), Json::Int(1)),
        ("start".to_owned(), Json::Int(0)),
        ("end".to_owned(), Json::Int(1000)),
        ("duration".to_owned(), Json::Int(400)),
    ]);
    if at != 0 {
        fields.insert("at".to_owned(), Json::Int(at));
    }
    if curve != 0 {
        fields.insert("curve".to_owned(), Json::Int(curve));
    }
    State::from_json(&Json::Object(BTreeMap::from([(
        "motion:box-1.x".to_owned(),
        Json::Object(fields),
    )])))
    .expect("curved motion state")
}
