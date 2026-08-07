//! relay (openspec/changes/relay tasks.md 1.2) — the pure relay, on both legs.
//!
//! The relay is the merge law's transport: `relay_sync(cache, client)` unites
//! two logs with the existing spellings, so every law here reduces to laws the
//! merge test already holds. What is new is the seam: sync-order invariance
//! (commutativity through a relay), client-after-sync (a push is a pull),
//! idempotent re-sync, and the multiset containment the relay owes the caller —
//! it may reorder and dedupe, never invent. Every test runs on both legs from
//! this one file and both legs assert the same pinned literal.

use valoric_core::{Event, Kind, Payload, Writer, fold, merge, parse_log, serialize_log};
use valoric_core::relay::relay_sync;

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
/// conflicts and full ties are common — the relay must survive both.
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

/// Every event in the response came from an input — the relay fabricates
/// nothing. A multiset comparison: the response may reorder and dedupe, never
/// invent.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_response_events_are_a_submultiset_of_the_inputs() {
    let mut rng = Rng(0xdead_beef_0bad_cafe);
    for run in 0..50 {
        let a = random_log(&mut rng, 10);
        let b = random_log(&mut rng, 10);
        let response = parse_log(&relay_sync(&bytes(&a), &bytes(&b)).expect("canonical inputs"));

        let mut bag: Vec<(u64, String, String, String)> = a
            .iter()
            .chain(b.iter())
            .map(|e| (e.t, e.w.as_str().into(), e.kind.as_str().into(), format!("{:?}", e.payload)))
            .collect();
        for event in &response {
            let key = (event.t, event.w.as_str().into(), event.kind.as_str().into(), format!("{:?}", event.payload));
            let idx = bag.iter().position(|k| k == &key);
            assert!(idx.is_some(), "run {run}: the relay fabricated an event");
            bag.remove(idx.unwrap());
        }
    }
}

/// Sync-order invariance: relaying a then b is byte-identical to relaying b
/// then a, and both fold to the same state.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn sync_order_is_irrelevant() {
    let mut rng = Rng(0x0123_4567_89ab_cdef);
    for run in 0..50 {
        let a = bytes(&random_log(&mut rng, 8));
        let b = bytes(&random_log(&mut rng, 8));
        let ab = relay_sync(&relay_sync("", &a).expect("canonical"), &b).expect("canonical");
        let ba = relay_sync(&relay_sync("", &b).expect("canonical"), &a).expect("canonical");
        assert_eq!(ab, ba, "run {run}: sync order changed the merged bytes");
        assert_eq!(fold(&parse_log(&ab)).canonical(), fold(&parse_log(&ba)).canonical());
    }
}

/// Client-after-sync: merging the response into the client's log equals the
/// cache the relay now holds — a push is a pull.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn client_after_sync_converges_to_the_cache() {
    let mut rng = Rng(0xfedc_ba98_7654_3210);
    for run in 0..50 {
        let cache = bytes(&random_log(&mut rng, 10));
        let client = bytes(&random_log(&mut rng, 10));
        let response = relay_sync(&cache, &client).expect("canonical inputs");
        let client_final = merge(&parse_log(&client), &parse_log(&response));
        let cache_final = parse_log(&relay_sync(&cache, &client).expect("canonical"));
        assert_eq!(
            bytes(&client_final),
            bytes(&cache_final),
            "run {run}: the client and the relay hold different logs"
        );
    }
}

/// Idempotent re-sync: a converged pair produces zero new bytes.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn resync_is_idempotent() {
    let mut rng = Rng(0x1020_3040_5060_7080);
    for run in 0..50 {
        let cache = bytes(&random_log(&mut rng, 10));
        let client = bytes(&random_log(&mut rng, 10));
        let once = relay_sync(&cache, &client).expect("canonical");
        let twice = relay_sync(&once, &once).expect("canonical");
        assert_eq!(once, twice, "run {run}: re-syncing a converged pair changed bytes");
    }
}

/// An empty client pull returns the whole cache — a first run needs no second
/// endpoint.
#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn an_empty_push_is_a_pull() {
    let cache = bytes(&random_log(&mut Rng(0xa5a5_a5a5_a5a5_a5a5), 8));
    let response = relay_sync(&cache, "").expect("canonical");
    assert_eq!(response, cache, "pulling with an empty log must return the cache unchanged");
}

// ---------------------------------------------------------------------------
// Cross-leg byte identity (tasks.md 1.2) — both legs assert the same literal,
// so together they prove the relay bytes are identical on native and wasm32.
// ---------------------------------------------------------------------------

/// FNV-1a over a fixed relay response. A change here is a relay-byte break and
/// must be argued for, never re-pasted. Seed 7 (not merge.rs's 42) so this pin
/// is independent evidence, not a copy of the merge pin.
const RELAY_FINGERPRINT: u64 = 11_169_991_100_072_725_259;

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn relay_bytes_are_byte_identical_on_every_leg() {
    let mut rng = Rng(7);
    let cache = bytes(&random_log(&mut rng, 12));
    let client = bytes(&random_log(&mut rng, 12));
    let response = relay_sync(&cache, &client).expect("canonical inputs");
    assert_eq!(fnv1a(response.as_bytes()), RELAY_FINGERPRINT);
}

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}
