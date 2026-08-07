//! merge (v1.0.0) — the format freeze and the merge law.
//!
//! Freeze gate (tasks.md 1.2): the pinned v0.1.0 fixture parses, folds, and
//! re-serializes byte-identically on both legs; its SHA-256 is a pinned
//! literal. Merge law (tasks.md 2.2): commutativity, idempotence,
//! associativity, dedupe — every test here runs on both legs (native
//! `cargo test` and `wasm-pack test --node`) from this one file, and both
//! legs assert the same pinned literals.

use valoric_core::{Event, Kind, Log, Payload, Writer, fold, merge, parse_log, serialize_log};
use valoric_core::canonical::sha256;

/// The frozen v0.1.0 bytes. A change here is a format break and must be
/// argued for, never re-pasted (T12).
const FIXTURE: &str = include_str!("fixtures/v0.1.0.log");

/// SHA-256 of `FIXTURE`, computed with an independent tool and asserted by
/// both legs — the core's own `sha256` must agree with the pin, and the pin
/// must match the file. Re-pinning is a decision, not an edit.
const FIXTURE_SHA256: &str = "5e0e4aaf76fc2d2cfb11a6192def816d1afa7cc744c031131479652b5d875ee4";

/// The state the fixture was written to produce: a human drag (box/1), a golem
/// proposal (box/2), an import (box/3), and a second human write to box/1.
const FIXTURE_STATE: &str = "box/1\n\th=90\n\tw=160\n\tx=10\n\ty=20\nbox/2\n\tx=32\n\ty=48\nbox/3\n\th=80\n\tw=120\n\tx=8\n\ty=12\n";

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_v010_fixture_parses_and_folds_to_its_intended_state() {
    let events = parse_log(FIXTURE);
    assert_eq!(events.len(), 6, "the fixture must contain all six events");
    assert_eq!(fold(&events).canonical(), FIXTURE_STATE);
    assert_eq!(fold(&events).field("box/1", "x"), Some(10));
    assert_eq!(fold(&events).field("box/1", "w"), Some(160));
    assert_eq!(fold(&events).field("box/2", "y"), Some(48));
    assert_eq!(fold(&events).field("box/3", "h"), Some(80));
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_v010_fixture_reserializes_byte_identically() {
    let roundtrip = serialize_log(&parse_log(FIXTURE));
    assert_eq!(roundtrip, FIXTURE, "parse→serialize must be the identity on v0.1.0 bytes");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_v010_fixture_sha256_is_pinned() {
    assert_eq!(sha256(FIXTURE.as_bytes()), FIXTURE_SHA256);
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_fixture_equals_serialize_log_of_the_same_events_fresh() {
    let mut log = Log::new();
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    log.append(1020, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    log.append(2000, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 32).with("y", 48));
    log.append(
        3000,
        Writer::Import,
        Kind::Set,
        Payload::at("box/3").with("x", 8).with("y", 12).with("w", 120).with("h", 80),
    );
    log.append(1500, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    assert_eq!(serialize_log(log.events()), FIXTURE, "format drift in either direction fails here");
}

// ---------------------------------------------------------------------------
// The merge law
// ---------------------------------------------------------------------------

/// Deterministic PRNG — no external dependency, identical on both legs.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
}

/// A random log over 3 paths × 2 fields with a tiny `t` range, so same-field
/// conflicts and full ties are common — the merge must resolve them
/// deterministically. Emits removes (null payloads) alongside sets: the merge
/// law holds over the delete verb too (removal, openspec/changes/removal).
fn random_log(rng: &mut Rng, max_events: usize) -> Vec<Event> {
    let paths = ["box/0", "box/1", "box/2"];
    let fields = ["x", "y"];
    let writers = [Writer::Human, Writer::Golem, Writer::Import];
    let kinds = [Kind::MarkOpen, Kind::Set, Kind::Remove, Kind::MarkClose];
    let n = (rng.next() % (max_events as u64 + 1)) as usize;
    let mut events = Vec::with_capacity(n);
    for seq in 0..n as u64 {
        let kind = kinds[(rng.next() % 4) as usize];
        let mut payload = Payload::at(paths[(rng.next() % 3) as usize]);
        if kind == Kind::Remove {
            if rng.next().is_multiple_of(2) {
                payload = payload.absent(fields[(rng.next() % 2) as usize]);
            }
        } else if rng.next().is_multiple_of(2) {
            payload = payload.with(fields[(rng.next() % 2) as usize], (rng.next() % 16) as i64);
        }
        events.push(Event {
            seq,
            t: rng.next() % 8,
            w: writers[(rng.next() % 3) as usize],
            kind,
            payload,
        });
    }
    events
}

fn bytes(events: &[Event]) -> String {
    serialize_log(events)
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merge_is_commutative_for_disjoint_and_same_field_logs() {
    let mut rng = Rng(0x5eed_c0de_f00d_1234);
    for run in 0..50 {
        let a = random_log(&mut rng, 10);
        let b = random_log(&mut rng, 10);
        let ab = merge(&a, &b);
        let ba = merge(&b, &a);
        assert_eq!(bytes(&ab), bytes(&ba), "run {run}: merge(a,b) != merge(b,a)");
        assert_eq!(
            fold(&ab).canonical(),
            fold(&ba).canonical(),
            "run {run}: folded states differ"
        );
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merge_is_idempotent() {
    let mut rng = Rng(0xabcd_ef01_2345_6789);
    for run in 0..50 {
        let a = random_log(&mut rng, 10);
        let b = random_log(&mut rng, 10);
        let ab = merge(&a, &b);
        assert_eq!(bytes(&merge(&a, &ab)), bytes(&ab), "run {run}: re-merging changed bytes");
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merge_is_associative() {
    let mut rng = Rng(0x1357_9bdf_2468_ace0);
    for run in 0..50 {
        let a = random_log(&mut rng, 8);
        let b = random_log(&mut rng, 8);
        let c = random_log(&mut rng, 8);
        let left = merge(&merge(&a, &b), &c);
        let right = merge(&a, &merge(&b, &c));
        assert_eq!(bytes(&left), bytes(&right), "run {run}: association order matters");
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merge_dedupes_by_content_not_by_seq() {
    let mut rng = Rng(0xfeed_face_dead_beef);
    for run in 0..50 {
        let a = random_log(&mut rng, 10);
        let b = random_log(&mut rng, 10);
        let merged = merge(&a, &b);
        let mut seen = Vec::new();
        for event in &merged {
            let key = (event.t, event.w.as_str(), event.kind.as_str(), event.payload.clone());
            assert!(
                !seen.contains(&key),
                "run {run}: a content appears twice in the merged log — seq is not identity"
            );
            seen.push(key);
        }
        assert_eq!(bytes(&merged), bytes(&merge(&merged, &merged)), "run {run}: merged log is not canonical");
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn two_machines_writing_the_same_bytes_merge_to_one_event() {
    let mut machine_a = Log::new();
    let mut machine_b = Log::new();
    machine_a.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    let write = Payload::at("box/1").with("x", 5);
    machine_a.append(1010, Writer::Human, Kind::Set, write.clone());
    machine_a.append(1020, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    machine_b.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    machine_b.append(1010, Writer::Human, Kind::Set, write);
    machine_b.append(1020, Writer::Human, Kind::MarkClose, Payload::at("box/1"));

    let merged = merge(machine_a.events(), machine_b.events());
    assert_eq!(merged.len(), 3, "byte-identical events appear exactly once");
    assert_eq!(fold(&merged).canonical(), fold(machine_a.events()).canonical());
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn same_field_conflict_resolves_by_lww_and_the_loser_stays() {
    let mut machine_a = Log::new();
    let mut machine_b = Log::new();
    machine_a.append(500, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 1));
    machine_b.append(900, Writer::Golem, Kind::Set, Payload::at("box/1").with("x", 2));

    let merged = merge(machine_a.events(), machine_b.events());
    assert_eq!(fold(&merged).field("box/1", "x"), Some(2), "greater t wins the field");
    let lines = bytes(&merged);
    assert!(lines.contains(r#""fields":{"x":1}"#), "the losing write stays as readable history");
    assert!(lines.contains(r#""fields":{"x":2}"#), "the winning write is present");
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merge_renumbers_seq_densely_from_zero() {
    let a = random_log(&mut Rng(1), 6);
    let b = random_log(&mut Rng(2), 6);
    let merged = merge(&a, &b);
    for (i, event) in merged.iter().enumerate() {
        assert_eq!(event.seq, i as u64, "seq must be dense from 0");
    }
}

// ---------------------------------------------------------------------------
// Cross-leg byte identity (tasks.md 4.1) — both legs assert the same literal,
// so together they prove the merged bytes are identical on native and wasm32.
// ---------------------------------------------------------------------------

/// FNV-1a over the merged bytes of a fixed pair. A change here is a merge-byte
/// break and must be argued for, never re-pasted. Re-pinned for the removal
/// generator (NOTES.md decision 6): the old literal described a test set that
/// could not journal removals.
const MERGE_FINGERPRINT: u64 = 16_958_348_345_293_197_380;

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn merged_bytes_are_byte_identical_on_every_leg() {
    let mut rng = Rng(42);
    let a = random_log(&mut rng, 12);
    let b = random_log(&mut rng, 12);
    let merged = merge(&a, &b);
    assert_eq!(fnv1a(bytes(&merged).as_bytes()), MERGE_FINGERPRINT);
}

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}
