//! ts/test-launch-checkpoint.ts — the launch checkpoint gate (product-horizon
//! §191). The falsifiable claim: one user completes prompt/import → edit →
//! agent → history → publish, and the journey's own log is inspectable as
//! prior heads — coalesce → commit into the History DAG → every branch version
//! folds to the log prefix it was committed from; reads never move the DAG;
//! undo/redo restore exactly those heads; publish is byte-deterministic and
//! reopen folds to the same state. A refused acquire keeps the checkpoint
//! honest: zero bytes, named, and the journey continues on the log as it
//! stands (launch-loop law, unchanged).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initWasm, foldEvents, coalesceEvents, type Refusal } from './canvas/binding.ts';
import type { State } from './index.ts';
import { memoryPersistIo } from './persist.ts';
import { runCheckpoint, type CheckpointReport } from '../apps/launch-demo/runtime.ts';

const COUNTER = 'a counter with one button that adds one';
const MISSING = 'a prompt that does not exist in the tape';

/** A deterministic monotonic clock — nothing in the checkpoint reads the wall clock. */
function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

function input(projectId: string) {
  return {
    projectId,
    source: { kind: 'prompt', text: COUNTER } as const,
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
  };
}

function stateAtPrefix(report: CheckpointReport, seq: number): State {
  const prefix = report.log
    .trimEnd()
    .split('\n')
    .filter((line) => line !== '' && JSON.parse(line)['seq'] <= seq)
    .join('\n');
  return foldEvents(prefix);
}

/** Every branch version folds to the log prefix its op was committed from. */
function assertHistoryIsAFold(report: CheckpointReport): void {
  const ops = coalesceEvents(report.log);
  assert.equal(report.branch.length, ops.length, 'one DAG version per coalesced op');
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    const version = report.branch[i]!;
    assert.deepEqual(
      report.stateAt(version[0]),
      stateAtPrefix(report, op.to),
      `branch row ${i} (${version[2]}) folds to its log prefix`,
    );
  }
}

test('launch checkpoint: the counter prompt walks the §191 chain, history folds, publish reopens', async () => {
  await initWasm();
  const report = await runCheckpoint(input('c1'));
  assert.equal(report.refusal, null, 'no refusal on a complete journey');

  for (const s of report.steps) {
    assert.equal(s.proven, true, `${s.name} proves`);
    assert.equal(s.refusal, null, `${s.name} carries no refusal`);
  }
  assert.equal(report.steps.length, 8, 'the eight journey stages run');

  assertHistoryIsAFold(report);
  assert.deepEqual(report.stateAt(report.head![0]), foldEvents(report.log), 'head folds to the full log');
  assert.equal(report.undoRestoresPriorHead, true, 'undo restores the prior head state');
  assert.equal(report.redoRestoresHead, true, 'redo restores the head state');
  assert.equal(report.readsDidNotMoveHead, true, 'state_at reads never move the DAG');

  assert.equal(report.publishDeterministic, true, 'two publishes, identical bytes');
  assert.equal(report.reopenFolds, true, 'the unpacked artifact folds to the published state');
  assert.equal(report.artifact !== null, true, 'the checkpoint produced an artifact');
});

test('launch checkpoint: the source leg imports and the same history read holds', async () => {
  await initWasm();
  const fixture = readFileSync(new URL('./adapters/react/fixtures/page.tsx', import.meta.url), 'utf8');
  const report = await runCheckpoint({
    projectId: 'c2',
    source: { kind: 'source', registryId: 'react', text: fixture, rootPath: 'react/root' },
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
  });

  const firstW = JSON.parse(report.log.trimEnd().split('\n')[0]!)['w'];
  assert.equal(firstW, 'import', 'registry writes are journaled as import writes');

  const agent = report.steps[4]!;
  assert.equal(agent.proven, false, 'the tape has no entry for the source journey\'s proposal');
  assert.deepEqual(agent.refusal, { rule: 'golem_no_tape', path: 'prompt' } as Refusal, 'propose refuses by name');
  assert.deepEqual(report.refusal, agent.refusal, 'the checkpoint names the same refusal');

  assertHistoryIsAFold(report);
  assert.deepEqual(report.stateAt(report.head![0]), foldEvents(report.log), 'head folds to the full log');
  assert.equal(report.undoRestoresPriorHead, true, 'undo restores the prior head state');
  assert.equal(report.redoRestoresHead, true, 'redo restores the head state');
  assert.equal(report.publishDeterministic, true, 'publish stays deterministic on the source leg');
  assert.equal(report.reopenFolds, true, 'reopen folds to the same state');
});

test('launch checkpoint: a refused acquire journals zero bytes and the checkpoint names it', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runCheckpoint({
    projectId: 'c3',
    source: { kind: 'prompt', text: MISSING },
    target: 'react',
    store,
    clock: ticker(),
  });
  assert.deepEqual(report.refusal, { rule: 'golem_no_tape', path: 'prompt' } as Refusal, 'the checkpoint names the missing tape');
  assert.equal(report.log, '', 'a refused journey appends no byte');
  assert.equal(report.branch.length, 0, 'an empty log has no history');
  assert.equal(report.artifact, null, 'no artifact is produced');
  assert.equal(await store.read(), '', 'the store stays empty');
});

test('launch checkpoint: undo/redo move the DAG, reads never do, two runs are byte-identical', async () => {
  await initWasm();
  const first = await runCheckpoint(input('c4'));
  const second = await runCheckpoint(input('c4'));

  assert.equal(JSON.stringify(first), JSON.stringify(second), 'same input + fresh stores -> identical checkpoint reports');
  assert.equal(first.head![0], first.branch[first.branch.length - 1]![0], 'head is the last branch version');
  assert.equal(first.branch.length >= 3, true, 'acquire + edit + agent are distinct versions');
  assert.deepEqual(
    first.stateAt(first.branch[first.branch.length - 2]![0]),
    stateAtPrefix(first, coalesceEvents(first.log)[coalesceEvents(first.log).length - 2]!.to),
    'the prior head folds to the pre-agent prefix',
  );
});
