//! ts/workspace/representations.ts — the treatment workbench view-model seam
//! (treatment-workbench task 1.4). These functions are PURE: a TreatmentBoard
//! (and, for handoff, a document log) in, a render-ready view-model out. They
//! own no state and touch no DOM. The shell calls them during render() and
//! paints the returned shapes; the phase rail and treatment board dispatch
//! intents by calling back into ts/treatments/phase.ts. The document stays the
//! only source of truth — these are projections, the same role handoff.ts
//! plays for the packet.

import { buildHandoffPacket, type HandoffPacket } from '../treatments/handoff.ts';
import {
  TREATMENT_PHASES,
  type Treatment,
  type TreatmentBoard,
  type TreatmentPhase,
  type TreatmentStatus,
} from '../treatments/phase.ts';

// ---------------------------------------------------------------------------
// Phase rail
// ---------------------------------------------------------------------------

export interface PhaseRailPhase {
  readonly name: TreatmentPhase;
  readonly index: number;
  readonly isCurrent: boolean;
  readonly isCompleted: boolean;
}

export interface PhaseRailView {
  readonly phases: readonly PhaseRailPhase[];
  readonly current: TreatmentPhase;
}

/** Derive the phase-rail view from the board. The current phase is the board's;
 *  every earlier phase is completed. No phase is ever marked complete ahead
 *  of the board — the rail is a pure projection of board.phase. */
export function phaseRailView(board: TreatmentBoard): PhaseRailView {
  const currentIndex = TREATMENT_PHASES.indexOf(board.phase);
  const phases = TREATMENT_PHASES.map(
    (name, index): PhaseRailPhase => ({
      name,
      index,
      isCurrent: name === board.phase,
      isCompleted: index < currentIndex,
    }),
  );
  return { phases, current: board.phase };
}

// ---------------------------------------------------------------------------
// Treatment board
// ---------------------------------------------------------------------------

export interface TreatmentRowView {
  readonly id: string;
  readonly title: string;
  readonly rationale: string;
  readonly path: string | null;
  readonly status: TreatmentStatus;
  readonly evidence: readonly string[];
  readonly isSelected: boolean;
  /** A treatment can be accepted only when it carries a non-empty IR path. */
  readonly acceptOk: boolean;
}

export interface TreatmentBoardView {
  readonly phase: TreatmentPhase;
  readonly head: string;
  readonly selectedTreatment: string | null;
  readonly rows: readonly TreatmentRowView[];
  /** Count of treatments still unresolved — drives the advance-phase gate. */
  readonly unresolvedCount: number;
  /** True once every treatment is decided (accepted/rejected) and none unresolved. */
  readonly allDecided: boolean;
}

export function treatmentBoardView(board: TreatmentBoard): TreatmentBoardView {
  const rows = board.treatments.map(
    (treatment: Treatment): TreatmentRowView => ({
      id: treatment.id,
      title: treatment.title,
      rationale: treatment.rationale,
      path: treatment.path,
      status: treatment.status,
      evidence: treatment.evidence,
      isSelected: board.selectedTreatment === treatment.id,
      acceptOk: treatment.path !== null && treatment.path !== '',
    }),
  );
  const unresolvedCount = board.treatments.filter(
    (t) => t.status === 'unresolved' || t.path === null || t.path === '',
  ).length;
  const allDecided =
    board.treatments.length > 0 &&
    board.treatments.every(
      (t) => t.status === 'accepted' || t.status === 'rejected',
    );
  return {
    phase: board.phase,
    head: board.head,
    selectedTreatment: board.selectedTreatment,
    rows,
    unresolvedCount,
    allDecided,
  };
}

// ---------------------------------------------------------------------------
// Handoff representation — delegates to the pure packet builder.
// ---------------------------------------------------------------------------

export interface HandoffView {
  readonly packet: HandoffPacket;
}

export function handoffView(log: string, board: TreatmentBoard): HandoffView {
  return { packet: buildHandoffPacket({ log, board }) };
}
