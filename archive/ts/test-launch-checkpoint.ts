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
import { initWasm, foldEvents, coalesceEvents, LogEngine, type Refusal } from './canvas/binding.ts';
import type { Op, State } from './index.ts';
import { memoryPersistIo } from './persist.ts';
import { runCheckpoint, replayLog, type CheckpointReport } from '../apps/launch-demo/runtime.ts';
import { validateProposalOp } from './launch.ts';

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

test('launch checkpoint: replay never throws — a malformed journal refuses by name (the live-model wire class)', async () => {
  await initWasm();
  const engine = new LogEngine();
  engine.append(1, 'golem', 'mark_open', 'doc', {});
  engine.append(1, 'golem', 'set', 'wire:button.pressed->expr/call/inc', { active: 1 });
  engine.append(1, 'golem', 'mark_close', 'doc', {});
  const malformed = engine.events();
  engine.free();

  const out = replayLog(malformed);
  assert.deepEqual(
    out.refusal,
    { rule: 'malformed_wire', path: 'wire:button.pressed->expr/call/inc' } as Refusal,
    'the malformed wire refuses by name — a throw is a checkpoint contract breach',
  );
  assert.equal(out.branch.length, 0, 'no history rows on a refused journal');
  assert.equal(out.head, null, 'no head on a refused journal');
  out.engine.free();
});

test('launch checkpoint: replay refuses an orphan wire by name, still never throws', async () => {
  await initWasm();
  const engine = new LogEngine();
  engine.append(1, 'golem', 'mark_open', 'doc', {});
  engine.append(1, 'golem', 'set', 'wire:a.x->b.x', { active: 1 });
  engine.append(1, 'golem', 'mark_close', 'doc', {});
  const orphan = engine.events();
  engine.free();

  const out = replayLog(orphan);
  assert.deepEqual(
    out.refusal,
    { rule: 'orphan_wire', path: 'wire:a.x->b.x' } as Refusal,
    'a well-formed wire to missing endpoints refuses orphan_wire by name',
  );
  assert.equal(out.branch.length, 0, 'no history rows on a refused journal');
  out.engine.free();
});

test('launch checkpoint: replay of a valid journal proves — the belt never false-refuses', async () => {
  await initWasm();
  const engine = new LogEngine();
  engine.append(1, 'golem', 'mark_open', 'doc', {});
  engine.append(1, 'golem', 'set', 'a', { x: 0 });
  engine.append(1, 'golem', 'set', 'b', { x: 0 });
  engine.append(1, 'golem', 'set', 'wire:a.x->b.x', { active: 1 });
  engine.append(1, 'golem', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();

  const out = replayLog(log);
  assert.equal(out.refusal, null, 'a valid journal replays clean');
  assert.equal(out.branch.length, coalesceEvents(log).length, 'one history row per coalesced op');
  assert.notEqual(out.head, null, 'a head exists on a clean replay');
  out.engine.free();
});

test('launch checkpoint: the acquire gate refuses a non-conforming proposal before any byte lands', async () => {
  await initWasm();
  const malformed: Op = {
    id: 'op-malformed',
    name: 'acquire',
    fwd: {
      'count': { x: 0 },
      'wire:button.pressed->expr/call/inc': { active: 1 },
    },
    inv: {},
    from: 0,
    to: 0,
  };
  assert.deepEqual(
    validateProposalOp(malformed),
    { rule: 'malformed_wire', path: 'wire:button.pressed->expr/call/inc' } as Refusal,
    'a live model\'s non-conforming wire refuses by name at the acquire gate',
  );

  const orphan: Op = {
    id: 'op-orphan',
    name: 'acquire',
    fwd: { 'wire:a.x->b.x': { active: 1 } },
    inv: {},
    from: 0,
    to: 0,
  };
  assert.deepEqual(
    validateProposalOp(orphan),
    { rule: 'orphan_wire', path: 'wire:a.x->b.x' } as Refusal,
    'a wire to missing endpoints refuses orphan_wire at the acquire gate',
  );

  const sound: Op = {
    id: 'op-sound',
    name: 'acquire',
    fwd: {
      'count': { x: 0 },
      'expr/clock': { kind: 3 },
      'expr/call/add': { kind: 2, op: 0 },
      'expr/call/add/0': { kind: 0, value: 1 },
      'expr/call/add/1': { kind: 1, 'target:count.x': 1 },
    },
    inv: {},
    from: 0,
    to: 0,
  };
  assert.equal(validateProposalOp(sound), null, 'a conforming proposal passes the acquire gate');
});
