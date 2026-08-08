//! apps/media-factory/test-media-factory.ts — the media round-trip gate
//! (openspec/changes/media-factory, specs/media-factory/spec.md). The
//! falsifiable claim: one brief walks chat -> generate -> inspect -> edit ->
//! review -> publish -> reopen as typed stage metadata over the journey's own
//! report and log; a session carries a named stage, a source document head,
//! and a typed proposal result (accepted op id or a refusal naming its path
//! and rule); every refusal appends zero bytes and stays visible in
//! provenance; publish is deterministic and reopen folds to the same state;
//! the destination stages are named `NOT PROVEN`, never simulated. The report
//! is a pure projection — the canonical log is the only state model, and the
//! store's bytes after the round trip equal the report's log.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';

import { initWasm, coalesceEvents, foldEvents } from '../../ts/canvas/binding.ts';
import { memoryPersistIo, type PersistIo } from '../../ts/persist.ts';
import {
  runMediaRoundTrip,
  type MediaRoundTripReport,
} from './roundtrip.ts';
import {
  DESTINATION_STAGES,
  MEDIA_STAGES,
  deriveStages,
} from './stages.ts';
import { prefixThrough } from '../launch-demo/compare.ts';

const COUNTER = 'a counter with one button that adds one';
const MISSING = 'a prompt that does not exist in the tape';

/** A deterministic monotonic clock — nothing in the round trip reads the wall clock. */
function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

