//! The relay (openspec/changes/relay tasks.md 1.1) — the round trip without
//! new math.
//!
//! A sync is one merge: the client's log and the cache's log are united by the
//! closed merge law (v1.0.0), so the relay fabricates no event, reorders by the
//! recorded data, and reads no wall clock. The response is the merged canonical
//! log; the client merges again locally, and commutativity makes sync order
//! irrelevant.

use crate::canonical::{parse_log, serialize_log};
use crate::merge::merge;

/// The pure relay: cache bytes in, client bytes in, merged canonical NDJSON out.
///
/// Both inputs are canonicalized with the existing spellings (`parse_log`
/// drops a torn trailing line, `serialize_log` re-serializes canonically), so
/// a store file or a device log can be handed over without a second format.
#[must_use]
pub fn relay_sync(cache: &str, client: &str) -> String {
    let union = merge(&parse_log(cache), &parse_log(client));
    serialize_log(&union)
}
