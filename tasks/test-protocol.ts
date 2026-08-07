import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { formatReport, readyPackets, validatePackets, type WorkPacket } from './protocol.ts';

const packet = (id: string, dependsOn: string[] = []): WorkPacket => ({
  id,
  lane: 'product',
  objective: 'prove one launch outcome',
  owner: 'agent-a',
  dependsOn,
  inputs: ['fixture'],
  outputs: ['evidence'],
  refusalCases: ['invalid input is named'],
  gate: './verify.sh',
  launchMetric: 'published artifact',
});

test('protocol accepts a complete acyclic packet set and finds ready work', () => {
  const packets = [packet('import'), packet('publish', ['import'])];
  assert.deepEqual(validatePackets(packets), []);
  assert.deepEqual(readyPackets(packets, new Set()), ['import']);
  assert.deepEqual(readyPackets(packets, new Set(['import'])), ['publish']);
});

test('protocol rejects missing dependencies and cycles', () => {
  assert.deepEqual(validatePackets([packet('publish', ['missing'])]), [
    'publish depends on missing packet missing',
  ]);
  assert.deepEqual(validatePackets([packet('a', ['b']), packet('b', ['a'])]), [
    'dependency cycle detected',
  ]);
});

test('protocol rejects duplicate IDs and missing required fields', () => {
  assert.deepEqual(validatePackets([packet('import'), packet('import')]), [
    'duplicate packet import',
  ]);
  assert.deepEqual(validatePackets([{ ...packet('publish'), gate: '' }]), [
    'publish is missing a required field',
  ]);
});

test('report separates proof from remaining uncertainty', () => {
  assert.equal(formatReport({
    packet: packet('publish'),
    status: 'green',
    evidence: ['URL served', 'reopened byte-identically'],
    notProven: ['visual quality'],
  }), [
    'PACKET publish [green]',
    'PROVEN: URL served; reopened byte-identically',
    'NOT PROVEN: visual quality',
  ].join('\n'));
});
