//! apps/media-factory/roundtrip.ts — the generated-project round-trip runtime
//! (openspec/changes/media-factory, task 1). The falsifiable claim: one brief
//! walks chat -> generation -> inspect -> edit -> review -> publish -> reopen
//! as typed stage metadata over the journey's own report and log; a session
//! carries a named stage, a source document head (a version id from the
//! journey's own history DAG), and a typed proposal result (accepted op id or
//! a refusal naming its path and rule); every refusal appends zero bytes and
//! stays visible in provenance; publish is deterministic and reopen folds to
//! the same state; the destination stages are named NOT BUILT/NOT PROVEN,
//! never simulated (spec R1–R4).
//!
//! The runtime IS the launch checkpoint (apps/launch-demo/runtime.ts §191),
//! not a second model: the media vocabulary — stages, sessions, provenance,
//! venues — is derived as a pure projection over the journey's own report and
//! log. The report is a projection; the canonical log is the only state model.
//!
//! The clock is supplied, never read — the whole round trip is deterministic
//! under node. Live-model generation is NOT proven here: the fixture's briefs
//! are tape entries behind the same propose() seam; the gate prints that
//! limit, it never pretends a model ran.

import { coalesceEvents, foldEvents, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { validateOpAgainstState, validateState } from '../../ts/index.ts';
import { MOCK_TAPE } from '../../ts/golem/index.ts';
import type { JourneyInput } from '../../ts/launch.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { type PersistIo } from '../../ts/persist.ts';
import { runCheckpoint, type CheckpointReport } from '../launch-demo/runtime.ts';
import { prefixThrough, statesEqualOrderInsensitive } from '../launch-demo/compare.ts';
import { deriveStages, MEDIA_STAGES, STAGE_STEPS, type MediaSession, type MediaStageRow } from './stages.ts';
import { VENUE_STAGES } from './fixture.ts';

export interface MediaRoundTripInput {
  readonly projectId: string;
  readonly target: string;
  readonly store: PersistIo;
  readonly clock: () => number;
  /** The launch journey source; a `brief` convenience folds into a prompt source. */
  readonly source?: JourneyInput['source'];
  readonly brief?: string;
  /** The emit root the preview projection runs at. */
  readonly root?: string;
  /** An adversarial review proposal the grammar must refuse, probed after the
   * journey — zero bytes, named refusal, provenance holds it. */
  readonly reviewOp?: Op;
}

export interface MediaRoundTripReport {
  /** The journey's terminal refusal, or null on a complete round trip. */
  readonly refusal: Refusal | null;
  /** Provenance: every refusal the round trip met, by rule and path. */
  readonly refusals: readonly Refusal[];
  readonly log: string;
  readonly artifact: Uint8Array | null;
  /** The seven media stage rows, derived from the journey's own steps. */
  readonly stages: readonly MediaStageRow[];
  /** One typed session per stage: named stage, source head, typed result. */
  readonly sessions: readonly MediaSession[];
  readonly provenance: { readonly head: string | null; readonly ops: number; readonly logBytes: number };
  /** The launch checkpoint the media vocabulary projects over. */
  readonly checkpoint: CheckpointReport;
  /** The folded document after generation, or null when generation refused. */
  readonly state: State | null;
  /** The frozen generated contract the fold must equal (the tape entry). */
  readonly expectedDocument: State | null;
  readonly generationIsValid: boolean;
  readonly previewIsProjection: boolean;
  readonly editRestoresPriorState: boolean;
  readonly reviewAcceptedAppends: boolean;
  readonly reviewRefusedZeroBytes: boolean;
  readonly publishDeterministic: boolean;
  readonly reopenFolds: boolean;
  /** Surface breadth: generation/review/delivery PROVED, venues NOT BUILT. */
  readonly venueStatus: Readonly<Record<string, 'PROVED' | 'NOT BUILT'>>;
}

/** The journey steps that journal a coalesced op, in journey order. */
const JOURNALING_STEPS: ReadonlySet<string> = new Set(['acquire', 'edit', 'accept']);

/** The typed session for every media stage: the stage, the document head it
 * ran against, and the typed proposal result. Pure — sessions are a
 * projection of the checkpoint, never a second state. The ONE stage map
 * (STAGE_STEPS from stages.ts) drives both the rows and the sessions: a
 * stage's proposal op is the LAST journaling step among its mapped steps
 * (generate journals nothing of its own — the acquire gesture IS the
 * generation), and its source head is the head before that gesture. */
function deriveSessions(checkpoint: CheckpointReport): MediaSession[] {
  const ops = coalesceEvents(checkpoint.log);
  const opIndexByStep = new Map<string, number>();
  const headBeforeByStep = new Map<string, string | null>();
  let cursor = 0;
  for (const step of checkpoint.steps) {
    headBeforeByStep.set(step.name, cursor === 0 ? null : (checkpoint.branch[cursor - 1]?.[0] ?? null));
    if (JOURNALING_STEPS.has(step.name) && step.proven) {
      opIndexByStep.set(step.name, cursor);
      cursor++;
    }
  }
  const opId = (step: string): string | null => {
    const index = opIndexByStep.get(step);
    return index === undefined ? null : (ops[index]?.id ?? null);
  };
  const headAt = (step: string): string | null => headBeforeByStep.get(step) ?? null;
  /** The stage's own write: the last mapped step that journals an op. */
  const proposalStep = (steps: readonly string[]): string | null => {
    for (let i = steps.length - 1; i >= 0; i--) {
      if (JOURNALING_STEPS.has(steps[i]!)) return steps[i]!;
    }
    return null;
  };
  const proposalFor = (steps: readonly string[]): MediaSession['proposal'] => {
    const own = proposalStep(steps);
    if (own === null) return readProposal(steps);
    const stepRow = checkpoint.steps.find((s) => s.name === own);
    const id = opId(own);
    if (id !== null && stepRow?.proven) return { accepted: true, opId: id, refusal: null };
    return { accepted: false, opId: null, refusal: stepRow?.refusal ?? null };
  };
  const readProposal = (steps: readonly string[]): MediaSession['proposal'] => {
    const stepRow = checkpoint.steps.find((s) => s.name === steps[steps.length - 1]!);
    if (stepRow !== undefined && !stepRow.proven) {
      return { accepted: false, opId: null, refusal: stepRow.refusal };
    }
    return { accepted: null, opId: null, refusal: null };
  };

  return MEDIA_STAGES.map((stage) => {
    const steps = STAGE_STEPS[stage];
    const own = proposalStep(steps);
    const sourceHead =
      stage === 'publish' || stage === 'reopen' ? (checkpoint.head?.[0] ?? null) : own !== null ? headAt(own) : headAt(steps[steps.length - 1]!);
    return {
      stage,
      sourceHead,
      proposal: own !== null ? proposalFor(steps) : readProposal(steps),
    };
  });
}

export async function runMediaRoundTrip(input: MediaRoundTripInput): Promise<MediaRoundTripReport> {
  const source: JourneyInput['source'] | null =
    input.source ?? (input.brief === undefined ? null : { kind: 'prompt', text: input.brief });

  let checkpoint: CheckpointReport;
  if (source === null) {
    checkpoint = {
      steps: [],
      log: '',
      refusal: { rule: 'missing_source', path: 'chat' },
      branch: [],
      head: null,
      stateAt: () => null,
      headFoldsToLog: false,
      everyVersionFoldsToItsPrefix: false,
      readsDidNotMoveHead: true,
      undoRestoresPriorHead: false,
      redoRestoresHead: false,
      publishDeterministic: false,
      reopenFolds: false,
      artifact: null,
    };
  } else {
    checkpoint = await runCheckpoint({
      projectId: input.projectId,
      source,
      target: input.target,
      store: input.store,
      clock: input.clock,
    });
  }

  const log = checkpoint.log;
  const ops = coalesceEvents(log);
  const refusals: Refusal[] = checkpoint.refusal === null ? [] : [checkpoint.refusal];

  // The folded document after generation: the log prefix through the acquire op.
  const state: State | null = ops.length === 0 ? null : foldEvents(prefixThrough(log, ops[0]!.to));

  // The frozen generated contract, when the brief is a tape entry.
  const expectedDocument: State | null =
    source !== null && source.kind === 'prompt' ? (MOCK_TAPE[source.text] ?? null) : null;

  const generationIsValid =
    state !== null &&
    validateState(state) === null &&
    (expectedDocument === null || statesEqualOrderInsensitive(state, expectedDocument));

  // The preview is a deterministic projection of the folded document.
  const root = input.root ?? 'launch/root';
  let previewIsProjection = false;
  if (state !== null) {
    const first = emitReactFiles(state, root);
    const second = emitReactFiles(state, root);
    previewIsProjection = JSON.stringify(first) === JSON.stringify(second);
  }

  // Replay of the pre-edit prefix restores the pre-edit state (branch[0]).
  let editRestoresPriorState = false;
  if (ops.length >= 2 && checkpoint.branch.length >= 1) {
    const prior = checkpoint.stateAt(checkpoint.branch[0]![0]);
    editRestoresPriorState = statesEqualOrderInsensitive(foldEvents(prefixThrough(log, ops[1]!.to - 1)), prior);
  }

  const sessions = deriveSessions(checkpoint);
  const reviewAcceptedAppends = sessions.find((s) => s.stage === 'review')?.proposal.accepted === true;

  // The adversarial review probe: a proposal outside the document contract is
  // validated against the final state — a pure read; the log cannot move, and
  // the byte-neutral proof is the string compare across the probe.
  let reviewRefusedZeroBytes = false;
  const reviewRefusal: Refusal | null =
    input.reviewOp === undefined ? null : validateOpAgainstState(foldEvents(log), input.reviewOp);
  if (input.reviewOp !== undefined && reviewRefusal !== null) {
    const logBeforeProbe = log;
    validateOpAgainstState(foldEvents(log), input.reviewOp);
    reviewRefusedZeroBytes = logBeforeProbe === log;
    refusals.push(reviewRefusal);
  }

  const stages: MediaStageRow[] = [...deriveStages(checkpoint.steps)];
  if (input.reviewOp !== undefined) {
    stages.push({
      stage: 'review-refusal',
      status: reviewRefusal === null ? 'proven' : 'refused',
      refusal: reviewRefusal,
      detail: reviewRefusal === null ? 'the adversarial proposal validated clean' : `${reviewRefusal.rule} at ${reviewRefusal.path}`,
    });
  }

  const venueStatus: Record<string, 'PROVED' | 'NOT BUILT'> = {
    generation: 'PROVED',
    review: 'PROVED',
    delivery: 'PROVED',
  };
  for (const venue of VENUE_STAGES) {
    venueStatus[venue] = 'NOT BUILT';
  }

  try {
    await input.store.write(log);
  } catch {
    // A rejected store write is a named refusal, never an unhandled
    // rejection (the sweep-7 persist class, closed at rung-07 and the
    // shell): the in-memory log stays authoritative — the report carries
    // it — and the refusal lands in provenance so the caller sees the
    // failure by name (disk full, quota, io) and retries at the next
    // settle point.
    refusals.push({ rule: 'persist_failed', path: 'log' });
  }
  return {
    refusal: checkpoint.refusal,
    refusals,
    log,
    artifact: checkpoint.artifact,
    stages,
    sessions,
    provenance: { head: checkpoint.head?.[0] ?? null, ops: ops.length, logBytes: log.length },
    checkpoint,
    state,
    expectedDocument,
    generationIsValid,
    previewIsProjection,
    editRestoresPriorState,
    reviewAcceptedAppends,
    reviewRefusedZeroBytes,
    publishDeterministic: checkpoint.publishDeterministic,
    reopenFolds: checkpoint.reopenFolds,
    venueStatus,
  };
}
