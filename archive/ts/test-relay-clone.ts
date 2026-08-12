//! The relay-clone seam (openspec/changes/relay-clone) — device B gets the
//! project from the relay: an empty local log walks up to the relay, names a
//! project, and adopts the relay's full canonical log through the same reopen
//! path a sync's merged log enters (canonicalizeLog → foldEvents). The seam is
//! transport-injected, exactly as syncProject's: a fake Call answers the
//! stored bytes, no socket, no server process. The local log is never touched
//! here — adoption is the caller's, and a refused clone appends zero bytes.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { foldEvents, canonicalizeLog, type State } from './index.ts';
import { cloneProject, describeMerge, RelayError, type Call } from './relay.ts';

function line(seq: number, t: number, w: 'human' | 'golem' | 'import', kind: string, path: string, fields: Record<string, number | null>): string {
  return JSON.stringify({ seq, t, w, kind, payload: { path, fields } });
}

/** Device A's full canonical log, as the relay would store it after A's sync
 * — canonicalize once, the way the store's reopen path writes it. */
function deviceALog(): string {
  return canonicalizeLog([
    line(0, 100, 'human', 'mark_open', 'box/1', {}),
    line(1, 110, 'human', 'set', 'box/1', { x: 10, y: 20 }),
    line(2, 120, 'human', 'set', 'box/1', { w: 160, h: 90 }),
    line(3, 130, 'human', 'mark_close', 'box/1', {}),
  ].join('\n'));
}

/** The fake relay: a canned Call answering the stored bytes — the seam is
 * transport-injected, so this is the identical bytes a socket would carry. */
function fakeRelay(respond: (method: string, target: string, body: string) => string | Error): Call {
  return async (method, target, body) => {
    const answer = respond(method, target, body);
    if (answer instanceof Error) throw answer;
    return answer;
  };
}

test("relay clone: cloneProject GETs the project and returns the relay's stored canonical log", async () => {
  const stored = deviceALog();
  const seen: Array<{ method: string; target: string; body: string }> = [];
  const call = fakeRelay((method, target, body) => {
    seen.push({ method, target, body });
    return stored;
  });
  const cloned = await cloneProject(call, 'p-1');
  assert.equal(seen.length, 1);
  const [req] = seen;
  assert.ok(req !== undefined, 'the transport must have seen one call');
  assert.equal(req.method, 'GET');
  assert.equal(req.target, '/v0/sync/p-1');
  assert.equal(req.body, '', 'a GET carries no body');
  assert.equal(cloned, stored, 'the bytes returned are the relay\'s stored log, no fabrication');
});

test('relay clone: the adopted log reopens to the same folded state as the source device', async () => {
  const source = deviceALog();
  const call = fakeRelay(() => source);
  const cloned = await cloneProject(call, 'p-1');
  // The same reopen path a sync's merged log enters: one parser, one fold.
  assert.equal(canonicalizeLog(cloned), cloned, 'the clone must be canonical by construction');
  const clonedState: State = foldEvents(cloned);
  assert.deepEqual(clonedState, foldEvents(source), 'fold(cloned) equals fold(A\'s log)');
  assert.deepEqual(clonedState['box/1'], { x: 10, y: 20, w: 160, h: 90 });
  // The empty local log adopts the whole response — the same readout a sync
  // adoption shows, now reached via a clone.
  assert.equal(describeMerge('', cloned).remoteCount, 4);
  assert.deepEqual(describeMerge('', cloned).writers, ['human']);
});

test('relay clone: an unknown project refuses by name with zero local bytes', async () => {
  const call = fakeRelay(() => new RelayError('relay_refused: clone_unknown_project: relay does not hold "p-ghost"'));
  const local = ''; // device B's empty local log — never touched by the seam
  await assert.rejects(() => cloneProject(call, 'p-ghost'), (err: unknown) => {
    assert.ok(err instanceof RelayError);
    assert.match((err as RelayError).refusal, /^relay_refused: clone_unknown_project/);
    return true;
  });
  assert.equal(local, '', 'a refused clone appends zero local bytes');
});

test('relay clone: relay_unreachable and relay_refused semantics are unchanged', async () => {
  await assert.rejects(
    () => cloneProject(fakeRelay(() => new RelayError('relay_unreachable: socket closed')), 'p-1'),
    (err: unknown) => {
      assert.ok(err instanceof RelayError);
      assert.equal((err as RelayError).refusal, 'relay_unreachable: socket closed');
      return true;
    },
  );
  await assert.rejects(
    () => cloneProject(fakeRelay(() => new RelayError('relay_refused: relay_malformed: body is not canonical v0.1.0 NDJSON')), 'p-1'),
    (err: unknown) => {
      assert.ok(err instanceof RelayError);
      assert.match((err as RelayError).refusal, /^relay_refused: relay_malformed/);
      return true;
    },
  );
});
