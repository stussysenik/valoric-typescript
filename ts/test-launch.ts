//! ts/test-launch.ts — the launch-loop gate (openspec/changes/launch-loop, spec: loop).
//!
//! The falsifiable claim: a person imports or describes a page, edits the running
//! result, and publishes it without a handoff — and the journey is one typed packet
//! in which every step either proves or refuses by name, a refused step appends
//! zero bytes, and the journey never reads the wall clock. Under node with a memory
//! store and the frozen tape, two runs of the same input produce identical reports.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  type Refusal,
} from './canvas/binding.ts';
import { validateState, type State } from './index.ts';
import { runJourney, type JourneyInput, type JourneyReport } from './launch.ts';
import { memoryPersistIo, type PersistIo } from './persist.ts';
import { unpackPublishArtifact } from './publish.ts';
import { LaunchRuntime } from '../apps/launch/runtime.ts';

const COUNTER = 'a counter with one button that adds one';
const STEPS = ['acquire', 'fold', 'preview', 'edit', 'propose', 'accept', 'publish', 'reopen'] as const;

/** A deterministic monotonic clock — the journey never shares a millisecond. */
function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

function counterJourney(projectId = 'j1'): JourneyInput {
  return {
    projectId,
    source: { kind: 'prompt', text: COUNTER },
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
  };
}

function reopenedState(report: JourneyReport): State {
  assert.ok(report.artifact !== null, 'the journey produced a publish artifact');
  return foldEvents(unpackPublishArtifact(report.artifact).log);
}

test('launch: the counter prompt walks all eight steps, all proven, reopen folds to the same state', async () => {
  await initWasm();
  const report = await runJourney(counterJourney());

  assert.deepEqual(
    report.steps.map((s) => s.name),
    STEPS,
    'the eight stage names appear in order',
  );
  for (const s of report.steps) {
    assert.equal(s.proven, true, `${s.name} proves`);
    assert.equal(s.refusal, null, `${s.name} carries no refusal`);
  }
  assert.equal(validateState(foldEvents(report.log)), null, 'the final log folds grammar-valid');
  assert.deepEqual(reopenedState(report), foldEvents(report.log), 'reopen equals the state published from');
});

test('launch: the source leg imports through the registry with w:import and reopen round-trips', async () => {
  await initWasm();
  const fixture = readFileSync(new URL('./adapters/react/fixtures/page.tsx', import.meta.url), 'utf8');
  const report = await runJourney({
    projectId: 'j2',
    source: { kind: 'source', registryId: 'react', text: fixture, rootPath: 'react/root' },
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
  });

  for (const s of report.steps) {
    if (s.proven) assert.equal(s.refusal, null, `${s.name} proves without a refusal`);
    else assert.ok(s.refusal !== null, `${s.name} refuses by name and continues`);
  }
  const lines = report.log.trimEnd().split('\n');
  for (const line of lines.slice(0, 3)) {
    assert.equal(JSON.parse(line)['w'], 'import', 'registry writes are journaled as import writes');
  }
  assert.deepEqual(reopenedState(report), foldEvents(report.log), 'reopen equals the state published from');
});

test('launch: the human edit journals w:human and is undoable in the fold', async () => {
  await initWasm();
  const report = await runJourney(counterJourney());
  const editStep = report.steps[3]!;
  assert.equal(editStep.proven, true, 'the edit proves');
  assert.ok(editStep.detail.includes('count.x'), 'the edit detail names the path');

  const lines = report.log.trimEnd().split('\n');
  const humanIdx = lines.findIndex((l) => JSON.parse(l)['w'] === 'human' && JSON.parse(l)['kind'] === 'set');
  assert.ok(humanIdx >= 0, 'the human gesture journals a set event');
  const human = JSON.parse(lines[humanIdx]!);
  assert.equal(human['payload']['path'], 'count', 'the gesture sets the count node');
  assert.equal(human['payload']['fields']['x'], 8, 'the gesture moves count.x by the journey delta');

  const before = foldEvents(lines.slice(0, humanIdx).join('\n'));
  const after = foldEvents(lines.slice(0, humanIdx + 1).join('\n'));
  assert.equal(before['count']!['x'], 0, 'folding without the gesture restores the pre-edit value');
  assert.equal(after['count']!['x'], 8, 'folding through the gesture holds the edited value');
});

test('launch: a prompt absent from the tape refuses by name at every step, zero bytes', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runJourney({
    projectId: 'j3',
    source: { kind: 'prompt', text: 'a prompt that does not exist in the tape' },
    target: 'react',
    store,
    clock: ticker(),
  });

  assert.deepEqual(report.steps[0]!.refusal, { rule: 'golem_no_tape', path: 'prompt' } as Refusal, 'acquire names the missing tape');
  for (const s of report.steps) {
    assert.equal(s.proven, false, `${s.name} proves nothing on an empty journey`);
    assert.ok(s.refusal !== null && s.refusal.rule !== '', `${s.name} names its refusal`);
  }
  assert.equal(report.log, '', 'a refused journey appends no byte');
  assert.equal(report.artifact, null, 'no artifact is produced');
  assert.equal(await store.read(), '', 'the store stays empty');
});

test('launch: the store leg survives save and two runs of one input are byte-identical', async () => {
  await initWasm();
  const first = await runJourney(counterJourney('j4'));
  const second = await runJourney(counterJourney('j4'));

  assert.equal(canonicalizeLog(first.log), first.log, 'the report log is canonical');
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'same input + fresh stores -> identical reports');
});

test('launch: a refused import appends zero bytes — the version header is never journaled for a refused source', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runJourney({
    projectId: 'j5',
    source: { kind: 'source', registryId: 'no-such-registry', text: '<main></main>', rootPath: 'x/root' },
    target: 'react',
    store,
    clock: ticker(),
  });

  assert.deepEqual(report.steps[0]!.refusal, { rule: 'unregistered_source', path: 'x/root' } as Refusal, 'acquire names the unregistered source');
  assert.equal(report.log, '', 'a refused import journals no byte — the version header stays out of the log');
  assert.equal(report.artifact, null, 'no artifact is produced');
  assert.equal(await store.read(), '', 'the store stays empty');
});

test('launch: a corrupt complete log line at boot refuses by name — boot never throws, zero bytes change (T23)', async () => {
  await initWasm();
  const canonical = canonicalizeLog(await runJourney(counterJourney()).then((r) => r.log));
  const corrupt = canonical + '\n{"seq":99,"t":99,"w":"human" BROKEN\n';
  const io = memoryPersistIo(corrupt);

  let result: Awaited<ReturnType<typeof LaunchRuntime.boot>> | null = null;
  let threw: unknown = null;
  try {
    result = await LaunchRuntime.boot(io, () => Date.now());
  } catch (err) {
    threw = err;
  }
  assert.equal(threw, null, 'boot must not throw on a corrupt complete line');
  assert.ok(result !== null);
  assert.deepEqual(result.refusal, { rule: 'corrupt_log_line', path: '' } as Refusal, 'the parse class refuses by the FORMAT §1 name, not the unreachable boot_corrupt_log');
  assert.deepEqual(result.runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded');
  assert.equal(await io.read(), corrupt, 'the corrupt bytes are never touched, never truncated, never overwritten');
  result.runtime.free();
});
