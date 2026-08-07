//! apps/media-factory/test.ts — the media-factory red-first gate (task 1).
//! The falsifiable claim (DOCS/MEDIA-FACTORY.md §"What the first gate proves"):
//! a chat brief generates a valid project document — and the fold equals the
//! frozen generated contract byte for byte; the visual surface is a
//! deterministic projection of the folded document; a human edit and an
//! accepted review proposal use the same append seam; a refusal appends zero
//! document bytes and names its path and rule; publish is deterministic;
//! reopen folds to the published state; and the venue map names every
//! unbuilt stage NOT BUILT, never simulated.
//!
//! This gate is the task-1 pair of apps/media-factory/test-media-factory.ts
//! (stage metadata + provenance): the generated-contract and surface-breadth
//! legs live here, the typed-session legs there. Both share one runtime.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, type Refusal } from '../../ts/canvas/binding.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import {
  runMediaRoundTrip,
  type MediaRoundTripInput,
} from './roundtrip.ts';
import { GENERATION_BRIEF, MISSING_BRIEF, INVALID_REVIEW_OP, VENUE_STAGES } from './fixture.ts';

function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

function input(projectId: string, brief: string = GENERATION_BRIEF): MediaRoundTripInput {
  return {
    projectId,
    brief,
    store: memoryPersistIo(),
    clock: ticker(),
    target: 'react',
    root: 'media/root',
  };
}

test('media round trip: a chat brief generates a valid document and the full loop proves', async () => {
  await initWasm();
  const report = await runMediaRoundTrip(input('m1'));
  assert.equal(report.refusals.length, 0, 'the happy path carries no refusal');
  for (const row of report.stages) {
    assert.equal(row.status, 'proven', `${row.stage} proves`);
    assert.equal(row.refusal, null, `${row.stage} carries no refusal`);
  }
  assert.equal(report.generationIsValid, true, 'the generated document is grammar-valid');
  assert.deepEqual(report.state, report.expectedDocument, 'the fold matches the frozen generated contract');
  assert.equal(report.previewIsProjection, true, 'the emit is a deterministic projection of the fold');
  assert.equal(report.editRestoresPriorState, true, 'replay of the prefix restores the pre-edit state');
  assert.equal(report.reviewAcceptedAppends, true, 'an accepted review proposal journals through the same seam');
  assert.equal(report.publishDeterministic, true, 'two publishes, identical bytes');
  assert.equal(report.reopenFolds, true, 'the unpacked artifact folds to the published state');
});

test('media round trip: a refused generation appends zero bytes and stays in provenance', async () => {
  await initWasm();
  const report = await runMediaRoundTrip(input('m2', MISSING_BRIEF));
  const gen = report.stages.find((s) => s.stage === 'generate')!;
  assert.equal(gen.status, 'refused', 'generation refuses');
  assert.deepEqual(gen.refusal, { rule: 'golem_no_tape', path: 'prompt' } as Refusal, 'the refusal names its rule');
  assert.equal(report.log, '', 'a refused generation appends no byte');
  assert.ok(report.refusals.length >= 1, 'the refusal is visible in provenance');
  assert.deepEqual(report.refusals[0], { rule: 'golem_no_tape', path: 'prompt' } as Refusal, 'provenance names path and rule');
  assert.equal(report.artifact, null, 'no artifact is produced');
  assert.equal(report.state, null, 'no folded state is produced');
});

test('media round trip: a refused review appends zero bytes, names path and rule, provenance holds it', async () => {
  await initWasm();
  const report = await runMediaRoundTrip({ ...input('m3'), reviewOp: INVALID_REVIEW_OP });
  const review = report.stages.find((s) => s.stage === 'review')!;
  assert.equal(review.status, 'proven', 'the happy review leg still proves');
  const bad = report.stages.find((s) => s.stage === 'review-refusal')!;
  assert.equal(bad.status, 'refused', 'the adversarial review refuses');
  assert.equal(bad.refusal?.rule, 'orphan_wire', 'the refusal names the rule');
  assert.equal(bad.refusal?.path, 'wire:count.x->missing.x', 'the refusal names the path');
  assert.equal(report.reviewRefusedZeroBytes, true, 'a refused review proposal appends zero bytes');
  assert.equal(report.refusals.some((r) => r.rule === 'orphan_wire'), true, 'the refusal remains visible in provenance');
});

test('media round trip: surface breadth is staged — unimplemented venues say NOT BUILT', async () => {
  await initWasm();
  const report = await runMediaRoundTrip(input('m4'));
  for (const venue of VENUE_STAGES) {
    const status = report.venueStatus[venue];
    assert.equal(status, 'NOT BUILT', `${venue} is named honestly, never simulated`);
  }
  assert.equal(report.venueStatus['generation'], 'PROVED', 'the generated-project venue is proved');
  assert.equal(report.venueStatus['review'], 'PROVED', 'the review venue is proved');
  assert.equal(report.venueStatus['delivery'], 'PROVED', 'deterministic delivery is proved');
});

test('media round trip: same brief and seams, two runs are byte-identical', async () => {
  await initWasm();
  const first = await runMediaRoundTrip(input('m5'));
  const second = await runMediaRoundTrip(input('m5'));
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'the round trip is deterministic');
  assert.equal(first.log, second.log, 'the logs match byte-for-byte');
  assert.deepEqual(
    first.artifact && Array.from(first.artifact),
    second.artifact && Array.from(second.artifact),
    'the artifacts match byte-for-byte',
  );
});

test('media round trip: the store holds exactly the canonical log after the journey', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runMediaRoundTrip({ ...input('m6'), store });
  assert.equal(await store.read(), report.log, 'the store holds the canonical log, nothing else');
  assert.equal(foldEvents(report.log) !== null, true, 'the stored log folds');
});