/** A clock that throws — the REFUSALS.md `unexpected` boundary probe. */
function throwingClock(): number {
  throw new Error('relay vanished');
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

/** Every session's source head folds to the log prefix that stood before its stage. */
function assertSessionsFoldToTheirHeads(report: MediaRoundTripReport): void {
  const ops = coalesceEvents(report.log);
  for (const session of report.sessions) {
    if (session.sourceHead === null) continue;
    const index = report.checkpoint.branch.findIndex((row) => row[0] === session.sourceHead);
    assert.ok(index >= 0, `${session.stage} head is a real branch version`);
    assert.deepEqual(
      report.checkpoint.stateAt(session.sourceHead),
      foldEvents(prefixThrough(report.log, ops[index]!.to)),
      `${session.stage} head folds to the prefix that stood before its stage`,
    );
  }
}

test('media round trip: the counter brief walks all seven stages proven, heads fold, publish reopens', async () => {
  await initWasm();
  const report = await runMediaRoundTrip(input('m1'));

  assert.equal(report.refusal, null, 'no refusal on a complete round trip');
  assert.deepEqual(
    report.stages.map((s) => s.stage),
    [...MEDIA_STAGES],
    'the seven media stages run in the spec order',
  );
  for (const row of report.stages) {
    assert.equal(row.status, 'proven', `${row.stage} proves`);
    assert.equal(row.refusal, null, `${row.stage} carries no refusal`);
  }

  const ops = coalesceEvents(report.log);
  assert.equal(ops.length, 3, 'acquire, edit and accept are one gesture each');
  assert.equal(report.provenance.ops, 3, 'provenance counts the coalesced ops');
  assert.ok(report.provenance.logBytes > 0, 'provenance reports the log size');

  const chat = report.sessions.find((s) => s.stage === 'chat')!;
  assert.equal(chat.sourceHead, null, 'chat runs against the blank log');
  assert.deepEqual(chat.proposal, { accepted: true, opId: ops[0]!.id, refusal: null }, 'chat proposal is the accepted acquire');

  const generate = report.sessions.find((s) => s.stage === 'generate')!;
  assert.equal(generate.sourceHead, null, 'generation IS the acquire gesture — it runs against the blank log too');
  assert.deepEqual(
    generate.proposal,
    { accepted: true, opId: ops[0]!.id, refusal: null },
    'generate proposal is the accepted acquire op, never a fabricated third state',
  );

  const edit = report.sessions.find((s) => s.stage === 'edit')!;
  assert.equal(edit.sourceHead, report.checkpoint.branch[0]?.[0], 'edit runs against the generated head');
  assert.deepEqual(edit.proposal, { accepted: true, opId: ops[1]!.id, refusal: null }, 'edit proposal is the accepted human op');

  const review = report.sessions.find((s) => s.stage === 'review')!;
  assert.equal(review.sourceHead, report.checkpoint.branch[1]?.[0], 'review runs against the head after the edit');
  assert.deepEqual(review.proposal, { accepted: true, opId: ops[2]!.id, refusal: null }, 'review proposal is the accepted op');

  const publish = report.sessions.find((s) => s.stage === 'publish')!;
  assert.equal(publish.sourceHead, report.checkpoint.head?.[0], 'publish runs against the final head');
  assert.equal(report.provenance.head, report.checkpoint.head?.[0], 'provenance names the final head');

  assert.equal(report.checkpoint.publishDeterministic, true, 'two publishes, identical bytes');
  assert.equal(report.checkpoint.reopenFolds, true, 'the unpacked artifact folds to the published state');
  assert.equal(report.artifact !== null, true, 'the round trip produced an artifact');

  assertSessionsFoldToTheirHeads(report);

  // The typed session contract (spec: sessions are named proposals): a proposal
  // stage carries exactly one of {accepted op id} or {a refusal naming path and
  // rule} — never a third state; a read-only stage carries no proposal (null).
  const PROPOSAL_STAGES = new Set(['chat', 'generate', 'edit', 'review']);
  for (const session of report.sessions) {
    if (PROPOSAL_STAGES.has(session.stage)) {
      const accepted = session.proposal.accepted === true;
      const refused = session.proposal.accepted === false;
      assert.ok(
        accepted !== refused,
        `${session.stage} session is either accepted or refused, never a third state`,
      );
      if (accepted) {
        assert.ok(session.proposal.opId !== null, `${session.stage} accepted session names its op`);
        assert.equal(session.proposal.refusal, null, `${session.stage} accepted session carries no refusal`);
      } else {
        assert.equal(session.proposal.opId, null, `${session.stage} refused session carries no op`);
        assert.ok(session.proposal.refusal !== null, `${session.stage} refused session names its refusal`);
        assert.ok(session.proposal.refusal.path !== '', `${session.stage} refusal names a path`);
      }
    } else {
      assert.equal(session.proposal.accepted, null, `${session.stage} is a read-only stage — no proposal`);
      assert.equal(session.proposal.opId, null, `${session.stage} read-only stage carries no op`);
      assert.equal(session.proposal.refusal, null, `${session.stage} read-only stage carries no refusal`);
    }
  }

  const names = new Set(DESTINATION_STAGES.map((d) => d.stage));
  for (const wanted of ['ingest', 'editorial', 'graphics', 'audio', 'review', 'playout', 'archive', 'rights', 'quality control']) {
    assert.ok(names.has(wanted), `destination stage ${wanted} is listed`);
  }
  for (const destination of DESTINATION_STAGES) {
    assert.equal(destination.status, 'NOT PROVEN', `${destination.stage} is never simulated as built`);
  }
});

test('media round trip: a refused brief names path and rule, appends zero bytes, provenance is empty', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runMediaRoundTrip({
    projectId: 'm2',
    source: { kind: 'prompt', text: MISSING },
    target: 'react',
    store,
    clock: ticker(),
  });

  assert.deepEqual(report.refusal, { rule: 'golem_no_tape', path: 'prompt' }, 'the refusal names its rule and path');
  assert.equal(report.log, '', 'a refused brief appends no byte');
  assert.equal(report.provenance.ops, 0, 'an empty log has no ops');
  assert.equal(report.provenance.head, null, 'an empty log has no head');
  assert.equal(report.artifact, null, 'no artifact is produced');
  assert.equal(await store.read(), '', 'the store stays empty');

  const chat = report.stages.find((s) => s.stage === 'chat')!;
  assert.equal(chat.status, 'refused', 'chat refuses');
  assert.deepEqual(chat.refusal, { rule: 'golem_no_tape', path: 'prompt' }, 'the stage row names the same refusal');

  for (const row of report.stages) {
    if (row.refusal !== null) {
      assert.ok(row.refusal.path !== '', `${row.stage} refusal names a path`);
      assert.ok(row.refusal.rule !== '', `${row.stage} refusal names a rule`);
    }
  }

  const chatSession = report.sessions.find((s) => s.stage === 'chat')!;
  assert.deepEqual(
    chatSession.proposal,
    { accepted: false, opId: null, refusal: { rule: 'golem_no_tape', path: 'prompt' } },
    'the session proposal is refused by name',
  );
});

