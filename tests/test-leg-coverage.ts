//! tests/test-leg-coverage.ts — the coverage report's gate (lane 08).
//! The report is deterministic; every leg the inventory carries is reported
//! exactly once, partitioned into wired (verify.sh names it) and unwired
//! (listed, never hidden); an unwired leg is the register's signal, not a
//! silent hole.
//!
//! RED NOW: `./leg-coverage.ts` (the report) does not exist yet, so this
//! file fails at import — the failing repro precedes the fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coverage, fixtureReport } from './leg-coverage.ts';
import { inventory } from './inventory.ts';

test('leg-coverage: the same tree reports the same bytes twice (determinism)', () => {
  assert.equal(coverage(), coverage(), 'two reports of the same tree are byte-identical');
  assert.ok(coverage().length > 0, 'the report is not empty');
});

test('leg-coverage: every leg the inventory carries is reported exactly once', () => {
  const report = coverage();
  const legs = inventory().filter((row) => row.leg === 'leg').map((row) => row.file).toSorted();
  const lines = report.trimEnd().split('\n').filter((line) => /^(wired|unwired): apps\//.test(line));
  assert.equal(lines.length, legs.length, 'one line per leg');
  for (const file of legs) {
    assert.ok(lines.some((line) => line.endsWith(file)), `the report carries ${file}`);
  }
});

test('leg-coverage: wired and unwired partition the set and the counts agree', () => {
  const report = coverage();
  const wired = report.trimEnd().split('\n').filter((line) => line.startsWith('wired: apps/')).length;
  const unwired = report.trimEnd().split('\n').filter((line) => line.startsWith('unwired: apps/')).length;
  assert.ok(report.includes(`legs: ${wired + unwired}`), 'the total is the sum of the partition');
  assert.ok(report.includes(`unwired: ${unwired}`), 'the unwired count is printed beside the green');
});

test('leg-coverage: an unwired leg is listed, never hidden', () => {
  const report = coverage();
  const verify = readFileSync(new URL('../verify.sh', import.meta.url), 'utf8');
  for (const line of report.trimEnd().split('\n')) {
    if (!line.startsWith('wired: ')) continue;
    const file = line.slice('wired: '.length);
    assert.ok(verify.includes(file), `${file} really is wired`);
  }
});

test('leg-coverage: the fixture pins the report shape (wired/unwired lines, counts)', () => {
  assert.equal(
    fixtureReport(),
    [
      'wired: apps/rung-05/leg.sh',
      'unwired: apps/rung-09/leg.sh',
      'legs: 2',
      'unwired: 1',
      '',
    ].join('\n'),
    'the fixture renders legs sorted, partitioned, counted',
  );
});
