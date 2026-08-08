use valoric_core::{Refusal, validate_op};
use valoric_core::fold::State;
use valoric_core::op::Op;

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
