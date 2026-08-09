export const TREATMENT_PHASES = [
  'frame',
  'explore',
  'resolve',
  'handoff',
] as const;

export type TreatmentPhase = (typeof TREATMENT_PHASES)[number];
export type TreatmentStatus = 'proposed' | 'accepted' | 'rejected' | 'unresolved';

export interface Treatment {
  readonly id: string;
  readonly title: string;
  readonly rationale: string;
  readonly path: string | null;
  readonly status: TreatmentStatus;
  readonly evidence: readonly string[];
}

export interface TreatmentBoard {
  readonly phase: TreatmentPhase;
  readonly head: string;
  readonly selectedTreatment: string | null;
  readonly treatments: readonly Treatment[];
}

export type BoardRefusal = Readonly<{
  readonly rule: 'treatment_unknown' | 'treatment_unresolved' | 'phase_blocked';
  readonly path: string;
}>;

export type BoardResult =
  | { readonly kind: 'ok'; readonly board: TreatmentBoard }
  | { readonly kind: 'refused'; readonly refusal: BoardRefusal };

function result(board: TreatmentBoard): BoardResult {
  return { kind: 'ok', board };
}

function findTreatment(board: TreatmentBoard, id: string): Treatment | undefined {
  return board.treatments.find((treatment) => treatment.id === id);
}

export function createTreatmentBoard(
  head: string,
  treatments: readonly Treatment[],
): TreatmentBoard {
  return {
    phase: 'frame',
    head,
    selectedTreatment: null,
    treatments: treatments.map((treatment) => ({
      ...treatment,
      evidence: [...treatment.evidence],
    })),
  };
}

export function selectTreatment(
  board: TreatmentBoard,
  id: string,
): BoardResult {
  if (findTreatment(board, id) === undefined) {
    return {
      kind: 'refused',
      refusal: { rule: 'treatment_unknown', path: `treatment/${id}` },
    };
  }
  return result({ ...board, selectedTreatment: id });
}

export function setTreatmentStatus(
  board: TreatmentBoard,
  id: string,
  status: TreatmentStatus,
): BoardResult {
  const treatment = findTreatment(board, id);
  if (treatment === undefined) {
    return {
      kind: 'refused',
      refusal: { rule: 'treatment_unknown', path: `treatment/${id}` },
    };
  }
  if (status === 'accepted' && (treatment.path === null || treatment.path === '')) {
    return {
      kind: 'refused',
      refusal: { rule: 'treatment_unresolved', path: `treatment/${id}` },
    };
  }
  return result({
    ...board,
    treatments: board.treatments.map((entry) =>
      entry.id === id ? { ...entry, status } : entry,
    ),
  });
}

function nextPhase(phase: TreatmentPhase): TreatmentPhase | null {
  const index = TREATMENT_PHASES.indexOf(phase);
  return TREATMENT_PHASES[index + 1] ?? null;
}

export function advancePhase(board: TreatmentBoard): BoardResult {
  const next = nextPhase(board.phase);
  if (next === null) return result(board);
  if (board.phase === 'explore') {
    const unresolved = board.treatments.find(
      (treatment) => treatment.status === 'unresolved',
    );
    if (unresolved !== undefined) {
      return {
        kind: 'refused',
        refusal: { rule: 'phase_blocked', path: `treatment/${unresolved.id}` },
      };
    }
  }
  return result({ ...board, phase: next });
}
