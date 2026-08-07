//! apps/rung-07/test-rung-07.ts — the rung's red-first repro (openspec/changes/rung-07,
//! task 1.1). The two-device convergence contract, written before the rung code
//! lands: two devices of one person edit one document offline, each syncs
//! through the relay seam, and both fold the same bytes, the same state, and
//! the same history — the losing write of a same-field conflict stays in the
//! log and in history (T20), undo on either device can reach it, the winner
//! is deterministic on `(t, w, kind, payload)` (T12), and every refused sync
//! is byte-neutral and named.
//!
//! rung 07 is the first time two live devices edit the same document against
//! the live relay and converge (the rung's falsifiable claim, proposal §1).
//!
//! The transport is a Call — the relay seam's own shape (ts/relay.ts) — so
//! the whole round trip is provable without a socket: the fake relay below
//! IS the server contract, byte for byte: an unknown project answers 404
//! `clone_unknown_project`, a body that is not byte-stable under
//! parse→re-serialize answers 400 `relay_malformed`, and a reachable sync
//! merges through the SAME core law the real relay embeds (`relaySync` is
//! `wasm.relay_sync`; the server calls `valoric_core::merge`). The demo
//! speaks only that contract (T20 full-log exchange, manual sync trigger).
//!
//! RED NOW: `./document.ts` (task 1.2) and `./runtime.ts` (task 2.1) do not
//! exist yet, so this file fails at import — the failing repro precedes the
//! fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  coalesceEvents,
  LogEngine,
} from '../../ts/canvas/binding.ts';
import { validateState, relaySync } from '../../ts/index.ts';
import { syncProject, cloneProject, RelayError, describeMerge, type Call } from '../../ts/relay.ts';
import { memoryPersistIo, type PersistIo } from '../../ts/persist.ts';
import { ROOT, VALUE_PATH, POINT_PATH, buildDeviceLog } from './document.ts';
import { Rung07Runtime } from './runtime.ts';

/** A deterministic monotonic clock per device — the winner of a same-field
 * conflict is decided by `t`, so the test controls it: A's edits sort before
 * B's, and the conflict winner is B by construction, never by chance. */
function ticker(start: number): () => number {
  let t = start;
  return () => (t += 1);
}

/** A relay that is unreachable: the runtime must refuse `relay_unreachable`
 * by name and change no local byte (spec §4). */
const down: Call = async () => {
  throw new RelayError('relay_unreachable: http://127.0.0.1:4640/v0/sync/demo');
};

/** A relay response that parses as canonical NDJSON but folds to a state the
 * grammar refuses: a motion node that is active without its duration fields
 * (`missing_motion_fields`). Adoption must refuse by name and change no
 * local byte — the document is never replaced by bytes the grammar refuses. */
const poisoned: Call = async () => {
  const engine = new LogEngine();
  engine.append(5_001, 'human', 'mark_open', 'doc', {});
  engine.append(5_001, 'human', 'set', 'motion:rung07/value.value', { active: 1 });
  engine.append(5_001, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
};

/** The relay contract, as the server spells it (server/src/lib.rs): an
 * unknown project is 404 `clone_unknown_project`; a body that is not
 * byte-stable under parse→re-serialize is 400 `relay_malformed`; a sync
 * merges the stored cache log with the client log through the core law. The
 * project holds one canonical log, exactly as the relay store does. */
function fakeRelay(): { call: Call; projectLog: (project: string) => string | undefined } {
  const projects = new Map<string, string>();
  const call: Call = async (method, target, body) => {
    const project = decodeURIComponent(target.split('/').pop() ?? '');
    if (method === 'GET') {
      const stored = projects.get(project);
      if (stored === undefined) {
        throw new RelayError(`relay_refused: clone_unknown_project: relay does not hold "${project}"`);
      }
      return stored;
    }
    if (canonicalizeLog(body) !== body) {
      throw new RelayError('relay_refused: relay_malformed: body is not canonical v0.1.0 NDJSON');
    }
    const cache = projects.get(project);
    const merged = cache === undefined ? body : relaySync(cache, body);
    projects.set(project, merged);
    return merged;
  };
  return { call, projectLog: (project) => projects.get(project) };
}

/** The base document every device boots from: the same canonical log on both
 * devices — the demo document's shape, seeded per device (spec §1). */
function baseLog(): string {
  return buildDeviceLog();
}

test('rung-07: the demo document folds grammar-valid on both devices, with exactly the two nodes', async () => {
  await initWasm();
  const log = buildDeviceLog();
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the demo document folds grammar-valid');
  assert.deepEqual(state[ROOT], { tag: 0 }, 'the root node');
  assert.ok(state[VALUE_PATH], `the value node exists at ${VALUE_PATH}`);
  assert.ok(state[POINT_PATH], `the position node exists at ${POINT_PATH}`);
  for (const p of Object.keys(state)) {
    assert.ok(!p.startsWith('motion:') && p !== 'expr/clock', `${p} — the document carries no motion/clock construct`);
  }
});

test('rung-07: two devices boot offline from the same base document; readback == fold at genesis', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(2_000));
  assert.equal(a.refusal, null, 'device A boots clean');
  assert.equal(b.refusal, null, 'device B boots clean');
  assert.deepEqual(a.runtime.read(), b.runtime.read(), 'both devices fold the same base document');
  assert.deepEqual(a.runtime.read(), foldEvents(baseLog()), 'readback == fold at genesis');
  a.runtime.free();
  b.runtime.free();
});

