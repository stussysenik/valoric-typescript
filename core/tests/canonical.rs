//! tasks.md §7.2 — Canonical serialization tests.
//! Verified on both native and WASM legs.

use valoric_core::{Kind, Log, Payload, Writer, serialize_log, parse_log, canonical::parse};

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn round_trip_byte_identity() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 42).with("y", 100));
    log.append(1005, Writer::Golem, Kind::MarkOpen, Payload::at("box/2"));
    log.append(1010, Writer::Import, Kind::MarkClose, Payload::at("box/2"));

    let serialized = serialize_log(log.events());
    
    // Parse it back
    let parsed_events = parse_log(&serialized);
    assert_eq!(parsed_events.len(), 3);
    assert_eq!(parsed_events[0].seq, 0);
    assert_eq!(parsed_events[0].t, 1000);
    assert_eq!(parsed_events[0].w, Writer::Human);
    assert_eq!(parsed_events[0].kind, Kind::Set);
    assert_eq!(parsed_events[0].payload.path, "box/1");
    assert_eq!(parsed_events[0].payload.fields.get("x"), Some(&Some(42)));
    assert_eq!(parsed_events[0].payload.fields.get("y"), Some(&Some(100)));

    // Re-serialize and verify byte identity
    let serialized2 = serialize_log(&parsed_events);
    assert_eq!(serialized, serialized2, "Round-trip did not yield byte-identical string");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn float_rejection() {
    // Standard floats
    assert!(parse("1.5").is_err(), "Float 1.5 must be rejected");
    assert!(parse("-0.1").is_err(), "Float -0.1 must be rejected");
    
    // Scientific exponents
    assert!(parse("10e2").is_err(), "Scientific exponent must be rejected");
    assert!(parse("1E-3").is_err(), "Scientific exponent must be rejected");

    // Float in object fields
    let invalid_json = "{\"seq\":0,\"t\":1000,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"box/1\",\"fields\":{\"x\":10.5}}}";
    assert!(parse(invalid_json).is_err(), "Float in field value must be rejected");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn torn_file_read_skips_truncated_trailing_record() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 42));
    log.append(1005, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 99));

    let serialized = serialize_log(log.events());
    
    // Tear the file (cut the second line in half)
    let lines: Vec<&str> = serialized.lines().collect();
    assert_eq!(lines.len(), 2);
    
    let torn_line = &lines[1][..lines[1].len() / 2]; // Cut second event JSON string in half
    let mut torn_file = lines[0].to_owned();
    torn_file.push('\n');
    torn_file.push_str(torn_line);

    // Parse torn file
    let parsed = parse_log(&torn_file);
    assert_eq!(parsed.len(), 1, "Must successfully parse first event and skip torn second event");
    assert_eq!(parsed[0].seq, 0);
    assert_eq!(parsed[0].payload.path, "box/1");
}
