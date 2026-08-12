import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { nextPage, nextSelection } from './navigation.ts';

test('arrow page navigation wraps across the three workspace modes', () => {
  assert.equal(nextPage('design', -1), 'motion');
  assert.equal(nextPage('motion', 1), 'design');
  assert.equal(nextPage('logic', 1), 'motion');
});

test('arrow selection walks structural rows and clamps at both edges', () => {
  const rows = ['box-1', 'box-2', 'box-3'];
  assert.equal(nextSelection(rows, null, 1), 'box-1');
  assert.equal(nextSelection(rows, 'box-1', 1), 'box-2');
  assert.equal(nextSelection(rows, 'box-3', 1), 'box-3');
  assert.equal(nextSelection(rows, 'box-1', -1), 'box-1');
  assert.equal(nextSelection(rows, 'box-3', -1), 'box-2');
  assert.equal(nextSelection([], null, 1), null);
});
