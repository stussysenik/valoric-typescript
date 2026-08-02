//! tasks.md §2.3 — the public surface holds no way to delete, reorder, or edit a
//! recorded event, and no way to record a float.
//!
//! This lives outside `src/` on purpose: a grep test that greps its own needles is a
//! test that always passes.

const SOURCES: [(&str, &str); 4] = [
    ("lib.rs", include_str!("../src/lib.rs")),
    ("event.rs", include_str!("../src/event.rs")),
    ("log.rs", include_str!("../src/log.rs")),
    ("fold.rs", include_str!("../src/fold.rs")),
];

#[test]
fn no_public_mutation_api_exists() {
    // `append` is the only write. Anything below would open a second one.
    let forbidden = [
        "pub fn remove",
        "pub fn clear",
        "pub fn insert",
        "pub fn truncate",
        "pub fn pop",
        "pub fn retain",
        "pub fn sort",
        "pub fn reverse",
        "pub fn drain",
        "pub fn events_mut",
        "pub events",
        "-> &mut",
        "&mut Vec<Event>",
        "&mut [Event]",
    ];
    for (name, src) in SOURCES {
        for needle in forbidden {
            assert!(!src.contains(needle), "{name} exposes `{needle}` — the log is append-only");
        }
    }
}

#[test]
fn floats_are_unrepresentable() {
    for (name, src) in SOURCES {
        for needle in ["f32", "f64"] {
            assert!(!src.contains(needle), "{name} mentions `{needle}` — payloads are integers only");
        }
    }
}

#[test]
fn the_log_field_is_private() {
    let (_, log_rs) = SOURCES[2];
    assert!(log_rs.contains("    events: Vec<Event>,"), "log.rs shape changed");
    assert!(!log_rs.contains("pub events: Vec<Event>"), "the event vector is not public");
}
