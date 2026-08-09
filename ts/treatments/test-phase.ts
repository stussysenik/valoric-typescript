import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  advancePhase,
  createTreatmentBoard,
  selectTreatment,
  setTreatmentStatus,
  type Treatment,
  type TreatmentBoard,
} from './phase.ts';

const treatment: Treatment = {
  id: 'hero-layout',
  title: 'Hero layout',
  rationale: 'Keep the primary action visible above the fold.',
  path: 'node/hero',
  status: 'proposed',
  evidence: ['brief:primary-action'],
};

test('creates an immutable board in Frame with one canonical head', () => {
  const inputEvidence = ['brief:primary-action'];
  const source: Treatment[] = [{ ...treatment, evidence: inputEvidence }];
  const board = createTreatmentBoard('head-1', source);
  inputEvidence.push('mutated test input');
  assert.equal(board.phase, 'frame');
  assert.equal(board.head, 'head-1');
  assert.deepEqual(board.treatments[0]?.evidence, ['brief:primary-action']);
});

test('selecting a treatment changes view state without changing head', () => {
  const board = createTreatmentBoard('head-1', [treatment]);
  const selected = selectTreatment(board, treatment.id);
  assert.equal(selected.kind, 'ok');
  if (selected.kind === 'ok') {
    assert.equal(selected.board.selectedTreatment, treatment.id);
    assert.equal(selected.board.head, board.head);
    assert.equal(board.selectedTreatment, null);
  }
});

test('unknown treatment selection is named and byte-neutral', () => {
  const board = createTreatmentBoard('head-1', [treatment]);
  const selected = selectTreatment(board, 'missing');
  assert.deepEqual(selected, {
    kind: 'refused',
    refusal: { rule: 'treatment_unknown', path: 'treatment/missing' },
  });
});

test('Explore refuses to advance while a treatment is unresolved', () => {
  const unresolved: Treatment = { ...treatment, path: null, status: 'unresolved' };
  const board: TreatmentBoard = {
    ...createTreatmentBoard('head-1', [unresolved]),
    phase: 'explore',
  };
  const advanced = advancePhase(board);
  assert.deepEqual(advanced, {
    kind: 'refused',
    refusal: { rule: 'phase_blocked', path: 'treatment/hero-layout' },
  });
  assert.equal(board.phase, 'explore');
});

test('valid treatment status changes are immutable and phase navigation is ordered', () => {
  const board: TreatmentBoard = {
    ...createTreatmentBoard('head-1', [treatment]),
    phase: 'explore',
  };
  const resolved = setTreatmentStatus(board, treatment.id, 'accepted');
  assert.equal(resolved.kind, 'ok');
  if (resolved.kind === 'ok') {
    const advanced = advancePhase(resolved.board);
    assert.equal(advanced.kind, 'ok');
    if (advanced.kind === 'ok') assert.equal(advanced.board.phase, 'resolve');
    assert.equal(board.treatments[0]?.status, 'proposed');
  }
});

test('accepting a treatment without a path refuses', () => {
  const board = createTreatmentBoard('head-1', [{ ...treatment, path: null }]);
  const accepted = setTreatmentStatus(board, treatment.id, 'accepted');
  assert.deepEqual(accepted, {
    kind: 'refused',
    refusal: { rule: 'treatment_unresolved', path: 'treatment/hero-layout' },
  });
});
