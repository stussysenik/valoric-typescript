//! hostile.rs — the byte-boundary gate (sweep-13, spot session 2026-08-08).
//!
//! Claim: the core's byte boundary — `parse_log_strict`, the wasm seam fns
//! (`fold_events`, `canonicalize_log`, `merge_events`, `relay_sync`,
//! `coalesce_events`, `eval_at`, `invert_op`, `apply_op_to_state`, `hash_op`,
//! `validate_op_against_state`, `validate_state`, the engines) — never panics
//! on hostile bytes; every refusal is named by a stable law; and a hostile
//! input is byte-neutral: the next valid call returns the virgin result.
//!
//! The audits hand-verified these seams ("no panic path on hostile input",
//! sweep-8/12); this file turns each sentence into a running gate. The
//! assertions are shape pins, not prose: refusal JSON must round-trip through
//! `canonical::parse` (control bytes escaped, never raw), relay refusals must
//! carry their named rule, strict-parse refusals must carry the byte offset.
//!
//! NOT PROVEN by construction: invalid UTF-8 (the seam takes `&str`, so
//! malformed encodings never reach it); JSON nesting beyond the probed depth
//! (canonical::parse is recursive with no depth cap — a stack-overflow
//! SIGSEGV is not unwindable and is refused by no name; probed to 256, the
//! deepest depth a native test thread can carry without risking the
//! process).

use std::collections::BTreeMap;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::str::FromStr;

use valoric_core::canonical::{self, Json};
use valoric_core::canonical::{parse_log, parse_log_strict};
use valoric_core::event::{Kind, Payload, Writer};
use valoric_core::fold::fold;
use valoric_core::op::Op;
use valoric_core::wasm::{
    HistoryEngine, LogEngine, analyze_events, apply_op_to_state, canonicalize_log, coalesce_events,
    eval_at, fold_events, hash_op, invert_op, merge_events, relay_sync, validate_op_against_state,
    validate_state,
};

/// The frozen v0.1.0 fixture is the valid control: parses, folds, and
/// re-serializes byte-identical (format-boundary.rs pins the fingerprints).
const FIXTURE: &str = include_str!("fixtures/v0.1.0.log");

// ---------------------------------------------------------------------------
// Probe harness: no panic (native catch_unwind; wasm abort fails the run) and
// deterministic refusal (same hostile bytes, same answer, twice).
// ---------------------------------------------------------------------------

#[cfg(not(target_arch = "wasm32"))]
fn probe<F>(label: &str, mut call: F) -> Option<String>
where
    F: FnMut() -> Result<String, String>,
{
    let first = catch_unwind(AssertUnwindSafe(&mut call))
        .unwrap_or_else(|_| panic!("PANIC on hostile input: {label}"));
    let second = catch_unwind(AssertUnwindSafe(call))
        .unwrap_or_else(|_| panic!("PANIC on hostile input (second call): {label}"));
    assert_eq!(first, second, "hostile input must refuse deterministically: {label}");
    first.ok()
}

#[cfg(target_arch = "wasm32")]
fn probe<F>(label: &str, mut call: F) -> Option<String>
where
    F: FnMut() -> Result<String, String>,
{
    let first = call();
    let second = call();
    assert_eq!(first, second, "hostile input must refuse deterministically: {label}");
    first.ok()
}

/// Single-call no-panic probe for stateful engines: a SUCCESSFUL append
/// advances seq, so a double call is not deterministic by construction. Used
/// only where the call is expected to succeed or where determinism is
/// asserted separately.
#[cfg(not(target_arch = "wasm32"))]
fn probe_once<F>(label: &str, mut call: F) -> Option<String>
where
    F: FnMut() -> Result<String, String>,
{
    catch_unwind(AssertUnwindSafe(&mut call))
        .unwrap_or_else(|_| panic!("PANIC on hostile input: {label}"))
        .ok()
}

#[cfg(target_arch = "wasm32")]
fn probe_once<F>(label: &str, mut call: F) -> Option<String>
where
    F: FnMut() -> Result<String, String>,
{
    call().ok()
}

/// The seam contract for a hostile result: no panic, deterministic, and
/// whatever it returns it returns as a String — never a crash.
fn probe_log_seam<F>(label: &str, call: F)
where
    F: FnMut() -> Result<String, String>,
{
    probe(label, call);
}

