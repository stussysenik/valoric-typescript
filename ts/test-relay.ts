//! The relay seam (openspec/changes/relay tasks.md 1.3) — the strict TS
//! wrapper over the wasm `relay_sync` export. The through-relay law, the
//! no-fabrication law, and the cross-leg pin, from the browser leg. The
//! sync-project half (tasks.md 3.3) tests the Call seam and the conflict-UI
//! readout against a fake transport — no socket, no server process.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { foldEvents, relaySync, mergeEvents, canonicalizeLog, type State } from './index.ts';
import { syncProject, describeMerge, RelayError, type Call } from './relay.ts';

function line(seq: number, t: number, w: 'human' | 'golem' | 'import', kind: string, path: string, fields: Record<string, number | null>): string {
  return JSON.stringify({ seq, t, w, kind, payload: { path, fields } });
}

function cacheLog(): string {
  return [
    line(0, 100, 'human', 'mark_open', 'box/1', {}),
    line(1, 110, 'human', 'set', 'box/1', { x: 10, y: 20 }),
    line(2, 120, 'human', 'mark_close', 'box/1', {}),
  ].join('\n') + '\n';
}

function clientLog(): string {
  return [
    line(0, 100, 'human', 'mark_open', 'box/1', {}),
    line(1, 110, 'human', 'set', 'box/1', { x: 10, y: 20 }),
    line(2, 120, 'human', 'mark_close', 'box/1', {}),
    line(3, 500, 'golem', 'set', 'box/2', { w: 40 }),
  ].join('\n') + '\n';
}

interface Content { readonly t: number; readonly w: string; readonly kind: string; readonly payload: unknown }

/** The event's content, sans seq — merge renumbers densely, so seq is not identity. */
function contentKey(lineStr: string): Content {
  const event = JSON.parse(lineStr) as { t: number; w: string; kind: string; payload: unknown };
  return { t: event.t, w: event.w, kind: event.kind, payload: event.payload };
}

/** Structural equality, key-order independent — canonical JSON sorts keys. */
function sameContent(a: Content, b: Content): boolean {
  if (a.t !== b.t || a.w !== b.w || a.kind !== b.kind) return false;
  const pa = a.payload as { path: string; fields: Readonly<Record<string, number | null>> };
  const pb = b.payload as { path: string; fields: Readonly<Record<string, number | null>> };
  if (pa.path !== pb.path) return false;
  const ka = Object.keys(pa.fields);
  const kb = Object.keys(pb.fields);
  if (ka.length !== kb.length) return false;
  return ka.every((key) => pa.fields[key] === pb.fields[key]);
}

test('relay seam: the response contains no event the inputs did not carry', () => {
  const bag: Content[] = [...cacheLog().trim().split('\n'), ...clientLog().trim().split('\n')].map(contentKey);
  for (const lineStr of relaySync(cacheLog(), clientLog()).trim().split('\n')) {
    const k = contentKey(lineStr);
    const idx = bag.findIndex((item) => sameContent(item, k));
    assert.ok(idx !== -1, `the relay fabricated an event: ${lineStr}`);
    bag.splice(idx, 1);
  }
});

test('relay seam: the response is canonical and folds to the union state', () => {
  const response = relaySync(cacheLog(), clientLog());
  assert.equal(canonicalizeLog(response), response, 'the response must already be canonical');
  const direct = mergeEvents(cacheLog(), clientLog());
  assert.equal(response, direct, 'the relay must equal the local merge, byte for byte');
  const state: State = foldEvents(response);
  assert.deepEqual(state['box/1'], { x: 10, y: 20 });
  assert.deepEqual(state['box/2'], { w: 40 });
});

test('relay seam: sync order is irrelevant — a then b equals b then a', () => {
  const ab = relaySync(relaySync('', cacheLog()), clientLog());
  const ba = relaySync(relaySync('', clientLog()), cacheLog());
  assert.equal(ab, ba, 'sync order changed the merged bytes');
  assert.deepEqual(foldEvents(ab), foldEvents(ba), 'folded states differ by order');
});

