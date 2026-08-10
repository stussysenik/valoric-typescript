import { test, before } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm } from '../canvas/binding.ts';
import { LogEngine } from '../index.ts';
import {
  advancePhase,
  createTreatmentBoard,
  setTreatmentStatus,
  type Treatment,
  type TreatmentBoard,
} from './phase.ts';
import { buildHandoffPacket, type HandoffPacket } from './handoff.ts';

before(initWasm);

const treatment: Treatment = {
  id: 'hero-layout',
  title: 'Hero layout',
  rationale: 'Keep the primary action visible above the fold.',
  path: 'node/hero',
  status: 'proposed',
  evidence: ['brief:primary-action'],
};

/** A valid one-event document log (NDJSON) built through the real seam. */
function sampleLog(): string {
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'node/hero', { x: 10 });
  return log.events();
}

function resolveBoard(): TreatmentBoard {
  let board = createTreatmentBoard('head-1', [treatment]);
  board = { ...board, phase: 'explore' };
  const accepted = setTreatmentStatus(board, treatment.id, 'accepted');
  assert.equal(accepted.kind, 'ok');
  if (accepted.kind !== 'ok') throw new Error('unreachable');
  const advanced = advancePhase(accepted.board);
  assert.equal(advanced.kind, 'ok');
  if (advanced.kind !== 'ok') throw new Error('unreachable');
  return advanced.board;
}

test('handoff packet reports the document head fingerprint', () => {
  const board = resolveBoard();
  const packet = buildHandoffPacket({ log: sampleLog(), board });
  assert.equal(typeof packet.fingerprint, 'string');
  assert.ok(packet.fingerprint.length > 0);
  assert.equal(packet.head, packet.fingerprint);
});

test('fingerprint is pinned to the canonical log bytes', () => {
  const board = resolveBoard();
  const a = buildHandoffPacket({ log: sampleLog(), board });
  const b = buildHandoffPacket({ log: sampleLog(), board });
  assert.equal(a.fingerprint, b.fingerprint, 'identical logs pin identically');
  const other = new LogEngine();
  other.append(2000, 'golem', 'set', 'node/other', { y: 5 });
  const c = buildHandoffPacket({ log: other.events(), board });
  assert.notEqual(a.fingerprint, c.fingerprint, 'a drifted log must NOT match');
});

test('accepted decisions and open refusals are listed', () => {
  const board = resolveBoard();
  const packet = buildHandoffPacket({ log: sampleLog(), board });
  assert.deepEqual(packet.decisions, [
    { id: treatment.id, status: 'accepted', path: treatment.path },
  ]);
  assert.deepEqual(packet.openRefusals, []);
});

test('unresolved treatments surface as open refusals', () => {
  const unresolved: Treatment = { ...treatment, path: null, status: 'unresolved' };
  const board = createTreatmentBoard('head-1', [unresolved]);
  const packet = buildHandoffPacket({ log: sampleLog(), board });
  assert.deepEqual(packet.openRefusals, [
    { id: unresolved.id, rule: 'treatment_unresolved' },
  ]);
});

test('packet is a projection: it never carries a second source of truth', () => {
  const board = resolveBoard();
  const packet: HandoffPacket = buildHandoffPacket({ log: sampleLog(), board });
  const keys = Object.keys(packet).toSorted();
  assert.deepEqual(keys, [
    'decisions',
    'eventCount',
    'fingerprint',
    'head',
    'notProven',
    'openRefusals',
    'phase',
  ]);
});

test('NOT PROVEN claims are explicit, not implied', () => {
  const board = resolveBoard();
  const packet: HandoffPacket = buildHandoffPacket({ log: sampleLog(), board });
  assert.ok(
    packet.notProven.some((claim) => claim.toLowerCase().includes('visual')),
    'visual-review limit must be an explicit NOT PROVEN claim',
  );
});
