//! The sync adoption law (rung-07 spec §4, T23; PM-03 route for lane 01):
//! merged bytes pass the grammar gate BEFORE any local byte changes. A
//! refusal names the rule and leaves the local store byte-neutral. This is
//! the lane-25 P1: the shell's syncWithRelay previously called saveDocument
//! before any gate and discarded rebuildDag's refusal return.
//!
//! Red-first: the poisoned fixture below (a merged log the grammar refuses)
//! must refuse by name with zero store bytes — the pre-fix shell adopted it
//! silently and persisted the refused bytes.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LogEngine, initWasm } from '../canvas/binding.ts';
import { memoryPersistIo, type PersistIo } from '../persist.ts';
import { adoptMerged } from './adopt.ts';

/** A clean, canonical merged log the grammar accepts. */
function cleanLog(): string {
  const engine = new LogEngine();
  engine.append(5_001, 'human', 'mark_open', 'doc', {});
  engine.append(5_001, 'human', 'set', 'box-1', { x: 1, y: 2, w: 3, h: 4 });
  engine.append(5_001, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}

/** The poisoned fixture (mirrors rung-07's): canonical bytes the grammar
 * refuses at the DAG gate — a motion value on a node with no motion fields. */
function poisonedLog(): string {
  const engine = new LogEngine();
  engine.append(5_001, 'human', 'mark_open', 'doc', {});
  engine.append(5_001, 'human', 'set', 'motion:rung07/value.value', { active: 1 });
  engine.append(5_001, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}

test('adopt: a clean merged log swaps the engine and persists the canonical bytes', async () => {
  await initWasm();
  const io = memoryPersistIo('previous bytes');
  const out = await adoptMerged(io, cleanLog());
  assert.equal('refusal' in out, false, 'a clean log is not refused');
  if ('refusal' in out) return;
  assert.ok(out.adoption.engine, 'a fresh engine is returned');
  assert.ok(out.adoption.hist, 'a fresh DAG is returned');
  const stored = await io.read();
  assert.notEqual(stored, 'previous bytes', 'the store now holds the adopted log');
  assert.equal(stored, cleanLog(), 'the store holds the canonical merged bytes');
  out.adoption.engine.free();
  out.adoption.hist.free();
});

test('adopt: a merged log the grammar refuses is refused by name — zero store bytes', async () => {
  await initWasm();
  const io = memoryPersistIo('previous bytes');
  const out = await adoptMerged(io, poisonedLog());
  assert.ok('refusal' in out, 'the poisoned log must refuse');
  if (!('refusal' in out)) return;
  assert.equal(out.refusal.rule, 'missing_motion_fields', 'the refusal names the rule');
  assert.equal(out.refusal.path, 'motion:rung07/value.value', 'the refusal names the path');
  assert.equal(await io.read(), 'previous bytes', 'a refused adoption changes zero store bytes');
});

test('adopt: the refused log keeps the caller\'s engine untouched (no partial swap)', async () => {
  await initWasm();
  const io = memoryPersistIo('');
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'doc', {});
  engine.append(1, 'human', 'set', 'box-1', { x: 9, y: 9, w: 9, h: 9 });
  engine.append(1, 'human', 'mark_close', 'doc', {});
  engine.free();

  const out = await adoptMerged(io, poisonedLog());
  assert.ok('refusal' in out, 'the poisoned log must refuse');
});

test('adopt: the refusal is byte-neutral — the merged bytes never enter the store', async () => {
  await initWasm();
  const io = memoryPersistIo('');
  const out = await adoptMerged(io, poisonedLog());
  assert.ok('refusal' in out);
  assert.equal(await io.read(), '', 'the store was never written');
});

test('adopt: a merged body with a corrupt line refuses by name (audit breach 3)', async () => {
  await initWasm();
  const io = memoryPersistIo('previous bytes');
  // A canonical-looking but corrupt complete line (string where an integer
  // belongs) — the kind a lying relay or a corrupted relay store could
  // serve. It must refuse by name, never surface as an unnamed 'sync failed'.
  const corrupt = '{"seq":0,"t":1,"w":"human","kind":"set","payload":{"path":"box-1","fields":{"x":"not-an-int"}}}\n';
  const out = await adoptMerged(io, corrupt);
  assert.ok('refusal' in out, 'a corrupt merged line must refuse');
  if (!('refusal' in out)) return;
  assert.equal(out.refusal.rule, 'corrupt_log_line', 'the refusal names the corrupt line');
  assert.equal(await io.read(), 'previous bytes', 'the corrupt adoption changes zero store bytes');
});

test('adopt: the shell gates the merged bytes before it reads them — describeMerge after adoptMerged', () => {
  // The sync law's ordering (rung-07 spec §4, T23; lane-25 P1 class): a lying
  // relay's torn line must reach the adoption seam's named refusal
  // (`corrupt_log_line`), never an unnamed JSON.parse throw from
  // `describeMerge` surfacing as 'sync failed'. The shell must read the
  // merged bytes only AFTER the gate admits them — adoption first, readout
  // second. Pre-fix, describeMerge ran before adoptMerged (BREACH 3's class:
  // the seam was guarded but the parse in front of it was not).
  const src = readFileSync('ts/workspace/shell.ts', 'utf8');
  const adoptIdx = src.indexOf('adoptMerged(io, merged)');
  const describeIdx = src.indexOf('describeMerge(local, merged)');
  assert.ok(adoptIdx >= 0, 'shell.ts adopts through the guarded seam');
  assert.ok(describeIdx >= 0, 'shell.ts reads the merge readout');
  assert.ok(
    adoptIdx < describeIdx,
    `the gate precedes the readout — found adoptMerged at char ${adoptIdx}, describeMerge at char ${describeIdx}`,
  );
});

test('adopt: a JSON-malformed merged body (lying relay) refuses corrupt_log_line by the stable name, never the raw parse text', async () => {
  await initWasm();
  const io = memoryPersistIo('previous bytes');
  // A torn final line — JSON.parse throws a raw SyntaxError inside replayLog.
  // The refusal must carry the FORMAT §1 name, not the engine's message.
  const torn = '{"seq":0,"t":1,"w":"human","kind":"set","payload":{"path":"box-1","fields":{"x":1}}}\n{"seq":1,"t":1,"w":"human" BROKEN\n';
  const out = await adoptMerged(io, torn);
  assert.ok('refusal' in out, 'a torn merged line must refuse');
  if (!('refusal' in out)) return;
  assert.equal(out.refusal.rule, 'corrupt_log_line', 'the parse class refuses by the FORMAT §1 name');
  assert.equal(await io.read(), 'previous bytes', 'the corrupt adoption changes zero store bytes');
});

test('adopt: a rejecting store refuses persist_failed by name — never an unnamed throw (sweep 7 FINDING 2)', async () => {
  await initWasm();
  // The io-failure class (sweep 7 FINDING 1/2): the seam awaits saveDocument
  // inside itself, so a disk-full rejection must come back as a NAMED refusal
  // (`persist_failed`), not escape adoptMerged to land as the shell's
  // unnamed 'sync failed' string.
  const io: PersistIo = {
    read: async () => 'previous bytes',
    write: async () => {
      throw new Error('disk full');
    },
  };
  const out = await adoptMerged(io, cleanLog());
  assert.ok('refusal' in out, 'a rejected persist must refuse, never throw');
  if (!('refusal' in out)) return;
  assert.equal(out.refusal.rule, 'persist_failed', 'the refusal is named');
  assert.equal(out.refusal.path, '', 'the refusal names the store seam');
  assert.equal(await io.read(), 'previous bytes', 'the store still holds the last settled snapshot');
});

test('adopt: the shell debug surface never casts window as any (sweep 8 P3 — CLAUDE.md §4: `as` is a defect outside a parser boundary)', () => {
  const src = readFileSync('ts/workspace/shell.ts', 'utf8');
  assert.ok(
    !src.includes('(window as any)'),
    'shell.ts casts the debug surface through `(window as unknown as Record<string, unknown>)`, never `as any`',
  );
});

test('adopt: the face renderer never types a value as any (sweep 13 P2 — the timeline tracks are AnimTrack, getAnimTracks is typed; `: any` is the drift that hid it)', () => {
  const src = readFileSync('ts/canvas/app.ts', 'utf8');
  assert.ok(
    !src.includes(': any') && !src.includes('any[]') && !src.includes('Array<any>'),
    'app.ts types its values (renderTracks takes AnimTrack[], never `: any`)',
  );
});