test('relay seam: re-syncing a converged pair is byte-identical', () => {
  const once = relaySync(cacheLog(), clientLog());
  const twice = relaySync(once, once);
  assert.equal(twice, once, 're-sync changed bytes');
});

test('relay seam: an empty push is a pull', () => {
  assert.equal(relaySync(cacheLog(), ''), canonicalizeLog(cacheLog()));
});

// ---------------------------------------------------------------------------
// The sync-project seam (relay tasks.md 3.1-3.3): transport is an argument,
// so these tests exercise the identical bytes a socket would carry without a
// socket — the fake Call is a canned server.
// ---------------------------------------------------------------------------

function fakeCall(respond: (method: string, target: string, body: string) => string | Error): Call {
  return async (method, target, body) => {
    const answer = respond(method, target, body);
    if (answer instanceof Error) throw answer;
    return answer;
  };
}

test('relay seam: syncProject posts the whole log and returns the merged bytes', async () => {
  const seen: Array<{ method: string; target: string; body: string }> = [];
  const call = fakeCall((method, target, body) => {
    seen.push({ method, target, body });
    return relaySync(cacheLog(), body);
  });
  const merged = await syncProject(call, 'p-1', clientLog());
  assert.equal(seen.length, 1);
  const [req] = seen;
  assert.ok(req !== undefined, 'the transport must have seen one call');
  assert.equal(req.method, 'POST');
  assert.equal(req.target, '/v0/sync/p-1');
  assert.equal(req.body, clientLog(), 'the whole local log travels, canonically');
  assert.equal(merged, relaySync(cacheLog(), clientLog()), 'the response is the merged log');
});

test('relay seam: a connection failure is named relay_unreachable', async () => {
  const call = fakeCall(() => new RelayError('relay_unreachable: socket closed'));
  await assert.rejects(() => syncProject(call, 'p-1', ''), (err: unknown) => {
    assert.ok(err instanceof RelayError);
    assert.equal((err as RelayError).refusal, 'relay_unreachable: socket closed');
    return true;
  });
});

test('relay seam: a non-200 answer is named relay_refused with the server reason', async () => {
  const call = fakeCall(() => new RelayError('relay_refused: relay_malformed: body is not canonical v0.1.0 NDJSON'));
  await assert.rejects(() => syncProject(call, 'p-1', 'garbage'), (err: unknown) => {
    assert.ok(err instanceof RelayError);
    assert.match((err as RelayError).refusal, /^relay_refused: relay_malformed/);
    return true;
  });
});

test('relay seam: describeMerge counts remote events and names their writers', () => {
  const local = cacheLog();
  const merged = relaySync(cacheLog(), clientLog());
  const readout = describeMerge(local, merged);
  // clientLog adds one golem set (t=500, box/2) the cache does not carry;
  // its first three events are byte-identical to the cache's and dedupe.
  assert.equal(readout.remoteCount, 1);
  assert.deepEqual(readout.writers, ['golem']);
});

test('relay seam: describeMerge is never negative and an empty push adopts everything', () => {
  const merged = relaySync(cacheLog(), clientLog());
  assert.equal(describeMerge(merged, merged).remoteCount, 0, 'a converged pair merges nothing');
  assert.equal(describeMerge('', merged).remoteCount, 4, 'an empty local log adopts the whole response');
  assert.equal(describeMerge('', '').remoteCount, 0);
});

test('relay seam: the adopted merge is canonical and replays byte-identically', () => {
  const merged = relaySync(cacheLog(), clientLog());
  assert.equal(canonicalizeLog(merged), merged, 'adoption writes canonical bytes');
  const state: State = foldEvents(merged);
  assert.deepEqual(state['box/1'], { x: 10, y: 20 });
  assert.deepEqual(state['box/2'], { w: 40 });
});
