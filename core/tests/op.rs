//! tasks.md §4.3 & §5.2 — Coalescing and Op property tests.
//! Verified on both native and WASM legs.

use valoric_core::{Kind, Log, Payload, Writer, coalesce, apply_op, invert, fold};
use std::collections::BTreeMap;

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn drag_scenario_coalesces_to_one_op() {
    let mut log = Log::new();
    
    // 32 events: 1 MarkOpen, 30 Sets, 1 MarkClose
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    for i in 0..30 {
        log.append(
            1001 + i,
            Writer::Human,
            Kind::Set,
            Payload::at("box/1").with("x", (i + 1) as i64).with("y", ((i + 1) * 2) as i64)
        );
    }
    log.append(1031, Writer::Human, Kind::MarkClose, Payload::at("box/1"));

    let ops = coalesce(log.events());
    assert_eq!(ops.len(), 1, "The entire drag must coalesce to exactly 1 op");
    
    let op = &ops[0];
    assert_eq!(op.name, "gesture:box/1");
    assert_eq!(op.from, 0);
    assert_eq!(op.to, 31);

    // Verify final geometry
    let fwd_fields = op.fwd.get("box/1").expect("Must contain path box/1");
    assert_eq!(fwd_fields.get("x").copied().flatten(), Some(30));
    assert_eq!(fwd_fields.get("y").copied().flatten(), Some(60));

    // Since state was empty initially, the invert path must restore to None
    let inv_fields = op.inv.get("box/1").expect("Must contain path box/1");
    assert_eq!(inv_fields.get("x").copied().flatten(), None);
    assert_eq!(inv_fields.get("y").copied().flatten(), None);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn gap_200ms_non_merge() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10));
    log.append(1200, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 20));

    let ops = coalesce(log.events());
    assert_eq!(ops.len(), 2, "A 200ms gap must prevent coalescing");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn mark_free_programmatic_op() {
    let mut log = Log::new();
    log.append(1000, Writer::Golem, Kind::Set, Payload::at("box/1").with("x", 10));
    log.append(1005, Writer::Golem, Kind::Set, Payload::at("box/1").with("y", 20));

    let ops = coalesce(log.events());
    assert_eq!(ops.len(), 1, "Golem set events within 5ms must coalesce");
    let op = &ops[0];
    assert_eq!(op.name, "set:box/1");
    
    let fwd_fields = op.fwd.get("box/1").unwrap();
    assert_eq!(fwd_fields.get("x").copied().flatten(), Some(10));
    assert_eq!(fwd_fields.get("y").copied().flatten(), Some(20));
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn op_invert_identity_property_test() {
    let mut seed = 99_u32;
    let mut rand = move || {
        seed = seed.wrapping_mul(1103515245).wrapping_add(12345) & 0x7FFFFFFF;
        seed
    };

    for _ in 0..10_000 {
        // Build a random initial state
        let mut state = valoric_core::State::default();
        let path = format!("node/{}", rand() % 5);
        if rand() % 2 == 0 {
            // Seed a value
            let mut log = Log::new();
            log.append(0, Writer::Human, Kind::Set, Payload::at(&path).with("v", (rand() % 100) as i64));
            state = fold(log.events());
        }

        // Build a random Op
        let mut fwd = BTreeMap::new();
        let mut inv = BTreeMap::new();
        let mut path_fwd = BTreeMap::new();
        let mut path_inv = BTreeMap::new();

        let field = format!("f{}", rand() % 3);
        // Removal ops (fwd null) are half the generator now — invert must
        // re-set the old value, exactly like a remove event's coalesced op.
        let new_val = if rand() % 2 == 0 { Some((rand() % 1000) as i64) } else { None };
        let old_val = state.field(&path, &field);

        path_fwd.insert(field.clone(), new_val);
        path_inv.insert(field.clone(), old_val);

        fwd.insert(path.clone(), path_fwd);
        inv.insert(path.clone(), path_inv);

        let op = valoric_core::Op {
            id: "".to_owned(),
            name: "test_op".to_owned(),
            fwd,
            inv,
            from: 0,
            to: 0,
        };
        let mut op = op;
        op.id = op.hash();

        // Property 1: invert(invert(op)) == op
        let inv_op = invert(&op);
        let inv_inv_op = invert(&inv_op);
        
        assert_eq!(inv_inv_op.fwd, op.fwd, "fwd mismatch in double invert");
        assert_eq!(inv_inv_op.inv, op.inv, "inv mismatch in double invert");
        assert_eq!(inv_inv_op.from, op.from);
        assert_eq!(inv_inv_op.to, op.to);
        assert_eq!(inv_inv_op.name, "undo:undo:test_op");

        // Property 2: apply(state, op) then apply(state, invert(op)) is identity
        let applied = apply_op(&state, &op);
        let restored = apply_op(&applied, &inv_op);

        assert_eq!(state.canonical(), restored.canonical(), "Undo failed to restore initial state");
    }
}
