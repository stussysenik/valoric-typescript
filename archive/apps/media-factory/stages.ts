//! apps/media-factory/stages.ts — typed stage metadata (openspec/changes/
//! media-factory, specs/media-factory/spec.md §"sessions are named
//! proposals"). One typed model over the journey's own report and log: a
//! stage row and a session are projections, never a second state. The
//! canonical log stays the only source of truth — nothing in this module
//! writes to it, and nothing here imports the wasm core.

import type { Refusal } from '../../ts/canvas/binding.ts';

/** The seven stages of the first generation round trip (spec scenario order),
 * plus the adversarial probe row a refused review proposal produces. */
export type MediaStageName =
  | 'chat'
  | 'generate'
  | 'inspect'
  | 'edit'
  | 'review'
  | 'publish'
  | 'reopen'
  | 'review-refusal';

export type StageStatus = 'proven' | 'refused';

export const MEDIA_STAGES: readonly MediaStageName[] = [
  'chat',
  'generate',
  'inspect',
  'edit',
  'review',
  'publish',
  'reopen',
];

/** One stage of the round trip: proven, or refused with the named path and rule. */
export interface MediaStageRow {
  readonly stage: MediaStageName;
  readonly status: StageStatus;
  readonly refusal: Refusal | null;
  readonly detail: string;
}

/**
 * A session is a named proposal: the stage it ran, the document head it ran
 * against (a version id from the journey's own history DAG), and a typed
 * result — the accepted op id, or the refusal naming its path and rule.
 */
export interface MediaSession {
  readonly stage: MediaStageName;
  readonly sourceHead: string | null;
  readonly proposal: {
    /** true + opId = accepted; false + refusal = refused by name; null = a
     * read-only stage (inspect/publish/reopen) carries no proposal. */
    readonly accepted: boolean | null;
    readonly opId: string | null;
    readonly refusal: Refusal | null;
  };
}

/** Provenance over the journey's own log: head, op count, byte size. */
export interface MediaProvenance {
  readonly head: string | null;
  readonly ops: number;
  readonly logBytes: number;
}

/** The destination stages the spec lists (ingest, editorial, ...). None has a
 * gated implementation — each is named `NOT PROVEN`, never simulated. */
export interface DestinationStage {
  readonly stage: string;
  readonly status: 'NOT PROVEN';
}

export const DESTINATION_STAGES: readonly DestinationStage[] = [
  'ingest',
  'editorial',
  'graphics',
  'audio',
  'review',
  'playout',
  'archive',
  'rights',
  'quality control',
].map((stage) => ({ stage, status: 'NOT PROVEN' as const }));

/** Which journey steps carry which media stage (spec scenario order). For a
 * chat brief the generation IS the acquire gesture, so the generate stage
 * reads both the acquire and the fold — a refused generation then names its
 * root cause, not the downstream empty-log symptom. This is the ONE map the
 * workbench consumes: the stage rows (deriveStages) and the sessions
 * (roundtrip.ts deriveSessions) derive from the same table — a session and a
 * row for the same stage can never disagree about which journey steps carry
 * it. */
export const STAGE_STEPS: Readonly<Record<MediaStageName, readonly string[]>> = {
  chat: ['acquire'],
  generate: ['acquire', 'fold'],
  inspect: ['preview'],
  edit: ['edit'],
  review: ['propose', 'accept'],
  publish: ['publish'],
  reopen: ['reopen'],
  'review-refusal': [],
};

/**
 * Derive the seven stage rows from the journey's own steps. Pure: the same
 * steps always produce the same rows, and no row writes to the log. A stage
 * is proven exactly when every journey step it maps to proved; a step the
 * journey never ran refuses as `missing_step` naming the stage's path.
 */
export function deriveStages(
  steps: readonly { readonly name: string; readonly proven: boolean; readonly refusal: Refusal | null; readonly detail: string }[],
): MediaStageRow[] {
  return MEDIA_STAGES.map((stage) => {
    const mapped = STAGE_STEPS[stage]
      .map((name) => steps.find((s) => s.name === name))
      .filter((s) => s !== undefined);
    if (mapped.length === 0) {
      return {
        stage,
        status: 'refused',
        refusal: { rule: 'missing_step', path: stage },
        detail: 'no journey step carries this stage',
      };
    }
    const refusal = mapped.map((s) => s!.refusal).find((r) => r !== null) ?? null;
    return {
      stage,
      status: refusal === null && mapped.every((s) => s!.proven) ? 'proven' : 'refused',
      refusal,
      detail: mapped.map((s) => s!.detail).filter((d) => d !== '').join('; '),
    };
  });
}
