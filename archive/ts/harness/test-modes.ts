import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { appendEntry, type ProcessLogEntry } from './log.ts';
import { MODE_NAMES, appendLoss, modeProfile, openSession } from './modes.ts';

test('opens a session by rendering the mode contract into the log', () => {
  const opened = openSession([], 'build', 'ship slice 1');
  assert.equal(opened.kind, 'opened');
  if (opened.kind === 'opened') {
    assert.equal(opened.log.length, 1);
    assert.equal(opened.entry.intent, 'session-open');
    assert.equal(opened.entry.mode, 'build');
    assert.equal(opened.entry.seq, 1);
    if (opened.entry.outcome.kind === 'note') {
      assert.match(opened.entry.outcome.text, /session opened in build/);
    } else {
      assert.fail('session-open outcome should be a note');
    }
    assert.match(opened.entry.outputs[0] ?? '', /MODE: build/);
    assert.match(opened.entry.outputs[0] ?? '', /LOSS FUNCTIONS/);
    assert.match(opened.entry.outputs[0] ?? '', /WRITE POLICY/);
  }
});

test('an undeclared mode refuses with mode_unknown and appends nothing', () => {
  const r = openSession([], 'freeform', 'anything');
  assert.equal(r.kind, 'refused');
  if (r.kind === 'refused') {
    assert.equal(r.refusal.name, 'mode_unknown');
    assert.match(r.refusal.reason, /freeform/);
    assert.match(r.refusal.question, /plan/);
  }
});

test('a discovered loss appends before the report entry', () => {
  const opened = openSession([], 'autoresearch', 'measure cold start');
  assert.equal(opened.kind, 'opened');
  if (opened.kind === 'opened') {
    const withLoss = appendLoss(opened.log, 'autoresearch', 'weak measurement');
    assert.equal(withLoss.log.length, 2);
    assert.equal(withLoss.entry.intent, 'loss');
    assert.equal(withLoss.entry.seq, 2);
    if (withLoss.entry.outcome.kind === 'note') {
      assert.match(withLoss.entry.outcome.text, /weak measurement/);
    } else {
      assert.fail('loss outcome should be a note');
    }
    const report: ProcessLogEntry = {
      seq: 3,
      mode: 'autoresearch',
      intent: 'report',
      inputs: ['VERDICT | EVIDENCE'],
      outputs: ['measured'],
      outcome: { kind: 'gate', exitCode: 0, proof: 'report printed' },
    };
    const closed = appendEntry(withLoss.log, report);
    assert.equal(closed.kind, 'appended');
    if (closed.kind === 'appended') {
      assert.equal(closed.log.length, 3);
      assert.deepEqual(
        closed.log.map((e) => e.intent),
        ['session-open', 'loss', 'report'],
      );
    }
  }
});

test('re-exports the task-side mode profiles', () => {
  assert.ok(MODE_NAMES.includes('ralph'));
  assert.equal(modeProfile('agent').purpose, 'execute one owned dossier slice');
  assert.equal(modeProfile('concurrent').writes, 'append-only events through the shared seam; serialize shared files');
});
