//! tasks.md §6.3 — History engine verification.
//! Proves undo restores, siblings on fork/edit after undo, redo prevention after fork,
//! and 10,000-undo scalability on both native and WASM legs.

use valoric_core::{History, Op};
use std::collections::BTreeMap;

fn make_op(path: &str, field: &str, old_val: Option<i64>, new_val: Option<i64>) -> Op {
    let mut fwd = BTreeMap::new();
    let mut inv = BTreeMap::new();
    
    let mut path_fwd = BTreeMap::new();
    path_fwd.insert(field.to_owned(), new_val);
    fwd.insert(path.to_owned(), path_fwd);

    let mut path_inv = BTreeMap::new();
    path_inv.insert(field.to_owned(), old_val);
    inv.insert(path.to_owned(), path_inv);

    let mut op = Op {
        id: String::new(),
        name: format!("set:{path}"),
        fwd,
        inv,
        from: 0,
        to: 0,
    };
    op.id = op.hash();
    op
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn undo_restores_and_redo_reapplies() {
    let mut hist = History::new();
    
    let op_a = make_op("node/1", "x", None, Some(10));
    hist.commit("step1", op_a);
    assert_eq!(hist.state.field("node/1", "x"), Some(10));

    let op_b = make_op("node/1", "x", Some(10), Some(20));
    hist.commit("step2", op_b);
    assert_eq!(hist.state.field("node/1", "x"), Some(20));

    // Undo 1
    assert!(hist.can_undo());
    let _ = hist.undo().unwrap();
    assert_eq!(hist.state.field("node/1", "x"), Some(10));

    // Undo 2
    assert!(hist.can_undo());
    let _ = hist.undo().unwrap();
    assert_eq!(hist.state.field("node/1", "x"), None);
    assert!(!hist.can_undo());

    // Redo 1
    assert!(hist.can_redo(), "can_redo failed! head = '{}', tip = '{}', versions = {:?}", hist.head, hist.tip, hist.versions.keys().collect::<Vec<_>>());
    let _ = hist.redo().unwrap();
    assert_eq!(hist.state.field("node/1", "x"), Some(10));

    // Redo 2
    assert!(hist.can_redo());
    let _ = hist.redo().unwrap();
    assert_eq!(hist.state.field("node/1", "x"), Some(20));
    assert!(!hist.can_redo());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn sibling_on_edit_after_undo() {
    let mut hist = History::new();
    
    // Step A
    let op_a = make_op("node/1", "x", None, Some(10));
    hist.commit("stepA", op_a);
    let v_a = hist.head.clone();

    // Undo step A
    hist.undo().unwrap();
    assert_eq!(hist.head, "");

    // Step B
    let op_b = make_op("node/1", "y", None, Some(20));
    hist.commit("stepB", op_b);
    let v_b = hist.head.clone();

    // Verify parents: both A and B must be siblings (having empty parent)
    let version_a = hist.versions.get(&v_a).unwrap();
    let version_b = hist.versions.get(&v_b).unwrap();
    
    assert!(version_a.parents.is_empty(), "A's parent must be empty (genesis)");
    assert!(version_b.parents.is_empty(), "B's parent must be empty (genesis)");
    
    // Verify that the undone version A is not destroyed and still exists in the DAG
    assert!(hist.versions.contains_key(&v_a));
    assert!(hist.versions.contains_key(&v_b));
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn redo_impossible_after_fork() {
    let mut hist = History::new();
    
    let op_a = make_op("node/1", "x", None, Some(10));
    hist.commit("stepA", op_a);
    hist.undo().unwrap();
    assert!(hist.can_redo(), "Redo should be possible immediately after undo");

    // Fork by committing B
    let op_b = make_op("node/1", "y", None, Some(20));
    hist.commit("stepB", op_b);
    assert!(!hist.can_redo(), "Redo must be impossible after committing on a fork");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn unbounded_history_10_000_ops() {
    let mut hist = History::new();
    
    // Commit 10,000 operations
    for i in 0..10_000 {
        let path = "node/1";
        let field = "val";
        let old_val = if i == 0 { None } else { Some(i - 1) };
        let new_val = Some(i);
        let op = make_op(path, field, old_val, new_val);
        hist.commit(&format!("step{i}"), op);
    }
    assert_eq!(hist.state.field("node/1", "val"), Some(9999));

    // Undo 10,000 times
    for _ in 0..10_000 {
        assert!(hist.can_undo());
        hist.undo().unwrap();
    }
    assert_eq!(hist.state.field("node/1", "val"), None);
    assert!(!hist.can_undo());

    // Redo 10,000 times
    for _ in 0..10_000 {
        assert!(hist.can_redo());
        hist.redo().unwrap();
    }
    assert_eq!(hist.state.field("node/1", "val"), Some(9999));
    assert!(!hist.can_redo());
}
