//! The workspace gate's runner (workspace task 9.1/9.2): runs the
//! cumulative criteria and prints `GATE OK <criterion>` / `GATE FAIL
//! <criterion>: <detail>` per line plus the `NOT PROVEN:` lines, and the
//! run fails when any criterion fails. The review-port guard and the
//! verify.sh wiring belong to PM-01 — this leg is the deliverable.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { runWorkspaceGate, gateLines } from './gate.ts';

test('workspace gate: every criterion passes mechanically', () => {
  const checks = runWorkspaceGate();
  const lines = gateLines(checks);
  for (const line of lines) {
    console.log(line);
  }
  const failed = checks.filter((c) => !c.ok);
  assert.deepEqual(
    failed.map((c) => `${c.name}: ${c.detail}`),
    [],
    'every criterion must pass; the NOT PROVEN lines are the honest remainder',
  );
});

test('workspace gate: the NOT PROVEN lines name what no gate ran', () => {
  const lines = gateLines(runWorkspaceGate());
  assert.ok(lines.some((l) => l.startsWith('NOT PROVEN: first render <100ms')), 'first-render is never self-certified');
  assert.ok(lines.some((l) => l.startsWith('NOT PROVEN: visual quality')), 'the live review is the user\'s');
  assert.ok(lines.some((l) => l.startsWith('NOT PROVEN: the four kid-bar scenarios')), 'kid-bar scenarios are the user\'s');
});
