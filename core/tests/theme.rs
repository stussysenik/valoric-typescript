//! design-system 2.1 — the theme node: the closed token set and its refusals.
//! Runs on both legs. The module is included by path (it is not yet registered
//! in lib.rs — that registration is an ownership note for PM-03); the rest of
//! the crate's law is exercised through the public API.

#[path = "../src/theme.rs"]
mod theme;

use std::collections::BTreeMap;
use valoric_core::{
    Kind, Log, Payload, Writer, apply_op, coalesce, fold, invert,
};

fn fields(pairs: &[(&str, i64)]) -> BTreeMap<String, i64> {
    pairs.iter().map(|(k, v)| ((*k).to_owned(), *v)).collect()
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn working_set_is_closed_and_valid() {
    for (name, _value) in theme::WORKING_SET {
        assert!(
            theme::TOKENS.iter().any(|t| t.name == *name),
            "working-set token not in the closed set: {name}"
        );
    }
    assert!(theme::validate(&theme::working_set_map()).is_ok());
    assert_eq!(
        theme::SPACING,
        &[2, 4, 8, 12, 16, 24, 32, 48, 64],
        "the spacing scale drifted from DESIGN.md"
    );
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn unknown_token_is_refused_by_name() {
    let res = theme::validate(&fields(&[("color:neon", 0x00FF00)])).unwrap_err();
    assert_eq!(res.rule, "unknown_theme_token");
    assert_eq!(res.path, "theme");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn color_bounds_are_closed() {
    let too_big = theme::validate(&fields(&[("color:bg", 0x1_000000)])).unwrap_err();
    assert_eq!(too_big.rule, "invalid_theme_color");
    let negative = theme::validate(&fields(&[("color:bg", -1)])).unwrap_err();
    assert_eq!(negative.rule, "invalid_theme_color");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn px_and_ms_bounds_are_closed() {
    let px = theme::validate(&fields(&[("type:body", -2)])).unwrap_err();
    assert_eq!(px.rule, "invalid_theme_px");
    let ms = theme::validate(&fields(&[("motion:base", -10)])).unwrap_err();
    assert_eq!(ms.rule, "invalid_theme_duration");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn active_indexes_the_closed_palette_registry() {
    assert_eq!(theme::PALETTES, &["dark"], "the palette registry drifted");
    assert_eq!(
        theme::ACTIVE_PATH, "theme:active",
        "the pointer path the gate pins is the theme node + the active field"
    );
    assert!(theme::validate(&fields(&[("active", 0)])).is_ok());
    let out = theme::validate(&fields(&[("active", 1)])).unwrap_err();
    assert_eq!(out.rule, "unknown_theme");
    let negative = theme::validate(&fields(&[("active", -1)])).unwrap_err();
    assert_eq!(negative.rule, "unknown_theme");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn set_theme_active_is_one_op_and_undoable() {
    let mut log = Log::new();
    log.append(1, Writer::Human, Kind::Set, Payload::at("theme").with("active", 0));
    let ops = coalesce(log.events());
    assert_eq!(ops.len(), 1, "a theme switch must coalesce to one op");
    assert_eq!(ops[0].name, "set:theme");

    let state = fold(log.events());
    assert_eq!(state.field("theme", "active"), Some(0));
    assert!(theme::validate(&state.node("theme").unwrap().clone()).is_ok());

    let undone = apply_op(&state, &invert(&ops[0]));
    assert_eq!(undone.field("theme", "active"), None, "undo must restore the absence");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn theme_folds_deterministically_with_tokens_present() {
    let build = || {
        let mut log = Log::new();
        for (i, (name, value)) in theme::WORKING_SET.iter().enumerate() {
            log.append(i as u64 + 1, Writer::Golem, Kind::Set,
                Payload::at("theme").with(name, *value));
        }
        log.append(1000, Writer::Human, Kind::Set, Payload::at("theme").with("active", 0));
        fold(log.events()).canonical()
    };
    assert_eq!(build(), build(), "replay diverged with tokens present");
    let state = fold(&theme_log());
    assert!(theme::validate(&state.node("theme").unwrap().clone()).is_ok());
}

fn theme_log() -> Vec<valoric_core::Event> {
    let mut log = Log::new();
    for (i, (name, value)) in theme::WORKING_SET.iter().enumerate() {
        log.append(i as u64 + 1, Writer::Golem, Kind::Set,
            Payload::at("theme").with(name, *value));
    }
    log.append(1000, Writer::Human, Kind::Set, Payload::at("theme").with("active", 0));
    log.events().to_vec()
}