test('rung-07: offline is the default — a refused sync names the refusal and changes no byte', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const refusal = await a.runtime.syncWith(down);
  assert.ok(refusal !== null && refusal.rule.includes('relay_unreachable'), 'a dead server refuses by name');
  const bytes = a.runtime.events();
  assert.equal(canonicalizeLog(bytes), canonicalizeLog(baseLog()), 'a refused sync changes no byte of the log');
  a.runtime.free();
});

test('rung-07: clean merge — A wires the value, B points the position, both sync, both reopen byte-identical', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(2_000));

  a.runtime.wireValue(7);
  b.runtime.pointPosition(3, 4);

  const syncA = await a.runtime.sync();
  assert.equal(syncA, null, 'A syncs clean');
  const syncB = await b.runtime.sync();
  assert.equal(syncB, null, 'B syncs clean');
  const syncA2 = await a.runtime.sync();
  assert.equal(syncA2, null, 'A syncs again');

  const logA = a.runtime.events();
  const logB = b.runtime.events();
  assert.equal(logA, logB, 'both devices reopen to byte-identical logs');
  assert.deepEqual(a.runtime.read(), b.runtime.read(), 'both devices fold identical state');
  assert.equal(foldEvents(logA)[VALUE_PATH]!['value'], 7, 'A\'s wire edit is on both devices');
  assert.deepEqual(foldEvents(logB)[POINT_PATH], { tag: 1, x: 3, y: 4 }, 'B\'s point edit is on both devices');
  assert.equal(relay.projectLog('demo'), logA, 'the relay cache holds the same canonical log');
  a.runtime.free();
  b.runtime.free();
});

test('rung-07: a second sync is byte-neutral (merge idempotence, T12)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(2_000));
  a.runtime.wireValue(7);
  b.runtime.pointPosition(3, 4);
  await a.runtime.sync();
  await b.runtime.sync();
  await a.runtime.sync();
  const settled = a.runtime.events();
  assert.equal(await a.runtime.sync(), null, 'a settled device syncs clean');
  assert.equal(a.runtime.events(), settled, 'a second sync changes no byte');
  assert.equal(await b.runtime.sync(), null, 'B syncs clean too');
  assert.equal(b.runtime.events(), settled, 'B\'s second sync changes no byte either');
  a.runtime.free();
  b.runtime.free();
});

test('rung-07: same-field conflict — winner deterministic (t, w, kind, payload), losing write stays in log and history', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(2_000));

  a.runtime.wireValue(7);
  b.runtime.wireValue(9);
  await a.runtime.sync();
  const logAFirst = a.runtime.events();
  await b.runtime.sync();
  await a.runtime.sync();

  const logA = a.runtime.events();
  const logB = b.runtime.events();
  assert.equal(logA, logB, 'the merged log is identical on both devices');
  assert.equal(foldEvents(logA)[VALUE_PATH]!['value'], 9, 'B wins deterministically (later t, T12)');

  const merged = relay.projectLog('demo')!;
  assert.ok(merged.includes('"value":7'), 'the losing write stays in the log');
  assert.ok(merged.includes('"value":9'), 'the winning write is in the log');
  const readout = describeMerge(logAFirst, merged);
  assert.equal(readout.remoteCount, 3, 'B\'s gesture is three events A had not seen');
  assert.deepEqual(readout.writers, ['human'], 'writer classes, never device names (T20)');

  assert.equal(await b.runtime.undo(), true, 'undo on B reaches history');
  assert.equal(foldEvents(b.runtime.events())[VALUE_PATH]!['value'], 7, 'undo walks back to the losing write');
  a.runtime.free();
  b.runtime.free();
});

