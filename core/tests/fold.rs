//! tasks.md §3.2 — the fold never reads wall time, and replay from genesis is
//! deterministic. Every test here runs on both legs: native `cargo test` and
//! `wasm-pack test --node`, from this one file.

use valoric_core::{Kind, Log, Payload, Writer, fold};

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn timestamps_do_not_affect_state() {
    let straight = fold(scenario(|i| 1_000 + i).events());
    let scrambled = fold(scenario(|i| 9_999_999 - i.wrapping_mul(7)).events());
    let flat = fold(scenario(|_| 0).events());

    assert_eq!(straight.canonical(), scrambled.canonical(), "`t` leaked into the fold");
    assert_eq!(straight.canonical(), flat.canonical(), "`t` leaked into the fold");
    assert!(!straight.canonical().is_empty(), "the scenario folded to nothing");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn replay_is_deterministic_from_genesis() {
    let log = scenario(|i| 1_000 + i);
    let first = fold(log.events()).canonical();
    for run in 0..100 {
        assert_eq!(fold(log.events()).canonical(), first, "run {run} diverged");
    }
}

/// The two legs assert the same literal, so `cargo test` and `wasm-pack test --node`
/// together prove the state is byte-identical *across* legs, not merely stable within
/// one. A change here is a format break and must be argued for, never re-pasted.
const SCENARIO_FINGERPRINT: u64 = 13_841_055_442_003_560_490;

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_folded_state_is_byte_identical_on_every_leg() {
    assert_eq!(fnv1a(fold(scenario(|i| 1_000 + i).events()).canonical().as_bytes()), SCENARIO_FINGERPRINT);
}

/// FNV-1a. Present so a byte difference is a failing assertion rather than a diff a
/// human has to read.
fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn marks_carry_no_state() {
    let mut marked = Log::new();
    marked.append(1, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    marked.append(2, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 148));
    marked.append(3, Writer::Human, Kind::MarkClose, Payload::at("box/1"));

    let mut bare = Log::new();
    bare.append(2, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 148));

    assert_eq!(fold(marked.events()).canonical(), fold(bare.events()).canonical());
    assert_eq!(fold(marked.events()).field("box/1", "x"), Some(148));
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn a_later_write_wins_and_untouched_fields_survive() {
    let mut log = Log::new();
    log.append(1, Writer::Human, Kind::Set, Payload::at("a").with("x", 1).with("y", 2));
    log.append(2, Writer::Golem, Kind::Set, Payload::at("a").with("x", 9));

    let state = fold(log.events());
    assert_eq!(state.field("a", "x"), Some(9), "the later write wins");
    assert_eq!(state.field("a", "y"), Some(2), "an untouched field survives");
    assert_eq!(state.len(), 1);
}

/// The same 600-event shape every time, with `t` supplied by the caller — so the only
/// difference between two scenarios is wall time.
fn scenario(t_at: fn(u64) -> u64) -> Log {
    let writers = [Writer::Human, Writer::Golem, Writer::Import];
    let mut log = Log::new();
    let mut noise = 12_345_u64;
    for i in 0..600_u64 {
        noise = noise.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        let path = format!("box/{}", noise % 17);
        let kind = match i % 20 {
            0 => Kind::MarkOpen,
            19 => Kind::MarkClose,
            _ => Kind::Set,
        };
        let payload = Payload::at(&path)
            .with("x", (noise >> 33) as i64)
            .with("y", (noise >> 17 & 0xffff) as i64);
        log.append(t_at(i), writers[(i % 3) as usize], kind, payload);
    }
    log
}
