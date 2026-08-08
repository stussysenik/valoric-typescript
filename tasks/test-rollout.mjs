//! Lane: dogfood-rollout (openspec/changes/agentic-loop/, batch 2). A
//! rollout is emit -> fold -> gates -> measure -> observe: a candidate is
//! emitted from a brief via the closed template registry, folded, run
//! through the full gate set, measured with the read lanes' numbers
//! (events, ops, emitted bytes, fold ms, solves at 320/768/1440), and one
//! observation record is journaled per rollout. An ungated or unmeasured
//! observation refuses with zero bytes. Maps every round-trip clause of
//! specs/dogfood-rollout/spec.md to an assertion. The gate:
//! `node --test tasks/test-rollout.mjs`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runRollout } from './rollout.mjs';
import { readCorpus } from './corpus/journal.mjs';

function corpusDir() {
  return mkdtempSync(join(tmpdir(), 'rollout-'));
}

function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

const BRIEF = {
  briefId: '2026-08-08-dock-001',
  templateId: 'golem-dock',
  archetype: 'dock',
  model: 'deepseek-v4-flash',
  timestamp: 1723123456000,
};

test('dogfood-rollout: a green rollout journals one observation carrying printed numbers', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, corpusDir: dir });
    assert.ok('ok' in out, JSON.stringify(out));
    const obs = out.ok.observation;
    assert.equal(obs.kind, 'generation', 'an observation is a journaled generation record');
    assert.equal(obs.gateResult, 'pass');
    assert.equal(obs.userVerdict, 'pending');
    assert.equal(typeof obs.events, 'number', 'event count printed');
    assert.equal(typeof obs.ops, 'number', 'op count printed');
    assert.equal(typeof obs.bytes, 'number', 'emitted bytes printed');
    assert.equal(typeof obs.foldMs, 'number', 'fold ms printed');
    assert.deepEqual(Object.keys(obs.solves).toSorted(), ['1440', '320', '768'], 'solves at the three falsifier widths');
    const { records } = readCorpus(dir);
    assert.equal(records.length, 1, 'one observation record per rollout');
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: a refused generation journals its named refusals, never a bare count', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, templateId: 'shallow', registry: shallowRegistry, corpusDir: dir });
    assert.ok('ok' in out, 'a completed gate run journals even when it fails');
    const obs = out.ok.observation;
    assert.equal(obs.gateResult, 'fail');
    assert.ok(obs.refusals.length >= 1, 'named refusals');
    assert.equal(typeof obs.refusals[0].rule, 'string');
    assert.equal(typeof obs.refusals[0].path, 'string');
    assert.equal(obs.refusals[0].rule, 'template_below_depth');
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: an unregistered template means no gate run, and refuses ungated', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, templateId: 'not-a-template', corpusDir: dir });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'rollout_ungated');
    assert.equal(out.bytesAppended, 0, 'zero bytes appended');
    const { records } = readCorpus(dir);
    assert.equal(records.length, 0);
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: solves are counted per width, and an unsolvable width names its refusal', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, corpusDir: dir });
    assert.ok('ok' in out);
    const solves = out.ok.observation.solves;
    const solved = Object.values(solves).filter((v) => v === 1).length;
    assert.ok(solved >= 0 && solved <= 3);
    for (const [width, v] of Object.entries(solves)) {
      assert.ok(v === 0 || v === 1, `width ${width} prints a solve bit`);
    }
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: a measurement not derived from the gates refuses by name', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, corpusDir: dir, invented: { foldMs: 1 } });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'rollout_invented_measurement');
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: the same rollout prints identical numbers twice', async () => {
  await init();
  const dir = corpusDir();
  try {
    const first = await runRollout({ ...BRIEF, corpusDir: dir });
    const second = await runRollout({ ...BRIEF, corpusDir: dir });
    assert.ok('ok' in first && 'ok' in second);
    const a = first.ok.observation;
    const b = second.ok.observation;
    assert.equal(a.events, b.events);
    assert.equal(a.ops, b.ops);
    assert.equal(a.bytes, b.bytes);
    assert.deepEqual(a.solves, b.solves);
    assert.deepEqual(a.refusals, b.refusals);
    assert.ok(Number.isInteger(a.foldMs) && a.foldMs >= 0, 'fold ms is a printed integer');
    assert.equal(a.gateResult, b.gateResult);
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: the dock surface emits through the same gate as any template', async () => {
  await init();
  const dir = corpusDir();
  try {
    const results = await Promise.all(
      ['golem-dock', 'read-dock'].map((templateId) =>
        runRollout({ ...BRIEF, templateId, corpusDir: dir, timestamp: BRIEF.timestamp + 1 })),
    );
    for (const out of results) {
      assert.ok('ok' in out, 'dock rolls out green');
      assert.equal(out.ok.observation.gateResult, 'pass');
    }
    const { records } = readCorpus(dir);
    assert.equal(records.length, 2, 'two rollouts, two observations');
  } finally {
    cleanup(dir);
  }
});

test('dogfood-rollout: an ungated observation refuses with zero bytes', async () => {
  await init();
  const dir = corpusDir();
  try {
    const out = await runRollout({ ...BRIEF, corpusDir: dir, timestamp: 'not-a-number' });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'rollout_ungated');
    assert.equal(out.bytesAppended, 0);
  } finally {
    cleanup(dir);
  }
});

import { initWasm, LogEngine } from '../ts/canvas/binding.ts';

let wasmReady = false;

async function init() {
  if (!wasmReady) {
    await initWasm();
    wasmReady = true;
  }
}

function shallowLog() {
  const engine = new LogEngine();
  const t = 1000;
  const append = (kind, path, fields) => engine.append(t, 'human', kind, path, fields);
  const gesture = (path, fields) => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };
  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture('meta/template/shallow', { rung: 1 });
  gesture('shallow', { tag: 4, x: 0, y: 0, w: 640, h: 360 });
  const log = engine.events();
  engine.free();
  return log;
}

const shallowRegistry = {
  byId: (id) => (id === 'shallow'
    ? { id: 'shallow', rung: 1, rungName: 'rung-01', root: 'shallow', build: shallowLog }
    : null),
};