// ---------------------------------------------------------------------------
// Hostile inputs
// ---------------------------------------------------------------------------

fn hostile_logs() -> Vec<(&'static str, String)> {
    let mut v: Vec<(&'static str, String)> = vec![
        ("empty", String::new()),
        ("whitespace", "  \n\t \n".to_string()),
        ("nul bytes", "\0\0\0".to_string()),
        ("control bytes", "\x01\x02\x1f\x7f".to_string()),
        ("bom", "\u{feff}".to_string()),
        ("garbage", "hello\nworld\n".to_string()),
        ("single brace", "{".to_string()),
        ("null line", "null\n".to_string()),
        ("number lines", "1\n2\n3\n".to_string()),
        ("array line", "[1,2,3]\n".to_string()),
        ("object line", "{}\n".to_string()),
        (
            "float fields",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1.5},\"path\":\"box/1\"},\"seq\":0,\"t\":1000,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "i64 overflow",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":9223372036854775808},\"path\":\"box/1\"},\"seq\":0,\"t\":1000,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "negative t",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":0,\"t\":-5,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "nan t",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":0,\"t\":NaN,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "nul in path",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/\u{0}x\"},\"seq\":0,\"t\":1,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "ctl in path",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/\u{1}\"},\"seq\":0,\"t\":1,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "unknown kind",
            "{\"kind\":\"explode\",\"payload\":{\"fields\":{},\"path\":\"box/1\"},\"seq\":0,\"t\":1000,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "unknown writer",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":0,\"t\":1000,\"w\":\"robot\"}\n".to_string(),
        ),
        (
            "duplicate seq",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":1,\"t\":1000,\"w\":\"human\"}\n{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":2},\"path\":\"box/1\"},\"seq\":1,\"t\":1001,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "out of order seq",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":2,\"t\":1000,\"w\":\"human\"}\n{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":1,\"t\":999,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "lone escape",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/\\\\\"},\"seq\":0,\"t\":1,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "bad unicode escape",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/\\u12zz\"},\"seq\":0,\"t\":1,\"w\":\"human\"}\n".to_string(),
        ),
        (
            "unterminated string",
            "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1},\"seq\":0,\"t\":1,\"w\":\"human\"}\n".to_string(),
        ),
    ];
    v.push((
        "giant key",
        format!(
            "{{\"kind\":\"set\",\"payload\":{{\"fields\":{{\"x\":1}},\"path\":\"{}\"}},\"seq\":0,\"t\":1,\"w\":\"human\"}}\n",
            "a".repeat(65_536)
        ),
    ));
    v.push((
        "giant value",
        format!(
            "{{\"kind\":\"set\",\"payload\":{{\"fields\":{{\"x\":{}}},\"path\":\"box/1\"}},\"seq\":0,\"t\":1,\"w\":\"human\"}}\n",
            "9".repeat(65_536)
        ),
    ));
    v.push((
        "2000 lines",
        (0..2000)
            .map(|i| {
                format!(
                    "{{\"kind\":\"set\",\"payload\":{{\"fields\":{{\"x\":{i}}},\"path\":\"box/{i}\"}},\"seq\":{i},\"t\":{i},\"w\":\"human\"}}\n"
                )
            })
            .collect(),
    ));
    v
}

