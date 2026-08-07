//! format boundary (openspec/changes/ledger, swarm lane 23) — the format freeze.
//!
//! The v0.1.0 fixture is contract. Every release boundary that added to the format
//! (§4.1 expression data, §4.4 wires/motion, §5 removal) is additive and must leave
//! the v0.1.0 bytes parse, fold, and re-serialize unchanged. A release that touches
//! the format re-proves these bytes here, by name, or fails red. The fingerprint
//! pins are FNV-1a literals, so a byte difference is a failing assertion rather than
//! a diff a reader must judge. Both legs run from this one file.

use valoric_core::{fold, parse_log, serialize_log};

const FIXTURE: &str = include_str!("fixtures/v0.1.0.log");

/// FNV-1a of the fixture bytes — the format is frozen as written.
const FIXTURE_FINGERPRINT: u64 = 15180211419989707048;
/// FNV-1a of the canonical fold text of the fixture — the semantics are frozen.
const FOLD_FINGERPRINT: u64 = 16344619235819360292;

// ---------------------------------------------------------------------------
// The freeze: the fixture parses, folds, and round-trips to the same bytes
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_v01_fixture_is_frozen_and_parses() {
    assert_eq!(fnv1a(FIXTURE.as_bytes()), FIXTURE_FINGERPRINT, "fixture bytes drifted");

    let events = parse_log(FIXTURE);
    assert_eq!(events.len(), 6, "the fixture carries six events");
    let seqs: Vec<u64> = events.iter().map(|e| e.seq).collect();
    assert_eq!(seqs, vec![0, 1, 2, 3, 4, 5], "seq is dense from genesis");
    let writers: Vec<&str> = events.iter().map(|e| e.w.as_str()).collect();
    for expected in ["human", "golem", "import"] {
        assert!(writers.contains(&expected), "writer {expected} present");
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn round_trip_is_byte_identity() {
    assert_eq!(serialize_log(&parse_log(FIXTURE)), FIXTURE);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_fold_of_v01_is_pinned() {
    let state = fold(&parse_log(FIXTURE));
    assert_eq!(fnv1a(state.canonical().as_bytes()), FOLD_FINGERPRINT, "fold semantics drifted");
    assert_eq!(state.len(), 3, "box/1, box/2, box/3");
    assert_eq!(state.field("box/1", "h"), Some(90), "a set merges the named fields");
    assert_eq!(state.field("box/1", "w"), Some(160));
    assert_eq!(state.field("box/1", "x"), Some(10), "earlier fields survive a later set");
    assert_eq!(state.field("box/1", "y"), Some(20));
    assert_eq!(state.field("box/2", "x"), Some(32));
    assert_eq!(state.field("box/3", "h"), Some(80));
}

// ---------------------------------------------------------------------------
// Release boundaries: each additive section re-proves the base bytes
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn boundary_removal_is_additive() {
    // FORMAT.md §5: "a log without remove events is byte-identical before and after".
    assert_eq!(serialize_log(&parse_log(FIXTURE)), FIXTURE);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn boundary_expression_data_is_additive() {
    // FORMAT.md §4: "the v0.1.0 bytes above still parse and fold to the same bytes".
    assert_eq!(serialize_log(&parse_log(FIXTURE)), FIXTURE);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn boundary_wires_motion_keeps_v01_bytes() {
    // FORMAT.md §4.4: "the stored bytes are the v0.3.0 bytes with optional keys added".
    assert_eq!(serialize_log(&parse_log(FIXTURE)), FIXTURE);
}

// ---------------------------------------------------------------------------
// The gate can fail: drift is caught, a torn tail is skipped
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_drifted_fixture_is_caught() {
    // Content drift that stays a valid canonical log is caught by the fingerprint
    // pin, not by round-trip identity — a different valid log is still a valid log.
    // The parse law catches malformed drift: a float, and non-canonical whitespace.
    let float_drift = FIXTURE.replace("\"y\":20", "\"y\":20.5");
    assert_ne!(
        serialize_log(&parse_log(&float_drift)),
        float_drift,
        "a set carrying a float is malformed (FORMAT.md §3) and must fail identity"
    );
    let whitespace_drift = FIXTURE.replace("\"y\":20", "\"y\": 20");
    assert_ne!(
        serialize_log(&parse_log(&whitespace_drift)),
        whitespace_drift,
        "non-canonical whitespace is not RFC 8785 and must fail identity"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_torn_trailing_line_is_skipped_not_failed() {
    let torn = format!("{FIXTURE}{{\"seq\":6,\"t\":"); // cut mid-write
    assert_eq!(parse_log(&torn).len(), 6, "the torn record is skipped, the log survives");
    assert_eq!(serialize_log(&parse_log(&torn)), FIXTURE, "the readable prefix is byte-identical");
}

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}
