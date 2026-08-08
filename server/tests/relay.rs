//! The relay's handle-level tests: every call reaches `handle` directly with
//! no port, no process, no sleep (the mined sibling discipline) — the axum
//! shell serves the identical bytes this module exercises.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};

use valoric_core::{fold, merge, parse_log, serialize_log, Kind, Payload, Writer};
use std::path::Path;
use valoric_relay::{bind_law, handle, origin_host, project_law, RelayStore};

static NEXT: AtomicU64 = AtomicU64::new(0);

/// One unique temp store per test — parallel tests cannot collide. The root
/// is returned so tests can read the store's files the way a ledger reader
/// would.
fn temp_store() -> (RelayStore, PathBuf) {
    let n = NEXT.fetch_add(1, Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("valoric-relay-test-{}-{n}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    (RelayStore::new(&dir), dir)
}

fn headers(pairs: &[(&str, &str)]) -> HashMap<String, String> {
    pairs.iter().map(|(n, v)| (n.to_string(), v.to_string())).collect()
}

/// A real gesture's worth of events, the way a human drag writes one.
fn gesture_a() -> String {
    let mut log = valoric_core::Store::new();
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    log.append(1020, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    log.append(1030, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    log.snapshot()
}

fn gesture_b() -> String {
    let mut log = valoric_core::Store::new();
    log.append(2000, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 32).with("y", 48));
    log.append(2010, Writer::Golem, Kind::MarkClose, Payload::at("box/2"));
    log.snapshot()
}

fn post(store: &RelayStore, project: &str, body: &str, origin: Option<&str>) -> valoric_relay::Outcome {
    let headers = match origin {
        Some(o) => headers(&[("origin", o)]),
        None => HashMap::new(),
    };
    handle(store, "POST", &format!("/v0/sync/{project}"), &headers, body.as_bytes())
}

#[test]
fn merge_on_push_equals_the_local_merge_law() {
    let (store, _) = temp_store();
    let a = gesture_a();
    let b = gesture_b();
    let first = post(&store, "p-one", &a, None);
    assert_eq!(first.code, 200);
    assert_eq!(first.body, a); // merge(empty, a) == a
    let second = post(&store, "p-one", &b, None);
    assert_eq!(second.code, 200);
    let expected = serialize_log(&merge(&parse_log(&a), &parse_log(&b)));
    assert_eq!(second.body, expected);
}

#[test]
fn double_push_is_idempotent() {
    let (store, root) = temp_store();
    let a = gesture_a();
    let one = post(&store, "p-idem", &a, None);
    let two = post(&store, "p-idem", &a, None);
    assert_eq!(one.body, two.body);
    let file = std::fs::read(root.join("p-idem.log")).unwrap();
    assert_eq!(file, two.body.as_bytes());
}

#[test]
fn store_file_is_a_readable_v010_ledger() {
    let (store, root) = temp_store();
    let a = gesture_a();
    post(&store, "p-ledger", &a, None);
    let bytes = std::fs::read(root.join("p-ledger.log")).unwrap();
    let events = parse_log(&String::from_utf8_lossy(&bytes));
    assert!(!events.is_empty());
    assert_eq!(serialize_log(&events), String::from_utf8(bytes).unwrap());
    // A ledger reader folds it like any log.
    let state = fold(&events);
    assert_eq!(state.field("box/1", "x"), Some(10));
}

#[test]
fn empty_push_clones_the_stored_log() {
    let (store, _) = temp_store();
    post(&store, "p-clone", &gesture_a(), None);
    let res = post(&store, "p-clone", "", None);
    assert_eq!(res.code, 200);
    assert_eq!(res.body, gesture_a());
}

#[test]
fn empty_push_and_get_return_the_stored_canonical_log() {
    let (store, _) = temp_store();
    let a = gesture_a();
    let pushed = post(&store, "p-get", &a, None);
    assert_eq!(pushed.code, 200);
    assert_eq!(pushed.body, a);
    // The identity element of the merge law, pinned: merge(empty, held) == held.
    let empty = post(&store, "p-get", "", None);
    assert_eq!(empty.code, 200);
    assert_eq!(empty.body, a, "an empty push is a full pull");
    // GET is the same bytes a sync's merged response carries (relay-clone).
    let got = handle(&store, "GET", "/v0/sync/p-get", &HashMap::new(), b"");
    assert_eq!(got.code, 200);
    assert_eq!(got.body, a, "GET returns the stored canonical log, byte for byte");
    assert_eq!(got.content_type, Some("application/x-ndjson"));
}

#[test]
fn unknown_project_clone_is_refused_by_name_and_byte_neutral() {
    let (store, root) = temp_store();
    let res = handle(&store, "GET", "/v0/sync/p-ghost", &HashMap::new(), b"");
    assert_eq!(res.code, 404);
    assert!(res.body.starts_with("clone_unknown_project"), "{}", res.body);
    assert!(!root.join("p-ghost.log").exists(), "a refused clone changes no byte of the store");
    // A held project's clone still answers after the refusal — byte-neutral
    // means the refusal moved nothing, not that the relay forgot the project.
    post(&store, "p-ghost", &gesture_a(), None);
    let again = handle(&store, "GET", "/v0/sync/p-ghost", &HashMap::new(), b"");
    assert_eq!(again.code, 200);
    assert_eq!(again.body, gesture_a());
}

#[test]
fn two_offline_logs_converge_through_the_relay() {
    let (store, root) = temp_store();
    let a = gesture_a();
    let b = gesture_b();
    let expected = serialize_log(&merge(&parse_log(&a), &parse_log(&b)));
    post(&store, "p-conv", &a, None);
    post(&store, "p-conv", &b, None);
    let back = post(&store, "p-conv", &a, None);
    let again = post(&store, "p-conv", &b, None);
    assert_eq!(back.body, expected);
    assert_eq!(again.body, expected);
    // Both devices hold the same bytes as the relay's store file.
    let file = std::fs::read(root.join("p-conv.log")).unwrap();
    assert_eq!(file, expected.as_bytes());
}

#[test]
fn same_field_conflict_resolves_by_the_merge_law_and_the_loser_stays() {
    let (store, _) = temp_store();
    let mut early = valoric_core::Store::new();
    early.append(500, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 1));
    let mut late = valoric_core::Store::new();
    late.append(900, Writer::Golem, Kind::Set, Payload::at("box/1").with("x", 2));
    let res = post(&store, "p-conflict", &late.snapshot(), None);
    let merged_res = post(&store, "p-conflict", &early.snapshot(), None);
    let merged = parse_log(&merged_res.body);
    // LWW: the later write wins the fold; the loser stays in the log.
    let state = fold(&merged);
    assert_eq!(state.field("box/1", "x"), Some(2));
    assert_eq!(merged.len(), 2);
    // The first response carried the late write alone, resolved the same way.
    let first = parse_log(&res.body);
    assert_eq!(fold(&first).field("box/1", "x"), Some(2));
}

#[test]
fn malformed_bodies_are_refused_by_name_and_byte_neutral() {
    let (store, root) = temp_store();
    let a = gesture_a();
    post(&store, "p-refuse", &a, None);
    let before = std::fs::read(root.join("p-refuse.log")).unwrap();
    let cases: Vec<Vec<u8>> = vec![
        // torn tail: a truncated final line
        format!("{}\"p\"", a.trim_end_matches('\n')).into_bytes(),
        // mid-file garbage: parse_log stops, re-serialize is a prefix
        b"{\"seq\":0}\nnot json\n".to_vec(),
        // non-canonical spelling: whitespace the canonical writer never emits
        b" { \"seq\": 0}".to_vec(),
        // not UTF-8
        vec![0xff, 0xfe, 0xfd],
    ];
    for (i, body) in cases.iter().enumerate() {
        let res = handle(&store, "POST", "/v0/sync/p-refuse", &HashMap::new(), body);
        assert_eq!(res.code, 400, "case {i}");
        assert!(res.body.starts_with("relay_malformed"), "case {i}");
    }
    let after = std::fs::read(root.join("p-refuse.log")).unwrap();
    assert_eq!(before, after, "a refused body changes no byte of the store");
}

#[test]
fn origin_and_preflight_are_loopback_gated() {
    let (store, _) = temp_store();
    let res = handle(&store, "OPTIONS", "/v0/sync/p-any", &headers(&[("origin", "http://127.0.0.1:4173")]), b"");
    assert_eq!(res.code, 200);
    assert_eq!(res.cors_origin.as_deref(), Some("http://127.0.0.1:4173"));
    // A preflight needs the full allowance set — the browser refuses a
    // content-type header the preflight did not name (found by the E2E).
    let names: Vec<&str> = res.extra_headers.iter().map(|(n, _)| n.as_str()).collect();
    let values: Vec<&str> = res.extra_headers.iter().map(|(_, v)| v.as_str()).collect();
    assert!(names.contains(&"Access-Control-Allow-Headers"), "missing Allow-Headers: {names:?}");
    assert!(names.contains(&"Access-Control-Allow-Methods"), "missing Allow-Methods: {names:?}");
    assert!(values.contains(&"content-type"), "Allow-Headers must name content-type: {values:?}");
    assert!(values.contains(&"GET, POST, OPTIONS"), "Allow-Methods must name GET, POST, OPTIONS: {values:?}");
    let evil = handle(&store, "OPTIONS", "/v0/sync/p-any", &headers(&[("origin", "https://evil.example")]), b"");
    assert_eq!(evil.code, 403);
    assert!(evil.body.contains("not loopback"));
    let post_evil = handle(&store, "POST", "/v0/sync/p-any", &headers(&[("origin", "https://evil.example")]), b"");
    assert_eq!(post_evil.code, 403);
}

#[test]
fn project_law_refuses_traversal_and_odd_names() {
    let (store, _) = temp_store();
    for bad in ["..", "a/b", "a\\b", ".hidden", ""] {
        let res = handle(&store, "POST", &format!("/v0/sync/{bad}"), &HashMap::new(), b"");
        assert_eq!(res.code, 400, "project {bad:?}");
        assert!(res.body.starts_with("relay_bad_project"), "project {bad:?}");
    }
    assert!(project_law("p-1_ok").is_ok());
}

#[test]
fn unknown_route_is_named() {
    let store = RelayStore::new(Path::new("/nonexistent"));
    let res = handle(&store, "GET", "/v0/offer", &HashMap::new(), b"");
    assert_eq!(res.code, 404);
    assert_eq!(res.body, "relay_not_found: expected GET or POST /v0/sync/<project>");
}

#[test]
fn a_malformed_loopback_origin_refuses_by_name_never_panics() {
    let (store, _) = temp_store();
    for bad in ["http://[::1]\u{1}bad", "http://localhost:8080\u{1}x"] {
        let res = handle(&store, "OPTIONS", "/v0/sync/p-any", &headers(&[("origin", bad)]), b"");
        assert_eq!(res.code, 403, "origin {bad:?} refuses by name, never panics");
        assert!(res.body.contains("not loopback"), "origin {bad:?}");
    }
}

#[test]
fn bind_law_and_origin_host_are_pure() {
    assert!(bind_law("127.0.0.1").is_ok());
    assert!(bind_law("localhost").is_ok());
    assert!(bind_law("::1").is_ok());
    assert!(bind_law("0.0.0.0").unwrap_err().contains("user-gated"));
    assert_eq!(origin_host("http://127.0.0.1:4173"), Some("127.0.0.1"));
    assert_eq!(origin_host("http://localhost:5173"), Some("localhost"));
    assert_eq!(origin_host("http://[::1]:9"), Some("::1"));
    assert_eq!(origin_host("no-scheme"), None);
    assert_eq!(origin_host("http://"), None);
}

#[test]
fn the_relay_never_reads_a_wall_clock() {
    let needles = ["SystemTime", "Instant", "Date::now", "std::time"];
    for file in ["src/lib.rs", "src/store.rs", "src/main.rs"] {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(file);
        let text = std::fs::read_to_string(&path).unwrap_or_default();
        for needle in needles {
            assert!(!text.contains(needle), "{file} reaches for `{needle}`");
        }
    }
}
