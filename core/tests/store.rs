//! store (tasks.md 3.1) — the pure in-memory store: dense `seq` on append,
//! canonical snapshot, torn-tail-tolerant load. No file I/O in the core — the
//! seam is `ts/store.ts`. Runs on both legs.

use valoric_core::{Kind, Payload, Store, Writer, fold};

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn append_assigns_dense_seq() {
    let mut store = Store::new();
    assert_eq!(store.append(1, Writer::Human, Kind::Set, Payload::at("a").with("x", 1)), 0);
    assert_eq!(store.append(2, Writer::Human, Kind::Set, Payload::at("a").with("x", 2)), 1);
    assert_eq!(store.append(3, Writer::Human, Kind::Set, Payload::at("a").with("x", 3)), 2);
    assert_eq!(store.len(), 3);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn snapshot_load_round_trip_is_byte_identical() {
    let mut store = Store::new();
    store.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    store.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    store.append(1020, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    store.append(2000, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 5));

    let snapshot = store.snapshot();
    let reloaded = Store::load(&snapshot);
    assert_eq!(reloaded.snapshot(), snapshot, "reload must be byte-identical");
    assert_eq!(
        fold(reloaded.events()).canonical(),
        fold(store.events()).canonical(),
        "reload must fold to the same state"
    );
    assert_eq!(reloaded.events()[1].seq, 1, "dense seq survives reload");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_torn_trailing_line_is_skipped_not_a_crash() {
    let mut store = Store::new();
    store.append(1, Writer::Human, Kind::Set, Payload::at("a").with("x", 1));
    store.append(2, Writer::Human, Kind::Set, Payload::at("a").with("x", 2));
    let whole = store.snapshot();
    // Power loss mid-write: the final line is a truncated JSON fragment.
    let torn = String::new()
        + &whole
        + "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":9},\"path\":\"a\"}";
    let reloaded = Store::load(&torn);
    assert_eq!(reloaded.snapshot(), whole, "the torn line must be dropped, nothing else");
    assert_eq!(fold(reloaded.events()).field("a", "x"), Some(2));
}
