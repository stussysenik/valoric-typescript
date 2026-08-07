//! tasks.md §2.3 — the public surface holds no way to delete, reorder, or edit a
//! recorded event, and no way to record a float.
//!
//! This lives outside `src/` on purpose: a grep test that greps its own needles is a
//! test that always passes.

const SOURCES: [(&str, &str); 13] = [
    ("lib.rs", include_str!("../src/lib.rs")),
    ("event.rs", include_str!("../src/event.rs")),
    ("log.rs", include_str!("../src/log.rs")),
    ("fold.rs", include_str!("../src/fold.rs")),
    ("op.rs", include_str!("../src/op.rs")),
    ("canonical.rs", include_str!("../src/canonical.rs")),
    ("history.rs", include_str!("../src/history.rs")),
    ("analysis.rs", include_str!("../src/analysis.rs")),
    ("expr.rs", include_str!("../src/expr.rs")),
    ("durable.rs", include_str!("../src/durable.rs")),
    ("merge.rs", include_str!("../src/merge.rs")),
    ("store.rs", include_str!("../src/store.rs")),
    ("relay.rs", include_str!("../src/relay.rs")),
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

#[test]
fn history_uses_no_stack() {
    let (_, history_rs) = SOURCES[6];
    let stack_patterns = [
        "undo_stack",
        "redo_stack",
        "stack:",
        "stack =",
        "Vec<Op> = Vec",
        "Vec<Version> = Vec",
    ];
    for pattern in stack_patterns {
        assert!(!history_rs.contains(pattern), "history.rs contains stack-like pattern: {pattern}");
    }
}

#[test]
fn the_core_never_reads_wall_time() {
    // expr §5.1 — the clock is supplied to `eval`, never read. These needles live here,
    // outside src/, so they cannot self-match.
    let time_apis = [
        "SystemTime",
        "std::time",
        "Instant",
        "Date::now",
        "date_now",
        "js_sys",
        "UNIX_EPOCH",
    ];
    for (name, src) in SOURCES {
        for needle in time_apis {
            assert!(
                !src.contains(needle),
                "{name} reaches for `{needle}` — the core must not read a wall clock (expr §5)"
            );
        }
    }
}
