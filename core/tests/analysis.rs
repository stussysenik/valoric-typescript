//! tasks.md §8.2 — Analysis query engine verification.
//! Proves gesture duration calculations and strict read-only purity on both native and WASM legs.

use valoric_core::{Log, Kind, Payload, Writer, Analysis, fold};

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn gesture_duration_240ms_scenario() {
    let mut log = Log::new();
    
    // Gesture starts at 1000, sets at 1100, closes at 1240 -> total 240ms
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1100, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 100));
    log.append(1240, Writer::Human, Kind::MarkClose, Payload::at("box/1"));

    let stats = Analysis::per_op_stats(log.events());
    assert_eq!(stats.len(), 1, "Should coalesce to exactly 1 op stats");
    
    let op = &stats[0];
    assert_eq!(op.duration, 240, "Gesture duration must be exactly 240ms");
    assert_eq!(op.event_count, 3, "Gesture must consist of exactly 3 events");
    assert!(op.is_gesture, "Op must be classified as a gesture");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn queries_are_strictly_read_only_and_pure() {
    let mut log = Log::new();
    
    log.append(1000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10));
    log.append(1005, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 20));
    log.append(1020, Writer::Golem, Kind::Set, Payload::at("box/2").with("y", 50));
    log.append(1050, Writer::Import, Kind::Set, Payload::at("box/3").with("z", 99));

    // Capture state before queries
    let events_before = log.events().to_vec();
    let state_before = fold(log.events()).canonical();

    // Execute all queries
    let _op_stats = Analysis::per_op_stats(log.events());
    let _intervals = Analysis::inter_op_intervals(log.events());
    let _breakdown = Analysis::per_writer_breakdown(log.events());

    // Capture state after queries
    let events_after = log.events().to_vec();
    let state_after = fold(log.events()).canonical();

    // Assert absolute purity
    assert_eq!(events_before, events_after, "Queries mutated log events!");
    assert_eq!(state_before, state_after, "Queries mutated folded state!");
}
