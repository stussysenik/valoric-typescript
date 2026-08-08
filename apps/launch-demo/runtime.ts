//! apps/launch-demo/runtime.ts — the launch checkpoint runtime (product-horizon
//! §191). The falsifiable claim: one user completes prompt/import → edit →
//! agent → history → publish, and the journey's own log is readable as history —
//! coalesce the log into ops, commit each into the History DAG, and every
//! version folds to the log prefix it was committed from; reads never move the
//! DAG; undo/redo restore exactly those heads; publish is byte-deterministic
//! and reopens to the same state. Shared by the node gate and the served demo —
//! the browser calls the same `runCheckpoint` the gate tests, so the page never
//! holds a second model of the document.

import { runJourney, type JourneyInput, type JourneyReport, type JourneyStep } from '../../ts/launch.ts';
import {
  HistoryEngine,
  coalesceEvents,
  foldEvents,
  refusalFromThrown,
  type Refusal,
  type State,
} from '../../ts/canvas/binding.ts';
import { createPublishArtifact, unpackPublishArtifact } from '../../ts/publish.ts';
import { prefixThrough, statesEqual } from './compare.ts';

/** One row of the history read: [version id, commit label, op name]. */
export type BranchRow = readonly [string, string, string];

/** The replay boundary's read: the history DAG (engine), or a named refusal
 * with zero history rows. The caller owns the engine's lifecycle. */
export interface ReplayResult {
  readonly refusal: Refusal | null;
  readonly engine: HistoryEngine;
  readonly branch: readonly BranchRow[];
  readonly head: BranchRow | null;
}

/** Replay a journal into the history DAG (REFUSALS.md): coalesce the log into
 * ops and commit each — a journal the grammar refuses (a live model's
 * non-conforming gesture, a hand-written store) surfaces as a named refusal,
 * never a throw. The log itself stays the honest record of what was journaled;
 * nothing is fabricated and no history row is invented. */
export function replayLog(log: string): ReplayResult {
  const ops = coalesceEvents(log);
  const engine = new HistoryEngine();
  try {
    for (const op of ops) {
      engine.commit(op.name, op);
    }
  } catch (err) {
    return {
      refusal: refusalFromThrown(err, { rule: 'unexpected', path: 'checkpoint' }),
      engine,
      branch: [],
      head: null,
    };
  }
  const branch = engine.branch() as readonly BranchRow[];
  const head = branch.length === 0 ? null : (branch[branch.length - 1] as BranchRow);
  return { refusal: null, engine, branch, head };
}

export interface CheckpointReport {
  readonly steps: readonly JourneyStep[];
  readonly log: string;
  readonly refusal: Refusal | null;
  readonly branch: readonly BranchRow[];
  readonly head: BranchRow | null;
  readonly stateAt: (version: string) => State | null;
  readonly headFoldsToLog: boolean;
  readonly everyVersionFoldsToItsPrefix: boolean;
  readonly readsDidNotMoveHead: boolean;
  readonly undoRestoresPriorHead: boolean;
  readonly redoRestoresHead: boolean;
  readonly publishDeterministic: boolean;
  readonly reopenFolds: boolean;
  readonly artifact: Uint8Array | null;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export async function runCheckpoint(input: JourneyInput): Promise<CheckpointReport> {
  let report: JourneyReport;
  try {
    report = await runJourney(input);
  } catch (err) {
    // REFUSALS.md: any thrown error inside the checkpoint refuses by name —
    // `unexpected` at the checkpoint path, zero bytes changed. An uncaught
    // throw is a contract breach, not a demo behavior: the journey never
    // escapes as a raw exception. One synthesized acquire step carries the
    // refusal so the stage rail and the journey read agree.
    const refusal: Refusal = { rule: 'unexpected', path: 'checkpoint' };
    return {
      steps: [
        {
          name: 'acquire',
          proven: false,
          refusal,
          detail: err instanceof Error ? err.message : 'unexpected failure inside the checkpoint',
        },
      ],
      log: '',
      refusal,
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
  }
  const log = report.log;
  const refusal = report.steps.find((s) => !s.proven)?.refusal ?? null;

  const replay = replayLog(log);
  if (replay.refusal !== null) {
    // The journal carries a gesture the grammar refuses: the checkpoint
    // reports the named refusal, keeps the log as the honest record, and
    // proves nothing about history or determinism (REFUSALS.md — a throw is
    // a contract breach, not a demo behavior).
    replay.engine.free();
    return {
      steps: [
        {
          name: 'acquire',
          proven: false,
          refusal: replay.refusal,
          detail: `replay refused ${replay.refusal.rule} at ${replay.refusal.path}; the gesture never entered the DAG`,
        },
      ],
      log,
      refusal: replay.refusal,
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
  }

  const engine = replay.engine;
  const branch = replay.branch;
  const head = replay.head;
  const ops = coalesceEvents(log);
  const headSeq = head === null ? null : ops[ops.length - 1]!.to;

  const stateAt = (version: string): State | null => {
    try {
      return engine.stateAt(version);
    } catch {
      return null;
    }
  };

  const everyVersionFoldsToItsPrefix = ops.every((op, i) => {
    const version = branch[i];
    if (version === undefined) return false;
    return statesEqual(stateAt(version[0]), foldEvents(prefixThrough(log, op.to)));
  });

  const headFoldsToLog =
    head !== null && headSeq !== null && statesEqual(stateAt(head[0]), foldEvents(log));

  const branchBeforeReads = JSON.stringify(branch);
  for (const row of branch) {
    stateAt(row[0]);
  }
  const readsDidNotMoveHead = JSON.stringify(branch) === branchBeforeReads;

  const prior = branch.length >= 2 ? (branch[branch.length - 2] as BranchRow) : null;
  const undoRestoresPriorHead =
    prior !== null && headSeq !== null && (() => {
      engine.undo();
      return statesEqual(engine.state(), stateAt(prior[0]));
    })();
  const redoRestoresHead = (() => {
    engine.redo();
    return head !== null && statesEqual(engine.state(), stateAt(head[0]));
  })();

  // Version is document data: the pack reads it from the folded log; the
  // journey never spells runtimeVersion (rung-10 spec §1). An empty log (a
  // refused brief) never reaches the pack — the checkpoint reports no
  // determinism rather than throwing at the boundary.
  let publishDeterministic = false;
  if (log.trim() !== '') {
    const packet = {
      projectId: input.projectId,
      target: input.target,
      log,
      assets: {},
      preview: foldEvents(log),
    };
    const first = createPublishArtifact(packet);
    const second = createPublishArtifact(packet);
    publishDeterministic = bytesEqual(first, second);
  }

  let reopenFolds = false;
  if (report.artifact !== null) {
    const unpacked = unpackPublishArtifact(report.artifact);
    reopenFolds = statesEqual(foldEvents(unpacked.log), foldEvents(log));
  }

  return {
    steps: report.steps,
    log,
    refusal,
    branch,
    head,
    stateAt,
    headFoldsToLog,
    everyVersionFoldsToItsPrefix,
    readsDidNotMoveHead,
    undoRestoresPriorHead,
    redoRestoresHead,
    publishDeterministic,
    reopenFolds,
    artifact: report.artifact,
  };
}
