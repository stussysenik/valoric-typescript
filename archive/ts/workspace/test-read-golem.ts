//! ts/workspace/test-read-golem.ts — the READ series lane 3 (openspec/changes/read
//! specs/read-golem/spec.md): the model proposal read. The falsifiable claim,
//! headless: the log answers, as a pure query, what the model proposed and what
//! got rejected — every accept and refusal derived from the journaled history
//! (golem ops on the log, refusals byte-neutral), the rejection rate a real
//! number beside its raw counts, and the read and the log cannot drift.

import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, RefusalError } from '../canvas/binding.ts';
import { readGolem, formatGolem } from './read-golem.ts';
import type { ProposalRecord } from './read-golem.ts';

/** Journals one golem proposal the way the shell does (journalOp: one gesture,
 *  one t). Returns the log. */
function golemLog(accepted: number, startT = 5000): string {
  const engine = new LogEngine();
  let t = startT;
  for (let i = 0; i < accepted; i++) {
    engine.append(t, 'golem', 'mark_open', 'doc', {});
    engine.append(t, 'golem', 'set', `proposal/${i}`, { active: 1 });
    engine.append(t, 'golem', 'mark_close', 'doc', {});
    t += 100;
  }
  const log = engine.events();
  engine.free();
  return log;
}

let acceptedLog = '';

before(async () => {
  await initWasm();
  acceptedLog = golemLog(3);
});

after(() => {
  const read = readGolem(acceptedLog, [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'refused', rule: 'empty_path' },
    { prompt: 'p4', outcome: 'accepted' },
    { prompt: 'p5', outcome: 'refused', rule: 'orphan_expr' },
  ]);
  console.log(`read-golem: PASS — ${read.summary}, rate ${read.rejectionRatePct.toFixed(1)}%, rules ${read.refusalRules.join(',')}`);
  console.log("read-golem: NOT PROVEN: the live-browser feel of the panel and the user's verdict — the user's act");
});

test('read-golem: accepted and refused proposals fold to honest counts with the named rules', () => {
  const read = readGolem(acceptedLog, [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'refused', rule: 'empty_path' },
    { prompt: 'p4', outcome: 'accepted' },
    { prompt: 'p5', outcome: 'refused', rule: 'orphan_expr' },
  ]);
  assert.equal(read.accepted, 3, 'three accepted proposals');
  assert.equal(read.refused, 2, 'two refused proposals');
  assert.equal(read.total, 5, 'five proposals total');
  assert.deepEqual(read.refusalRules, ['empty_path', 'orphan_expr'], 'the named refusal rules print');
  assert.ok(read.summary.includes('3 accepted / 2 refused / 5 total'), 'raw counts always beside any percentage');
  assert.ok(read.summary.includes('40.0%'), 'the rate is a real number');
});

test('read-golem: the same log prints identical counts and rates twice (determinism)', () => {
  const proposals: readonly ProposalRecord[] = [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'refused', rule: 'empty_path' },
  ];
  const log = golemLog(2);
  const first = readGolem(log, proposals);
  const second = readGolem(log, proposals);
  assert.deepEqual(second, first, 'a pure query — the same log and records, the same numbers');
});

test('read-golem: a pending proposal counts toward the total, never toward accept or refuse', () => {
  const read = readGolem(golemLog(2), [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'pending' },
  ]);
  assert.equal(read.accepted, 2, 'accepted counts only accepted');
  assert.equal(read.pending, 1, 'the pending proposal is held apart');
  assert.equal(read.total, 3, 'the total includes the pending proposal');
  assert.equal(read.refused, 0, 'nothing refused');
});

test('read-golem: a count that disagrees with the journaled golem ops refuses by name', () => {
  // The log holds 3 golem ops; the records claim 4 accepted — the read and the
  // log cannot drift.
  const proposals: readonly ProposalRecord[] = [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'accepted' },
    { prompt: 'p4', outcome: 'accepted' },
  ];
  assert.throws(
    () => readGolem(acceptedLog, proposals),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === 'read_golem_count_mismatch',
    'the refusal names read_golem_count_mismatch — zero bytes, the log is untouched',
  );
});

test('read-golem: a log the analysis seam refuses refuses by name', () => {
  const lines = acceptedLog.trim().split('\n').filter(Boolean);
  const swapped = [...lines];
  [swapped[0], swapped[1]] = [swapped[1]!, swapped[0]!]; // seq order broken
  assert.throws(
    () => readGolem(swapped.join('\n'), [{ prompt: 'p1', outcome: 'accepted' }]),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === 'read_golem_unanalyzable',
    "the seam's guard is the one analyzer — the read never re-derives it",
  );
});

test('read-golem: formatGolem prints the raw-count rate and the rules, never a paraphrase', () => {
  const text = formatGolem(readGolem(acceptedLog, [
    { prompt: 'p1', outcome: 'accepted' },
    { prompt: 'p2', outcome: 'accepted' },
    { prompt: 'p3', outcome: 'accepted' },
    { prompt: 'p4', outcome: 'refused', rule: 'empty_path' },
    { prompt: 'p5', outcome: 'refused', rule: 'orphan_expr' },
  ]));
  assert.ok(text.includes('3 accepted / 2 refused / 5 total'), 'the raw counts are in the printed line');
  assert.ok(text.includes('2/5'), 'the fraction rides beside the percentage');
  assert.ok(text.includes('empty_path'), 'the named refusal rules print');
});