test('media round trip: the source leg imports, stage metadata reads the same shape, review refuses by name', async () => {
  await initWasm();
  const fixture = new URL('../../ts/adapters/react/fixtures/page.tsx', import.meta.url);
  const text = await import('node:fs').then((fs) => fs.readFileSync(fixture, 'utf8'));
  const report = await runMediaRoundTrip({
    projectId: 'm3',
    source: { kind: 'source', registryId: 'react', text, rootPath: 'react/root' },
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
  });

  assert.equal(report.stages.find((s) => s.stage === 'chat')!.status, 'proven', 'import acquires');
  assert.equal(report.stages.find((s) => s.stage === 'edit')!.status, 'proven', 'the edit applies');

  const review = report.stages.find((s) => s.stage === 'review')!;
  assert.equal(review.status, 'refused', 'the tape has no proposal for the source journey');
  assert.deepEqual(review.refusal, { rule: 'golem_no_tape', path: 'prompt' }, 'review refuses by name');

  const reviewSession = report.sessions.find((s) => s.stage === 'review')!;
  assert.deepEqual(
    reviewSession.proposal,
    { accepted: false, opId: null, refusal: { rule: 'golem_no_tape', path: 'prompt' } },
    'the refused session carries the typed refusal',
  );
  assert.equal(report.checkpoint.publishDeterministic, true, 'publish stays deterministic on the source leg');
  assert.equal(report.checkpoint.reopenFolds, true, 'reopen folds on the source leg');
});

test('media round trip: the report is a pure projection — identical briefs give byte-identical reports and the store holds the log alone', async () => {
  await initWasm();
  const first = await runMediaRoundTrip(input('m4'));
  const second = await runMediaRoundTrip(input('m4'));
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'same input + fresh stores -> identical reports');

  const store = memoryPersistIo();
  const report = await runMediaRoundTrip({
    projectId: 'm4',
    source: { kind: 'prompt', text: COUNTER },
    target: 'react',
    store,
    clock: ticker(),
  });
  assert.equal(await store.read(), report.log, 'the store holds exactly the canonical log');

  const steps = report.checkpoint.steps;
  assert.deepEqual(
    deriveStages(steps),
    deriveStages(steps),
    'stage derivation is a pure function of the journey steps',
  );
});

test('media round trip: a rejecting store is a named refusal, never an unhandled rejection (sweep-7 persist class)', async () => {
  await initWasm();
  const store: PersistIo = {
    read: async () => '',
    write: async () => {
      throw new Error('disk full');
    },
  };
  const report = await runMediaRoundTrip({
    projectId: 'm7',
    source: { kind: 'prompt', text: COUNTER },
    target: 'react',
    store,
    clock: ticker(),
  });
  assert.ok(
    report.refusals.some((r) => r.rule === 'persist_failed'),
    'the rejected write is a named refusal in provenance',
  );
  assert.ok(report.log.length > 0, 'the in-memory log stays authoritative in the report');
  assert.ok(
    report.refusal === null || report.refusal.rule === 'persist_failed',
    'no failure escapes unnamed: the journey refuses persist_failed, or nothing',
  );
});

test('media round trip: an unexpected throw inside the checkpoint refuses by name — never escapes, zero bytes (REFUSALS.md)', async () => {
  await initWasm();
  const report = await runMediaRoundTrip({
    projectId: 'm5',
    source: { kind: 'prompt', text: COUNTER },
    target: 'react',
    store: memoryPersistIo(),
    clock: throwingClock,
  });

  assert.deepEqual(report.refusal, { rule: 'unexpected', path: 'checkpoint' }, 'the checkpoint refuses by name');
  assert.equal(report.log, '', 'an unexpected throw changes no byte');
  assert.equal(report.artifact, null, 'no artifact is produced');
  const chat = report.stages.find((s) => s.stage === 'chat')!;
  assert.equal(chat.status, 'refused', 'the stage row names the refusal');
  assert.deepEqual(chat.refusal, { rule: 'unexpected', path: 'checkpoint' }, 'the stage row carries the named refusal');
  assert.equal(report.checkpoint.publishDeterministic, false, 'no determinism proof without a log');
});
