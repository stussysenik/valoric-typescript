//! Format freeze boundary (lane 23, openspec/changes/ledger) — the v0.1.0
//! wire bytes must parse and fold identically at every release boundary.
//! `core/tests/merge.rs` pins the same bytes on the native leg; this file
//! proves the claim through the browser-leg wasm binding, the surface a
//! released document actually crosses. A release that drifts the format
//! turns these tests red before the store does.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initWasm, foldEvents, canonicalizeLog, type State } from './canvas/binding.ts';

// The exact bytes of core/tests/fixtures/v0.1.0.log — one canonical spelling,
// copied so this test never reads another lane's file.
const FIXTURE = [
  '{"kind":"mark_open","payload":{"fields":{},"path":"box/1"},"seq":0,"t":1000,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"x":10,"y":20},"path":"box/1"},"seq":1,"t":1010,"w":"human"}',
  '{"kind":"mark_close","payload":{"fields":{},"path":"box/1"},"seq":2,"t":1020,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"x":32,"y":48},"path":"box/2"},"seq":3,"t":2000,"w":"golem"}',
  '{"kind":"set","payload":{"fields":{"h":80,"w":120,"x":8,"y":12},"path":"box/3"},"seq":4,"t":3000,"w":"import"}',
  '{"kind":"set","payload":{"fields":{"h":90,"w":160},"path":"box/1"},"seq":5,"t":1500,"w":"human"}',
].join('\n') + '\n';

// SHA-256 of FIXTURE, pinned to the native leg's pin (core/tests/merge.rs).
// Re-pinning is a decision, not an edit.
const FIXTURE_SHA256 = '5e0e4aaf76fc2d2cfb11a6192def816d1afa7cc744c031131479652b5d875ee4';

// The state the fixture was written to produce: a human drag (box/1), a golem
// proposal (box/2), an import (box/3), and a second human write to box/1.
const PINNED_STATE: State = {
  'box/1': { h: 90, w: 160, x: 10, y: 20 },
  'box/2': { x: 32, y: 48 },
  'box/3': { h: 80, w: 120, x: 8, y: 12 },
};

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

test('format freeze: the v0.1.0 fixture is the pinned bytes', async () => {
  await initWasm();
  assert.equal(
    sha256(FIXTURE),
    FIXTURE_SHA256,
    'the fixture bytes must match the pin — a re-pin is a decision',
  );
});

test('format freeze: the v0.1.0 fixture round-trips byte-identically through the parse boundary', async () => {
  await initWasm();
  assert.equal(
    canonicalizeLog(FIXTURE),
    FIXTURE,
    'parse -> serialize must be the identity on v0.1.0 bytes',
  );
});

test('format freeze: the v0.1.0 fixture folds to the pinned state', async () => {
  await initWasm();
  assert.deepEqual(foldEvents(FIXTURE), PINNED_STATE);
  assert.equal(foldEvents(FIXTURE)['box/1']?.x, 10, 'the drag writes survive the later set');
  assert.equal(foldEvents(FIXTURE)['box/1']?.w, 160);
});

test('format freeze: a drifted byte fails red — the boundary can catch drift', async () => {
  await initWasm();
  const drifted = FIXTURE.replace('"x":10', '"x":11');
  assert.notEqual(sha256(drifted), FIXTURE_SHA256, 'the pin must reject drifted bytes');
  assert.notDeepEqual(foldEvents(drifted), PINNED_STATE, 'the fold must reject drifted bytes');
});
