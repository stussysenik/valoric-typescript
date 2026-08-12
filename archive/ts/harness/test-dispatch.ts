import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dispatchIntent } from './dispatch.ts';

function fixtureRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-dispatch-'));
  fs.mkdirSync(path.join(root, 'tasks'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'tasks/state.json'),
    JSON.stringify({ phase: 'fixture phase', next: ['fixture next'], parked: [{ sitting: 'CLOSED', item: 'x' }] }),
  );
  fs.writeFileSync(path.join(root, 'gate-ok.sh'), '#!/bin/bash\nexit 0\n');
  fs.writeFileSync(path.join(root, 'gate-bad.sh'), '#!/bin/bash\necho broken\nexit 3\n');
  fs.chmodSync(path.join(root, 'gate-ok.sh'), 0o755);
  fs.chmodSync(path.join(root, 'gate-bad.sh'), 0o755);
  return root;
}

test('verify runs the named gate script and reports its exit', () => {
  const root = fixtureRoot();
  const ok = dispatchIntent(root, { verb: 'verify', args: ['./gate-ok.sh'] });
  assert.equal(ok.kind, 'dispatched');
  if (ok.kind === 'dispatched') {
    assert.equal(ok.exitCode, 0);
    assert.match(ok.summary, /exited 0/);
  }
  const bad = dispatchIntent(root, { verb: 'verify', args: ['./gate-bad.sh'] });
  assert.equal(bad.kind, 'dispatched');
  if (bad.kind === 'dispatched') {
    assert.equal(bad.exitCode, 3);
    assert.match(bad.summary, /exited 3/);
    assert.match(bad.summary, /broken/);
  }
});

test('verify refuses by name when the gate does not exist', () => {
  const r = dispatchIntent(fixtureRoot(), { verb: 'verify', args: ['./no-such-gate.sh'] });
  assert.equal(r.kind, 'refused');
  if (r.kind === 'refused') {
    assert.equal(r.refusal.name, 'intents_unknown');
    assert.match(r.refusal.reason, /no-such-gate/);
  }
});

test('status folds tasks/state.json into a summary', () => {
  const r = dispatchIntent(fixtureRoot(), { verb: 'status', args: [] });
  assert.equal(r.kind, 'dispatched');
  if (r.kind === 'dispatched') {
    assert.match(r.summary, /fixture phase/);
    assert.match(r.summary, /fixture next/);
    assert.match(r.summary, /parked: 1/);
  }
});

test('help lists the closed vocabulary', () => {
  const r = dispatchIntent(fixtureRoot(), { verb: 'help', args: [] });
  assert.equal(r.kind, 'dispatched');
  if (r.kind === 'dispatched') assert.match(r.summary, /verify/);
});

test('promote validates the selector and the change before any write', () => {
  const root = fixtureRoot();
  const noSelector = dispatchIntent(root, { verb: 'promote', args: ['nope'] });
  assert.equal(noSelector.kind, 'refused');
  if (noSelector.kind === 'refused') {
    assert.equal(noSelector.refusal.name, 'intents_ambiguous');
    assert.match(noSelector.refusal.reason, /which task/);
  }
  const noChange = dispatchIntent(root, { verb: 'promote', args: ['ghost', '1.1'] });
  assert.equal(noChange.kind, 'refused');
  if (noChange.kind === 'refused') assert.equal(noChange.refusal.name, 'intents_unknown');
});

test('deliver and review refuse by name in slice 1', () => {
  const root = fixtureRoot();
  const d = dispatchIntent(root, { verb: 'deliver', args: ['templates/hero'] });
  assert.equal(d.kind, 'refused');
  if (d.kind === 'refused') {
    assert.equal(d.refusal.name, 'intents_unknown');
    assert.match(d.refusal.reason, /follow-on/);
  }
  const r = dispatchIntent(root, { verb: 'review', args: ['workspace'] });
  assert.equal(r.kind, 'refused');
  if (r.kind === 'refused') assert.equal(r.refusal.name, 'intents_unknown');
});