fn hostile_states() -> Vec<(&'static str, String)> {
    let mut v: Vec<(&'static str, String)> = vec![
        ("empty", String::new()),
        ("not json", "not json".to_string()),
        ("empty object", "{}".to_string()),
        ("null", "null".to_string()),
        ("array", "[1,2]".to_string()),
        ("empty path", "{\"\":{}}".to_string()),
        ("dotdot path", "{\"..\":{\"x\":1}}".to_string()),
        ("dotdot slash", "{\"../..\":{\"x\":1}}".to_string()),
        ("box dotdot", "{\"box/..\":{\"x\":1}}".to_string()),
        ("double slash", "{\"box//box\":{\"x\":1}}".to_string()),
        ("trailing slash", "{\"box/\":{\"x\":1}}".to_string()),
        ("leading slash", "{\"/box\":{\"x\":1}}".to_string()),
        ("backslash", "{\"box\\\\box\":{\"x\":1}}".to_string()),
        ("percent escape", "{\"%2e%2e\":{\"x\":1}}".to_string()),
        ("colon path", "{\"layout:x:y\":{\"x\":1}}".to_string()),
        ("null node", "{\"box/1\":null}".to_string()),
        ("string node", "{\"box/1\":\"str\"}".to_string()),
        ("float field", "{\"box/1\":{\"x\":1.5}}".to_string()),
        ("null field", "{\"box/1\":{\"x\":null}}".to_string()),
        ("nested empty", "{\"box/1\":{}}".to_string()),
        ("deep single", "{\"a\":{\"a\":{\"a\":{\"a\":{\"a\":{}}}}}}".to_string()),
    ];
    v.push((
        "control char key",
        "{\"box/\u{1}\":{\"x\":1}}".to_string(),
    ));
    v.push((
        "huge string value",
        format!("{{\"box/1\":{{\"x\":\"{}\"}}}}", "z".repeat(100_000)),
    ));
    v.push((
        "2000 keys",
        format!(
            "{{{}}}",
            (0..2000)
                .map(|i| format!("\"box/{i}\":{{\"x\":{i}}}"))
                .collect::<Vec<_>>()
                .join(",")
        ),
    ));
    v
}

fn hostile_ops() -> Vec<(&'static str, String)> {
    let mut v: Vec<(&'static str, String)> = vec![
        ("empty", String::new()),
        ("not json", "not json".to_string()),
        ("empty object", "{}".to_string()),
        ("null", "null".to_string()),
        ("number", "42".to_string()),
        ("array", "[1,2]".to_string()),
        ("name wrong type", "{\"name\":123,\"from\":0,\"to\":1}".to_string()),
        ("inverted range", "{\"name\":\"set\",\"from\":5,\"to\":1}".to_string()),
        ("empty name", "{\"name\":\"\",\"from\":0,\"to\":1}".to_string()),
        ("bad path", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/..\":{}}}".to_string()),
        ("float field", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/9\":{\"x\":1.5}}}".to_string()),
        ("string fields", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/9\":\"str\"}}".to_string()),
        ("id control char", "{\"name\":\"set\",\"from\":0,\"to\":1,\"id\":\"\u{1}\"}".to_string()),
        ("path control char", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/\u{1}\":{}}}".to_string()),
        ("fwd null", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":null}".to_string()),
        ("missing fwd", "{\"name\":\"set\",\"from\":0,\"to\":1}".to_string()),
    ];
    v.push((
        "deep fwd nesting",
        format!(
            "{{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{}}}",
            nested_object(128, "x")
        ),
    ));
    v.push((
        "5000 paths",
        format!(
            "{{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{{{}}}}}",
            (0..5000)
                .map(|i| format!("\"box/{i}\":{{\"x\":{i}}}"))
                .collect::<Vec<_>>()
                .join(",")
        ),
    ));
    v
}

fn nested_object(depth: usize, leaf: &str) -> String {
    let mut s = format!("{{\"k\":\"{leaf}\"}}");
    for _ in 0..depth {
        s = format!("{{\"k\":{s}}}");
    }
    s
}

/// A structurally valid op against the folded fixture: opening a new box.
fn valid_op_json() -> String {
    let op = Op {
        id: String::new(),
        name: "mark_open".to_string(),
        from: 0,
        to: 1,
        fwd: BTreeMap::from([("box/9".to_string(), BTreeMap::new())]),
        inv: BTreeMap::new(),
    };
    canonical::serialize(&op.to_json_for_hashing())
}

fn valid_state_json() -> String {
    canonical::serialize(&fold(&parse_log(FIXTURE)).to_json())
}

fn expr_state_json() -> String {
    let mut map = BTreeMap::new();
    map.insert(
        "expr/root".to_string(),
        Json::Object(BTreeMap::from([
            ("kind".to_string(), Json::Int(2)),
            ("op".to_string(), Json::Int(0)),
        ])),
    );
    map.insert(
        "expr/root/0".to_string(),
        Json::Object(BTreeMap::from([
            ("kind".to_string(), Json::Int(0)),
            ("value".to_string(), Json::Int(2)),
        ])),
    );
    map.insert(
        "expr/root/1".to_string(),
        Json::Object(BTreeMap::from([
            ("kind".to_string(), Json::Int(0)),
            ("value".to_string(), Json::Int(3)),
        ])),
    );
    canonical::serialize(&Json::Object(map))
}