test('rung-07: the convergence property holds on the merged stream — replay(shuffle) == replay(ordered)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(2_000));
  a.runtime.wireValue(7);
  b.runtime.pointPosition(3, 4);
  await a.runtime.sync();
  await b.runtime.sync();
  await a.runtime.sync();

  const merged = relay.projectLog('demo')!;
  const events = merged.split('\n').filter((l) => l !== '');
  const ordered = foldEvents(merged);
  // The shuffle property holds over INDEPENDENT events: the two device
  // gestures' sets sit on different paths, so their order commutes. The base
  // document's own sets stay pinned (a same-path set vs its base write is
  // LWW by the merge's deterministic order, T12 — never shuffle-commutative;
  // that case is the conflict test, not this property).
  for (const seed of [1, 2, 3]) {
    const shuffled = [...events];
    const setIndices = shuffled
      .map((line, i) => ({ i, ev: JSON.parse(line) as { t: number; kind: string } }))
      .filter((e) => e.ev.kind === 'set' && e.ev.t > 1_000)
      .map((e) => e.i);
    let state = seed;
    const rnd = (): number => {
      state = (state * 1_664_525 + 1_013_904_223) >>> 0;
      return state / 2 ** 32;
    };
    for (let i = setIndices.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = shuffled[setIndices[i]!]!;
      shuffled[setIndices[i]!] = shuffled[setIndices[j]!]!;
      shuffled[setIndices[j]!] = t;
    }
    assert.deepEqual(
      foldEvents(shuffled.join('\n') + '\n'),
      ordered,
      `seed ${seed}: replay(shuffle(events)) == replay(ordered)`,
    );
  }
  a.runtime.free();
  b.runtime.free();
});

test('rung-07: refusal hygiene — clone_unknown_project and relay_malformed are named and byte-neutral', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));

  await assert.rejects(
    () => cloneProject(relay.call, 'nobody'),
    (err: unknown) => err instanceof RelayError && err.refusal.includes('clone_unknown_project'),
    'an unknown project refuses by name (404)',
  );
  await assert.rejects(
    () => syncProject(relay.call, 'demo', 'not canonical {json'),
    (err: unknown) => err instanceof RelayError && err.refusal.includes('relay_malformed'),
    'a malformed body refuses by name (400)',
  );
  const before = a.runtime.events();
  const refusal = await a.runtime.syncWith(relay.call);
  assert.equal(refusal, null, 'the device itself always sends canonical bytes');
  assert.equal(a.runtime.events(), before, 'a refused sync changes no local byte');
  a.runtime.free();
});

test('rung-07: a merged log the grammar refuses is refused by name — zero local bytes (spec §4)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  await a.runtime.sync();
  const bytes = a.runtime.events();
  const refusal = await a.runtime.syncWith(poisoned);
  assert.ok(refusal !== null && refusal.rule.includes('missing_motion_fields'), 'the grammar refusal is named');
  assert.equal(a.runtime.events(), bytes, 'a refused adoption changes no byte of the log');
  assert.equal(canonicalizeLog(a.runtime.events()), canonicalizeLog(bytes), 'the log stays canonical');
  a.runtime.free();
});

test('rung-07: a lying relay resolving 200 with a torn line is refused by name — zero local bytes (FORMAT §1, lane 25 sweep 5 P1)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  await a.runtime.sync();
  const bytes = a.runtime.events();
  const lying: Call = async () => `${bytes}\n{"t":9001,"w":"human","kind":"mark_open","payload":{"path":"doc","fields":{}}`;
  const refusal = await a.runtime.syncWith(lying);
  assert.ok(refusal !== null, 'a malformed merged body must refuse, never throw');
  assert.equal(refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${refusal!.rule}`);
  assert.equal(a.runtime.events(), bytes, 'a refused adoption changes no byte of the log');
  a.runtime.free();
});

test('rung-07: a corrupt COMPLETE line in the store refuses boot by name — zero bytes, empty log, no throw (FORMAT §1)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const corrupt = `${baseLog()}\n{"t":9001,"w":"human" BROKEN\n`;
  const { runtime, refusal } = await Rung07Runtime.boot(memoryPersistIo(corrupt), relay.call, 'demo', ticker(1_000));
  assert.ok(refusal !== null, 'the boot refuses, never throws');
  assert.equal(refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${refusal!.rule}`);
  assert.deepEqual(runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded');
  assert.equal(runtime.events(), '', 'zero local bytes');
  runtime.free();
});

test('rung-07: a reload replays byte-identically and boots clean on both devices (T23)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const ioA = memoryPersistIo(baseLog());
  const ioB = memoryPersistIo(baseLog());
  const a = await Rung07Runtime.boot(ioA, relay.call, 'demo', ticker(1_000));
  const b = await Rung07Runtime.boot(ioB, relay.call, 'demo', ticker(2_000));
  a.runtime.wireValue(7);
  b.runtime.pointPosition(3, 4);
  await a.runtime.sync();
  await b.runtime.sync();
  await a.runtime.sync();
  const bytesA = a.runtime.events();
  const bytesB = b.runtime.events();
  assert.equal(bytesA, bytesB, 'both devices hold the converged bytes before the reload');
  a.runtime.free();
  b.runtime.free();

  const a2 = await Rung07Runtime.boot(ioA, relay.call, 'demo', ticker(3_000));
  const b2 = await Rung07Runtime.boot(ioB, relay.call, 'demo', ticker(4_000));
  assert.equal(a2.refusal, null, 'device A reloads clean');
  assert.equal(b2.refusal, null, 'device B reloads clean');
  assert.equal(a2.runtime.events(), bytesA, 'A replays byte-identically');
  assert.equal(b2.runtime.events(), bytesB, 'B replays byte-identically');
  assert.deepEqual(a2.runtime.read(), b2.runtime.read(), 'both reloaded devices fold the same state');
  a2.runtime.free();
  b2.runtime.free();
});

