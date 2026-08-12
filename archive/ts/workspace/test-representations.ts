import { test, before } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm } from '../canvas/binding.ts';
import { LogEngine } from '../index.ts';
import {
  advancePhase,
  createTreatmentBoard,
  selectTreatment,
  setTreatmentStatus,
  type Treatment,
  type TreatmentBoard,
} from '../treatments/phase.ts';
import {
  handoffView,
  phaseRailView,
  treatmentBoardView,
  type PhaseRailView,
  type TreatmentBoardView,
} from './representations.ts';

before(initWasm);

const treatment: Treatment = {
  id: 'hero-layout',
  title: 'Hero layout',
  rationale: 'Keep the primary action visible above the fold.',
  path: 'node/hero',
  status: 'proposed',
  evidence: ['brief:primary-action'],
};

function sampleLog(): string {
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'node/hero', { x: 10 });
  return log.events();
}

function decidedBoard(): TreatmentBoard {
  let board = createTreatmentBoard('head-1', [treatment]);
  const selected = selectTreatment(board, treatment.id);
  assert.equal(selected.kind, 'ok');
  if (selected.kind !== 'ok') throw new Error('unreachable');
  board = selected.board;
  const accepted = setTreatmentStatus(board, treatment.id, 'accepted');
  assert.equal(accepted.kind, 'ok');
  if (accepted.kind !== 'ok') throw new Error('unreachable');
  const advanced = advancePhase(accepted.board);
  assert.equal(advanced.kind, 'ok');
  if (advanced.kind !== 'ok') throw new Error('unreachable');
  return advanced.board;
}

test('phase rail marks current and completed phases from the board', () => {
  const board = decidedBoard();
  const view: PhaseRailView = phaseRailView(board);
  assert.deepEqual(
    view.phases.map((p) => p.name),
    ['frame', 'explore', 'resolve', 'handoff'],
  );
  const current = view.phases.find((p) => p.isCurrent);
  assert.ok(current, 'exactly one current phase');
  assert.equal(current?.name, board.phase);
  for (const phase of view.phases) {
    if (phase.index < (current?.index ?? -1)) {
      assert.equal(phase.isCompleted, true, `${phase.name} should be completed`);
    } else if (phase.index > (current?.index ?? -1)) {
      assert.equal(phase.isCompleted, false, `${phase.name} must not be completed ahead of the board`);
    }
  }
});

test('treatment board view derives rows, selection, and acceptability', () => {
  const board = decidedBoard();
  const view: TreatmentBoardView = treatmentBoardView(board);
  assert.equal(view.phase, board.phase);
  assert.equal(view.head, 'head-1');
  assert.equal(view.selectedTreatment, treatment.id);
  assert.equal(view.rows.length, 1);
  const row = view.rows[0];
  assert.ok(row, 'one row expected');
  assert.equal(row.id, treatment.id);
  assert.equal(row.isSelected, true);
  assert.equal(row.acceptOk, true);
  assert.equal(row.status, 'accepted');
  assert.equal(view.unresolvedCount, 0);
  assert.equal(view.allDecided, true);
});

test('a pathless treatment is unacceptable and counts as unresolved', () => {
  const pathless: Treatment = { ...treatment, path: null, status: 'unresolved' };
  const board = createTreatmentBoard('head-1', [pathless]);
  const view = treatmentBoardView(board);
  const first = view.rows[0];
  assert.ok(first, 'one row expected');
  assert.equal(first.acceptOk, false);
  assert.equal(view.unresolvedCount, 1);
  assert.equal(view.allDecided, false);
});

test('handoff view delegates to the pure packet builder', () => {
  const board = decidedBoard();
  const view = handoffView(sampleLog(), board);
  assert.equal(typeof view.packet.fingerprint, 'string');
  assert.equal(view.packet.head, view.packet.fingerprint);
  assert.equal(view.packet.phase, board.phase);
  assert.deepEqual(view.packet.decisions, [
    { id: treatment.id, status: 'accepted', path: treatment.path },
  ]);
});
