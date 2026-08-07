//! server/tests/merge-gate.rs — FINDING B at the server seam (PM-03 routing:
//! "the server seam's merge also must not ship a grammar-invalid fold — if
//! the server needs the gate, a fresh ownership note is owed from the fix
//! session — do not assume"). This file proves the server DOES need it:
//! a lying client's log merges with the stored log into a fold the commit
//! path refuses (`orphan_wire`), and today the relay answers 200 and stores
//! the invalid bytes. The core seam refuses the same shape by name
//! (`merge_refused`, core/src/relay.rs); the server must not bypass it.
//!
//! RED FIRST: written before the fix — it fails against the current
//! `RelayStore::sync` (raw `merge` + `write_atomic`, no grammar gate).

use std::collections::HashMap;

use valoric_core::{fold, merge, parse_log, serialize_log};
use valoric_relay::{handle, RelayStore};

/// One unique temp store per test — parallel tests cannot collide.
fn temp_store() -> (RelayStore, std::path::PathBuf) {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let n = NEXT.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("valoric-merge-gate-{}-{n}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    (RelayStore::new(&dir), dir)
}

fn post(store: &RelayStore, project: &str, body: &str) -> valoric_relay::Outcome {
    handle(store, "POST", &format!("/v0/sync/{project}"), &HashMap::new(), body.as_bytes())
}

/// Machine A: two boxes and a wire box/1.x -> box/2.x (a valid document).
fn machine_a() -> String {
    serialize_log(&parse_log(
        r#"{"seq":0,"t":1000,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":1}}}
{"seq":1,"t":1010,"w":"human","kind":"set","payload":{"path":"box/2","fields":{"x":2}}}
{"seq":2,"t":1020,"w":"human","kind":"set","payload":{"path":"wire:box/1.x->box/2.x","fields":{"active":1}}}"#,
    ))
}

/// Machine B, offline: removes box/1 — the box the stored wire sources from.
fn machine_b() -> String {
    serialize_log(&parse_log(
        r#"{"seq":0,"t":2000,"w":"human","kind":"remove","payload":{"path":"box/1","fields":{"x":null}}}"#,
    ))
}

#[test]
fn the_stored_document_is_valid_before_the_lying_client_arrives() {
    let (store, _) = temp_store();
    let first = post(&store, "p-gate", &machine_a());
    assert_eq!(first.code, 200, "the valid document syncs clean");
    let events = store.load("p-gate");
    let state = fold(&events);
    assert_eq!(state.field("wire:box/1.x->box/2.x", "active"), Some(1));
}

#[test]
fn a_lying_client_cannot_make_the_relay_store_a_grammar_invalid_merge() {
    let (store, root) = temp_store();
    post(&store, "p-gate", &machine_a());

    // The merge of A and B folds grammar-invalid (orphan_wire) — the core
    // seam refuses it by name; the server must too.
    let merged = merge(&store.load("p-gate"), &parse_log(&machine_b()));
    let refusal = valoric_core::grammar::validate_state(&fold(&merged)).expect_err("the merged fold is grammar-invalid");
    assert_eq!(refusal.rule, "orphan_wire", "the merged fold's refusal names the rule");

    let res = post(&store, "p-gate", &machine_b());
    assert_eq!(res.code, 400, "the server refuses the grammar-invalid merge, not 200");
    assert!(res.body.contains("merge_refused"), "the refusal names the rule: {}", res.body);
    assert!(res.body.contains("orphan_wire"), "the refusal names orphan_wire: {}", res.body);

    // Zero bytes changed: the store still holds exactly machine A's log.
    let on_disk = std::fs::read(root.join("p-gate.log")).unwrap();
    assert_eq!(String::from_utf8(on_disk).unwrap(), machine_a(), "a refused merge changes no byte of the store");
}

#[test]
fn the_relay_still_serves_the_valid_document_after_the_refusal() {
    let (store, _) = temp_store();
    post(&store, "p-gate", &machine_a());
    let refused = post(&store, "p-gate", &machine_b());
    assert_eq!(refused.code, 400);
    let clone = post(&store, "p-gate", "");
    assert_eq!(clone.code, 200, "byte-neutral means the relay forgot nothing");
    assert_eq!(clone.body, machine_a(), "the stored document survives the refusal");
}