test('rung-07: the runtime journals through the closed seams — one wire edit is one gesture, one op', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const opsBefore = coalesceEvents(a.runtime.events()).length;
  assert.equal(a.runtime.wireValue(7), null, 'a wire edit journals');
  assert.equal(a.runtime.pointPosition(2, 5), null, 'a point edit journals');
  const opsAfter = coalesceEvents(a.runtime.events()).length;
  assert.equal(opsAfter, opsBefore + 2, 'each edit is ONE gesture — one op');
  assert.deepEqual(a.runtime.read(), foldEvents(a.runtime.events()), 'readback == fold after every edit');
  a.runtime.free();
});

test('rung-07: undo of a write to a never-set field leaves it ABSENT, not zero (lane 25 sweep 5 P2)', async () => {
  await initWasm();
  const relay = fakeRelay();
  const a = await Rung07Runtime.boot(memoryPersistIo(baseLog()), relay.call, 'demo', ticker(1_000));
  const path = 'rung07/fresh';
  assert.equal(foldEvents(a.runtime.events())[path], undefined, 'the field is absent at genesis');
  assert.equal(a.runtime.write(path, { x: 42 }), null, 'a write to a fresh field journals');
  assert.equal(foldEvents(a.runtime.events())[path]?.['x'], 42, 'the fresh field exists with its value');
  assert.equal(await a.runtime.undo(), true, 'undo reaches the fresh write');
  assert.equal(foldEvents(a.runtime.events())[path], undefined, 'undo leaves the field ABSENT — the true previous value is absence, not 0');
  a.runtime.free();
});

test('rung-07: an io rejection is named persist_failed, never an unhandled throw; the next persist retries (sweep 7 FINDING 1)', async () => {
  await initWasm();
  const relay = fakeRelay();
  // The flaky store: writes 1 and 3 land, write 2 rejects — a disk-full
  // class failure at the seam. The runtime must never throw out of journal,
  // must name the failure, must keep the in-memory log authoritative, and
  // the next settle point must retry the persist.
  let writes = 0;
  let stored = '';
  const flaky: PersistIo = {
    read: async () => baseLog(),
    write: async (contents) => {
      writes += 1;
      if (writes === 2) throw new Error('disk full');
      stored = contents;
    },
  };
  const a = await Rung07Runtime.boot(flaky, relay.call, 'demo', ticker(1_000));
  assert.equal(a.runtime.wireValue(7), null, 'the first journal lands');
  await new Promise((resolve) => setTimeout(resolve, 0)); // let the fire-and-forget persist settle
  assert.equal(a.runtime.persistRefusal(), null, 'the first persist succeeded');

  assert.equal(a.runtime.pointPosition(3, 4), null, 'the second journal lands in memory');
  await new Promise((resolve) => setTimeout(resolve, 0));
  const refusal = a.runtime.persistRefusal();
  assert.ok(refusal !== null, 'a rejected persist is named, never an unhandled throw');
  assert.equal(refusal!.rule, 'persist_failed', 'the refusal is named');
  assert.equal(refusal!.path, ROOT, 'the refusal names the document root');
  assert.equal(foldEvents(a.runtime.events())['rung07/position']?.['x'], 3, 'the in-memory log stays authoritative — the gesture is not lost');
  assert.equal(stored.includes('"x":3'), false, 'the store keeps the last settled snapshot — never a half-gesture');

  assert.equal(a.runtime.wireValue(9), null, 'the third journal lands');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(a.runtime.persistRefusal(), null, 'the next persist retries and clears the refusal');
  assert.equal(stored.includes('"x":3'), true, 'the retried persist wrote the full log');
  a.runtime.free();
});
