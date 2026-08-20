import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { directCreateStoryboard } from './storyboard.ts';
import { refusalTrace, traceAction, type TraceInput } from './trace.ts';

const input: TraceInput = {
  storyboard: directCreateStoryboard.id,
  actionIndex: 1,
  window: 'Design',
  command: 'component.create',
  events: '[event]\n',
  foldedState: '{"root":{"x":0}}',
  persistedBytes: '[event]\n',
  outcome: 'accepted',
};

test('trace: one action gets a deterministic correlation id and fingerprints', () => {
  const first = traceAction(input);
  const second = traceAction(input);
  assert.deepEqual(first, second);
  assert.equal(first.correlationId, 'direct-create-v1:1');
  assert.equal(first.eventCount, 1);
  assert.equal(first.window, 'Design');
  assert.equal(first.outcome, 'accepted');
  assert.notEqual(first.persistenceFingerprint, '');
  assert.notEqual(first.foldFingerprint, '');
});

test('trace: refusal carries rule, path, correlation id, and zero-byte proof', () => {
  const trace = refusalTrace({ ...input, outcome: 'refused' }, { rule: 'orphan_node', path: 'box/1' });
  assert.equal(trace.outcome, 'refused');
  assert.deepEqual(trace.refusal, { rule: 'orphan_node', path: 'box/1' });
  assert.equal(trace.eventCount, 0);
  assert.equal(trace.persistenceFingerprint, traceAction({ ...input, events: '', persistedBytes: '' }).persistenceFingerprint);
});
