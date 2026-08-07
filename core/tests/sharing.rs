//! tasks.md §3.3 — structural sharing, proven, not asserted.
//!
//! Two claims, both mechanical:
//! 1. Deriving a state from another state shares untouched nodes: after
//!    `apply_op` or `fold_from`, an untouched node is the SAME allocation
//!    (`State::node_sharing` rises to 2 — two handles, one map). Copy-on-write
//!    clones only the touched node.
//! 2. The incremental fold is the law: `fold_from(fold(prefix), suffix)` is
//!    byte-identical to `fold(prefix + suffix)`.

use valoric_core::{Event, Kind, Payload, State, Writer, apply_op, fold, fold_from};
use valoric_core::op::{Op, coalesce};

/// Build a dense log of `count` gestures, each setting two fields on its own path.
fn dense_log(count: usize) -> Vec<Event> {
    let mut events = Vec::new();
    for i in 0..count {
        let path = format!("node/{i}");
        events.push(Event {
            seq: events.len() as u64,
            t: 1000 + events.len() as u64,
            w: Writer::Human,
            kind: Kind::MarkOpen,
            payload: Payload::at(&path),
        });
        events.push(Event {
            seq: events.len() as u64,
            t: 1000 + events.len() as u64,
            w: Writer::Human,
            kind: Kind::Set,
            payload: Payload::at(&path).with("x", i as i64).with("y", i as i64),
        });
        events.push(Event {
            seq: events.len() as u64,
            t: 1000 + events.len() as u64,
            w: Writer::Human,
            kind: Kind::MarkClose,
            payload: Payload::at(&path),
        });
    }
    events
}

/// The op that the first gesture coalesces into: touches only `node/0`.
fn first_gesture_op() -> Op {
    let events = dense_log(2);
    let ops = coalesce(&events[0..3]);
    assert_eq!(ops.len(), 1, "one gesture, one op");
    ops.into_iter().next().expect("one op")
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn apply_op_shares_untouched_nodes_and_clones_touched() {
    let events = dense_log(4);
    let state = fold(&events);
    let next = apply_op(&state, &first_gesture_op());

    assert_eq!(
        next.node_sharing("node/1"),
        Some(2),
        "an untouched node must be shared between the two states, not copied"
    );
    assert_eq!(
        state.node_sharing("node/0"),
        Some(1),
        "after the touch, the old node map is owned only by the old state"
    );

    // The byte law still holds: the op applied to the empty state is the
    // same state the gesture folds to.
    let same = fold(&events[0..3]);
    assert_eq!(
        apply_op(&State::default(), &first_gesture_op()).canonical(),
        same.canonical(),
        "apply_op(empty, gesture-op) == fold(gesture)"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn fold_from_is_the_law() {
    let events = dense_log(10);
    let (prefix, suffix) = events.split_at(21);
    let from_scratch = fold(&events);
    let incremental = fold_from(&fold(prefix), suffix);
    assert_eq!(
        incremental.canonical(),
        from_scratch.canonical(),
        "fold_from(fold(prefix), suffix) must be byte-identical to fold(prefix + suffix)"
    );
    assert_eq!(incremental, from_scratch, "and equal as states");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn fold_from_shares_untouched_nodes() {
    let events = dense_log(4);
    let (prefix, suffix) = events.split_at(9);
    let prev = fold(prefix);
    let next = fold_from(&prev, suffix);

    assert_eq!(
        next.node_sharing("node/1"),
        Some(2),
        "untouched nodes must be shared across the incremental fold"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn fold_from_removal_is_the_law() {
    let mut events = dense_log(4);
    // A removal of node/1's fields, journaled after the gestures.
    events.push(Event {
        seq: events.len() as u64,
        t: 2000,
        w: Writer::Human,
        kind: Kind::Remove,
        payload: Payload::at("node/1").absent("x"),
    });

    let (prefix, suffix) = events.split_at(events.len() - 1);
    let from_scratch = fold(&events);
    let incremental = fold_from(&fold(prefix), suffix);
    assert_eq!(
        incremental.canonical(),
        from_scratch.canonical(),
        "removals must compose with the incremental law too"
    );
}

/// The clone itself is the sharing primitive: cloning a big state must not
/// copy every field map.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn clone_shares_everything() {
    let state = fold(&dense_log(100));
    let clone = state.clone();
    assert_eq!(
        clone.node_sharing("node/50"),
        Some(2),
        "a clone must share every node, not copy it"
    );
    assert_eq!(clone, state, "and the clone is equal");
}

/// State exposes no way to mutate a shared node: the fold's writer is the only
/// one that writes, and it goes through `Rc::make_mut`. This test pins that the
/// public read API still holds after the representation change.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn read_api_survives() {
    let state = fold(&dense_log(2));
    assert_eq!(state.field("node/0", "x"), Some(0));
    assert_eq!(state.field("node/0", "nope"), None);
    assert_eq!(state.node("nope"), None);
    let json = state.to_json();
    let back = State::from_json(&json).expect("round trip");
    assert_eq!(back, state);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn ten_thousand_derivations_share_not_copy() {
    // Each derivation touches node/0 only; node/99 must stay the same
    // allocation through all 10k of them.
    let events = dense_log(100);
    let base = fold(&events);
    let op = first_gesture_op();
    let mut current = base.clone();
    for _ in 0..10_000 {
        current = apply_op(&current, &op);
    }
    assert_eq!(
        base.node_sharing("node/99"),
        Some(2),
        "10k derivations share, not copy"
    );
    assert_eq!(current.field("node/0", "x"), Some(0));
    assert_eq!(current.canonical(), fold(&events).canonical());
}
