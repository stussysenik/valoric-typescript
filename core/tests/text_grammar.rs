use valoric_core::{Refusal, validate_op};
use valoric_core::fold::State;
use valoric_core::op::Op;
use valoric_core::wasm::{fold_events, validate_state};

/// A one-line NDJSON log carrying a single set op for `path`.
fn set_line(seq: u64, path: &str) -> String {
    format!(
        "{{\"seq\":{seq},\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{{\"path\":\"{path}\",\"fields\":{{\"active\":1}}}}}}\n"
    )
}

#[test]
fn text_grammar_refuses_malformed_percent_escapes() {
    // A bare '%' not followed by two hex digits is unescaped input — refused
    // by name so a grammar-valid content path is always decodable by the
    // emitters (sweep-13 FINDING 2: decodeURIComponent throws on these).
    for path in [
        "content:root/0/100%",
        "content:root/0/%ZZ",
        "content:root/0/hello%",
        "content:root/0/%2",
        "content:root/0/%",
    ] {
        let state = fold_events(&set_line(1, path)).expect("the fold is mechanical");
        let refusal = validate_state(&state).expect_err("malformed escape must refuse");
        assert!(
            refusal.contains("text_unescaped"),
            "{path}: expected text_unescaped, got {refusal}"
        );
    }

    // A well-formed escape stays valid — with its anchor present.
    let anchored = format!(
        "{{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{{\"path\":\"root\",\"fields\":{{\"tag\":0}}}}}}\n{{\"seq\":2,\"t\":101,\"w\":\"human\",\"kind\":\"set\",\"payload\":{{\"path\":\"root/0\",\"fields\":{{\"tag\":0}}}}}}\n{}",
        set_line(3, "content:root/0/Hello%20World")
    );
    let state = fold_events(&anchored).expect("fold");
    assert!(validate_state(&state).is_ok(), "valid escape stays valid");
}

#[test]
fn text_grammar_requires_an_anchor_node() {
    // The proposal's text_unanchored covers a MISSING anchor, not just an
    // empty one — a ghost anchor otherwise folds silently and the text never
    // renders (sweep-13 FINDING 3).
    let state = fold_events(&set_line(1, "content:ghost/Hello")).expect("fold");
    let refusal = validate_state(&state).expect_err("ghost anchor must refuse");
    assert!(
        refusal.contains("text_unanchored"),
        "got {refusal}"
    );

    // Anchored text folds valid: the anchor node and the content node arrive
    // in the same log.
    let log = format!(
        "{{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{{\"path\":\"root\",\"fields\":{{\"tag\":0}}}}}}\n{}",
        set_line(2, "content:root/Hello%20World")
    );
    let state = fold_events(&log).expect("fold");
    assert!(validate_state(&state).is_ok(), "anchored text folds valid");
}

#[test]
fn text_grammar_refusals() {
    let state = State::default();
    
    // 1. Valid text
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:root/0/Hello%20World".to_string(), std::collections::BTreeMap::new());
    assert!(validate_op(&state, &op).is_ok());

    // 2. Unanchored text
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:Hello".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_unanchored", "content:Hello")));

    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:/Hello".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_unanchored", "content:/Hello")));

    // 3. Text too long
    let long_text = "A".repeat(257);
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert(format!("content:root/0/{}", long_text), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_too_long", &format!("content:root/0/{}", long_text))));

    // 4. Text unescaped
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:root/0/Hello World".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_unescaped", "content:root/0/Hello World")));

    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:root/0/Hello\nWorld".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_unescaped", "content:root/0/Hello\nWorld")));
    
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:root/0/Café".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_unescaped", "content:root/0/Café")));

    // 5. Rich text
    let mut op = Op { id: String::new(), name: String::new(), from: 0, to: 0, fwd: std::collections::BTreeMap::new(), inv: std::collections::BTreeMap::new() };
    op.fwd.insert("content:root/0/%3Cb%3EHello%3C%2Fb%3E".to_string(), std::collections::BTreeMap::new());
    assert_eq!(validate_op(&state, &op), Err(Refusal::new("text_rich", "content:root/0/%3Cb%3EHello%3C%2Fb%3E")));
}