// ---------------------------------------------------------------------------
// The gate
// ---------------------------------------------------------------------------

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn valid_controls_fold_and_evaluate() {
    assert_eq!(
        fold_events(FIXTURE).unwrap(),
        canonical::serialize(&fold(&parse_log(FIXTURE)).to_json()),
        "the wasm seam and the native path fold identically"
    );
    assert_eq!(eval_at(&expr_state_json(), "expr/root", 0).unwrap(), 5);
    assert!(merge_events(FIXTURE, FIXTURE).is_ok(), "self-merge is idempotent");
    assert!(relay_sync(FIXTURE, FIXTURE).is_ok(), "self-sync is idempotent");
    assert!(validate_state(&valid_state_json()).is_ok());
    assert!(validate_op_against_state(&valid_state_json(), &valid_op_json()).is_ok());
    assert!(invert_op(&valid_op_json()).is_ok());
    assert!(apply_op_to_state(&valid_state_json(), &valid_op_json()).is_ok());
    assert!(hash_op(&valid_op_json()).is_ok());
    assert!(canonicalize_log(FIXTURE).is_ok());
    assert_eq!(
        parse_log_strict(&FIXTURE[..FIXTURE.len() - 2])
            .unwrap()
            .len(),
        5,
        "a torn tail (final line unterminated) is skipped, per FORMAT.md §1"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_log_bytes_never_panic_and_refuse_deterministically() {
    for (label, input) in hostile_logs() {
        probe_log_seam(&format!("fold_events {label}"), || fold_events(&input));
        probe_log_seam(&format!("canonicalize_log {label}"), || canonicalize_log(&input));
        probe_log_seam(&format!("coalesce_events {label}"), || coalesce_events(&input));
        probe_log_seam(&format!("analyze_events {label}"), || analyze_events(&input));
        probe_log_seam(&format!("merge_events {label}"), || merge_events(&input, &input));
        probe_log_seam(&format!("relay_sync {label}"), || relay_sync(&input, &input));
        probe_log_seam(&format!("parse_log_strict {label}"), || {
            parse_log_strict(&input).map(|_| "ok".to_string())
        });
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_state_json_never_panics_and_refuses_deterministically() {
    for (label, input) in hostile_states() {
        probe_log_seam(&format!("validate_state {label}"), || {
            validate_state(&input).map(|()| "ok".to_string())
        });
        probe_log_seam(&format!("eval_at {label}"), || eval_at(&input, "expr/root", 0).map(|v| v.to_string()));
    }
    for (label, path) in [
        ("missing path", "expr/root/missing"),
        ("empty path", ""),
        ("dotdot", ".."),
        ("non expr", "box/1"),
        ("too deep", "expr/root/0/1"),
        ("control char", "expr/\u{1}"),
        ("slash only", "/"),
    ] {
        probe_log_seam(&format!("eval_at path {label}"), || {
            eval_at(&expr_state_json(), path, 0).map(|v| v.to_string())
        });
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_op_json_never_panics_and_refuses_deterministically() {
    for (label, input) in hostile_ops() {
        probe_log_seam(&format!("invert_op {label}"), || invert_op(&input));
        probe_log_seam(&format!("hash_op {label}"), || hash_op(&input));
        probe_log_seam(&format!("apply_op_to_state {label}"), || {
            apply_op_to_state(&valid_state_json(), &input)
        });
        probe_log_seam(&format!("validate_op_against_state {label}"), || {
            validate_op_against_state(&valid_state_json(), &input).map(|()| "ok".to_string())
        });
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn canonicalize_log_refusal_is_structured_and_round_trips() {
    for (label, input) in hostile_logs() {
        if let Err(refusal) = canonicalize_log(&input) {
            let json = canonical::parse(&refusal).unwrap_or_else(|e| {
                panic!("{label}: canonicalize_log must refuse with structured JSON, got raw: {refusal} ({e})")
            });
            match json {
                Json::Object(map) => {
                    assert_eq!(
                        map.get("rule"),
                        Some(&Json::String("corrupt_log_line".to_string())),
                        "{label}: the load-seam refusal rule is pinned"
                    );
                    assert!(
                        matches!(map.get("path"), Some(Json::String(p)) if !p.is_empty()),
                        "{label}: the refusal carries the byte detail"
                    );
                }
                _ => panic!("{label}: refusal JSON is not an object: {refusal}"),
            }
        }
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn strict_parse_and_relay_refusals_carry_their_named_rule() {
    for (label, input) in hostile_logs() {
        if let Err(detail) = parse_log_strict(&input) {
            assert!(
                detail.starts_with("line at byte "),
                "{label}: strict parse refuses with a byte offset, got: {detail}"
            );
        }
        if let Err(detail) = relay_sync(&input, FIXTURE) {
            assert!(
                detail.starts_with("relay_malformed:"),
                "{label}: the relay names its refusal, got: {detail}"
            );
        }
    }
}

/// The named-rule extractor: a refusal that parses as canonical JSON must be
/// an object naming its rule. Returns the rule when it does; None when the
/// refusal is raw prose (the documented parse-detail shape).
fn refusal_rule(result: &Result<(), String>) -> Option<String> {
    let refusal = result.as_ref().err()?;
    let Ok(Json::Object(map)) = canonical::parse(refusal) else {
        return None;
    };
    match map.get("rule") {
        Some(Json::String(rule)) => Some(rule.clone()),
        _ => None,
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn grammar_refusals_are_structured_json_when_parseable() {
    for (label, input) in hostile_states() {
        let result = validate_state(&input);
        if let Err(refusal) = &result {
            let parseable = canonical::parse(refusal).is_ok();
            assert!(
                !parseable || refusal_rule(&result).is_some(),
                "{label}: a parseable refusal must name its rule: {refusal}"
            );
        }
    }
    for (label, input) in hostile_ops() {
        let result = validate_op_against_state(&valid_state_json(), &input);
        if let Err(refusal) = &result {
            let parseable = canonical::parse(refusal).is_ok();
            assert!(
                !parseable || refusal_rule(&result).is_some(),
                "{label}: a parseable refusal must name its rule: {refusal}"
            );
        }
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn analyze_events_refuses_unordered_logs_by_name() {
    let unordered = "{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":2,\"t\":1000,\"w\":\"human\"}\n{\"kind\":\"set\",\"payload\":{\"fields\":{\"x\":1},\"path\":\"box/1\"},\"seq\":1,\"t\":999,\"w\":\"human\"}\n";
    let refusal = analyze_events(unordered).unwrap_err();
    let json = canonical::parse(&refusal).unwrap();
    match json {
        Json::Object(map) => {
            assert_eq!(
                map.get("rule"),
                Some(&Json::String("analysis_unordered_log".to_string())),
                "the analysis seam refuses unordered logs by name"
            );
        }
        _ => panic!("analysis refusal must be structured: {refusal}"),
    }
    assert!(analyze_events(FIXTURE).is_ok(), "the ordered fixture analyzes");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_input_is_byte_neutral_after_the_matrix() {
    let virgin_fold = fold_events(FIXTURE).unwrap();
    for (label, input) in hostile_logs() {
        let _ = probe(&format!("poison {label}"), || fold_events(&input));
        let _ = probe(&format!("poison {label}"), || canonicalize_log(&input));
    }
    assert_eq!(
        fold_events(FIXTURE).unwrap(),
        virgin_fold,
        "hostile bytes must never poison the next valid fold"
    );

    let virgin_state = valid_state_json();
    for (label, input) in hostile_ops() {
        let _ = probe(&format!("poison op {label}"), || {
            validate_op_against_state(&virgin_state, &input).map(|()| "ok".to_string())
        });
    }
    assert!(
        validate_op_against_state(&virgin_state, &valid_op_json()).is_ok(),
        "a refused op leaves the next valid op valid"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_appends_write_zero_bytes_to_the_engines() {
    // A rejecting append leaves the log exactly as a virgin engine's — the
    // refusal is byte-neutral (the launch-loop law, at the engine seam).
    let mut hostile = LogEngine::new();
    let mut virgin = LogEngine::new();

    // Refused by the typed boundary by design (writer/kind/payload-shape
    // laws): must journal zero bytes.
    let refused_appends: Vec<(&str, &str, &str, &str)> = vec![
        ("robot", "mark_open", "box/1", "{}"),
        ("human", "explode", "box/1", "{}"),
        ("human", "mark_open", "box/1", "not json"),
        ("human", "mark_open", "box/1", "{\"x\":1.5}"),
    ];
    for (w, kind, path, fields) in &refused_appends {
        let label = format!("refused append {w}/{kind}/{path}");
        let _ = probe(&label, || hostile.append(1, w, kind, path, fields).map(|s| s.to_string()));
    }

    for i in 0..3u64 {
        let path = format!("box/{i}");
        for (kind, fields) in [("mark_open", "{}"), ("set", "{\"x\":10}"), ("mark_close", "{}")] {
            let label = format!("valid append {kind} {path}");
            probe_once(&label, || virgin.append(i * 3, "human", kind, &path, fields).map(|s| s.to_string()));
            probe_once(&label, || hostile.append(i * 3, "human", kind, &path, fields).map(|s| s.to_string()));
        }
    }

    assert_eq!(
        hostile.events(),
        virgin.events(),
        "hostile appends must journal zero bytes"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn path_hostile_appends_never_panic() {
    // Control-char and dotdot PATHS journal at the append boundary and stay
    // grammatically valid today: the path law is prefix-based
    // (validate_path_format checks wire:/motion:/expr:/content: forms only;
    // other names are legal document paths). The canonical serializer
    // escapes control bytes, so the bytes stay canonical. Recorded as an
    // observed-naming-law note (PM-03 DECIDE), not a defect: the seam
    // contract here is no-panic.
    let mut engine = LogEngine::new();
    for (w, kind, path, fields) in [
        ("human", "mark_open", "box/\u{1}", "{}"),
        ("human", "mark_open", "box/..", "{}"),
    ] {
        let label = format!("append {w}/{kind}/{path:?}");
        let _ = probe_once(&label, || engine.append(1, w, kind, path, fields).map(|s| s.to_string()));
    }
    assert!(
        engine.events().contains("box/.."),
        "the journal carries the hostile line; the grammar's prefix-based path law admits it"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn hostile_commits_write_zero_bytes_to_history() {
    let mut hostile = HistoryEngine::new();
    let mut virgin = HistoryEngine::new();

    let hostile_commits: Vec<(&str, &str)> = vec![
        ("not json", "not json"),
        ("empty object", "{}"),
        ("bad op", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/..\":{}}}"),
        ("float", "{\"name\":\"set\",\"from\":0,\"to\":1,\"fwd\":{\"box/9\":{\"x\":1.5}}}"),
    ];
    for (label, op_json) in &hostile_commits {
        let _ = probe(&format!("commit {label}"), || {
            hostile.commit("h", op_json).map(|()| "ok".to_string())
        });
    }
    assert_eq!(
        hostile.state(),
        virgin.state(),
        "a refused commit must journal zero bytes"
    );

    let op = valid_op_json();
    let label = "valid commit";
    probe_once(label, || virgin.commit("h", &op).map(|()| "ok".to_string()));
    probe_once(label, || hostile.commit("h", &op).map(|()| "ok".to_string()));
    assert_eq!(hostile.state(), virgin.state(), "identical after the valid commit");
    assert_eq!(
        hostile.can_undo(),
        virgin.can_undo(),
        "the DAG is identical, so undo availability is identical"
    );

    let label = "undo on empty";
    let mut empty = HistoryEngine::new();
    probe(label, || empty.undo());
}

#[cfg(not(target_arch = "wasm32"))]
#[test]
fn json_nesting_is_refused_by_name_beyond_the_depth_cap() {
    // RED-first history: nesting at depth 200 used to parse Ok — the parser
    // was unbounded-recursive (a SIGSEGV-class input). The depth cap
    // (canonical.rs MAX_PARSE_DEPTH = 128) refuses by name from depth 129;
    // the recursion stops at the cap, so even 65k-deep input is safe to
    // probe.
    for depth in [128usize, 200, 4096, 65_536] {
        let label = format!("parse nested {depth}");
        let result = probe(&label, || {
            canonical::parse(&nested_object(depth, "v")).map(|_| "ok".to_string())
        });
        assert!(
            result.is_none(),
            "nesting beyond the cap must refuse by name: depth {depth}"
        );
    }
    for depth in [0usize, 32, 127] {
        let label = format!("parse nested {depth}");
        let result = probe(&label, || {
            canonical::parse(&nested_object(depth, "v")).map(|_| "ok".to_string())
        });
        assert!(result.is_some(), "nesting within the cap must parse: depth {depth}");
    }
}

#[cfg(not(target_arch = "wasm32"))]
#[test]
fn writer_and_kind_and_payload_boundaries_refuse_hostile_spellings() {
    // The typed engine boundary: hostile spellings refuse before any byte is
    // written, and the refusals are deterministic prose, never a panic.
    assert!(Writer::from_str("robot").is_err());
    assert!(Kind::from_str("explode").is_err());
    assert!(Payload::from_json(&Json::Null).is_err());
    assert!(Payload::from_json(&Json::Object(BTreeMap::new())).is_err());
    assert!(Writer::from_str("\u{1}").is_err());
    assert!(Kind::from_str("\u{0}").is_err());
}

#[cfg(not(target_arch = "wasm32"))]
#[test]
fn native_analysis_is_safe_on_unordered_seq_logs() {
    // The parked op-root fix (sweep-13 hostile fold): coalesce assigns
    // Op.from/to from the EVENT's SEQ, while Analysis indexes the events
    // SLICE by position. On canonical logs seq == position (dense from 0),
    // so the two coincide; on unordered/dup-seq logs they diverge and native
    // Analysis PANICS index-out-of-bounds (analysis.rs indexes
    // events[op.from]). The wasm seam refuses by name; the root fix makes
    // from/to slice positions, in-bounds by construction.
    use valoric_core::analysis::Analysis;
    use valoric_core::event::Event;

    let ev = |seq: u64, t: u64, path: &str| Event {
        seq,
        t,
        w: Writer::Human,
        kind: Kind::Set,
        payload: Payload {
            path: path.to_owned(),
            fields: BTreeMap::from([("x".to_owned(), Some(1_i64))]),
        },
    };
    // Recorded seqs (5 and 3) are neither dense nor position-aligned — a
    // canonical-parse-valid but unordered log. Both indices escape the slice.
    let unordered = [ev(5, 0, "a"), ev(3, 10, "b")];
    let dup_seq = [ev(4, 0, "a"), ev(4, 10, "b")];

    for (label, events) in [("unordered", &unordered), ("dup-seq", &dup_seq)] {
        let per_op = catch_unwind(AssertUnwindSafe(|| Analysis::per_op_stats(events)));
        assert!(per_op.is_ok(), "{label}: native per_op_stats must not panic — Op.from/to are slice positions");
        let stats = per_op.expect("refused to panic");
        assert_eq!(stats.len(), 2, "{label}: both ops derive stats");
        for stat in &stats {
            assert!(stat.event_count >= 1, "{label}: event count derives from in-bounds positions");
        }
        let intervals = catch_unwind(AssertUnwindSafe(|| Analysis::inter_op_intervals(events)));
        assert!(intervals.is_ok(), "{label}: native inter_op_intervals must not panic");
        let breakdown = catch_unwind(AssertUnwindSafe(|| Analysis::per_writer_breakdown(events)));
        assert!(breakdown.is_ok(), "{label}: native per_writer_breakdown must not panic");
        let breakdown = breakdown.expect("refused to panic");
        assert_eq!(
            breakdown.get(&Writer::Human).map(|s| s.ops_count),
            Some(2),
            "{label}: both ops counted for the human writer"
        );
    }

    // The fix is observable in the op positions themselves: from/to stay
    // in-bounds by construction, and the first op opens at position 0.
    let ops = valoric_core::op::coalesce(&unordered);
    assert_eq!(ops.len(), 2, "two ops, two groups");
    assert_eq!(ops[0].from, 0, "from is the slice position, not the recorded seq (5)");
    assert_eq!(ops[1].from, 1, "from is the slice position, not the recorded seq (3)");
    assert!(ops[0].to <= ops[0].from + 2 && ops[1].to <= ops[1].from + 2, "to stays in-bounds");
}
