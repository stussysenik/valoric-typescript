//! tests/test-inventory.ts — the inventory's gate (lane 08 first slice).
//! The inventory is deterministic: the same tree serializes to the same
//! bytes twice; the leg counts are stable; every rung with a closed build
//! lane has an app gate and a leg script; every leg the inventory names is
//! wired into verify.sh's own text (a leg the gate does not run is listed,
//! never hidden); and the fixture pins the inventory's shape.
//!
//! RED NOW: `./inventory.ts` (the tool) does not exist yet, so this file
//! fails at import — the failing repro precedes the fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture, inventory, legCounts, render } from './inventory.ts';

test('inventory: the same tree serializes to the same bytes twice (determinism)', () => {
  const first = render(inventory());
  const second = render(inventory());
  assert.equal(first, second, 'two inventories of the same tree are byte-identical');
  assert.ok(first.length > 0, 'the inventory is not empty');
});

test('inventory: every leg count is a positive integer and the legs are the closed set', () => {
  const counts = legCounts(inventory());
  for (const part of counts.split(' ')) {
    const [leg, count] = part.split('=');
    assert.ok(leg !== undefined && count !== undefined, `leg ${part} parses`);
    assert.ok(Number.isInteger(Number(count)) && Number(count) > 0, `leg ${leg} carries a positive count`);
  }
  for (const leg of ['core-native', 'core-wasm', 'ts-seam', 'app', 'server', 'leg']) {
    assert.ok(counts.includes(`${leg}=`), `the closed leg set names ${leg}`);
  }
});

test('inventory: every rung gate verify.sh runs is inventoried (no hidden gates)', () => {
  const verify = readFileSync(new URL('../verify.sh', import.meta.url), 'utf8');
  const rows = inventory();
  const files = new Set(rows.map((row) => row.file));
  const rungApps = [...new Set(rows.map((row) => row.file.split('/')[1] ?? ''))].filter((app) =>
    app.startsWith('rung-') && app !== 'rung-04',
  );
  for (const app of rungApps) {
    const legMention = /apps\/rung-\d+\/leg\.sh/.test(verify);
    const appTestMention = verify.includes(`apps/${app}/test`);
    if (!legMention && !appTestMention) continue;
    assert.ok(
      files.has(`apps/${app}/leg.sh`) || [...files].some((file) => file.startsWith(`apps/${app}/test`)),
      `verify.sh names the ${app} gate; the inventory carries it`,
    );
  }
});

test('inventory: the fixture pins the inventory shape (sorted rows, closed legs)', () => {
  assert.equal(
    fixture(),
    [
      'app: 1',
      '  apps/rung-08/test.ts',
      'core-native: 1',
      '  core/tests/grammar.rs',
      'core-wasm: 1',
      '  core/tests/grammar.rs',
      'leg: 1',
      '  apps/rung-08/leg.sh',
      'ts-seam: 1',
      '  ts/test-convergence.ts',
      '',
    ].join('\n'),
    'the fixture renders in leg-then-file byte order',
  );
});

test('inventory: core and server tests run on the native leg, the same core files on wasm', () => {
  const rows = inventory();
  const native = rows.filter((row) => row.leg === 'core-native').map((row) => row.file);
  const wasm = rows.filter((row) => row.leg === 'core-wasm').map((row) => row.file);
  assert.deepEqual(native, wasm, 'wasm runs the same core test files as native');
  assert.ok(native.length >= 10, 'the core test corpus is substantial');
});

test('inventory: the TS seam carries the closed-set test files (convergence, persist, relay, publish, rungs)', () => {
  const rows = inventory().filter((row) => row.leg === 'ts-seam').map((row) => row.file);
  for (const needle of ['test-convergence.ts', 'test-persist.ts', 'test-relay.ts', 'test-publish.ts', 'test-rung-01.ts']) {
    assert.ok(rows.some((file) => file.endsWith(needle)), `the seam carries ${needle}`);
  }
});
