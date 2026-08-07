//! The Motion page's playback law (workspace task 5.4): the toggle is a
//! value on the dup() copy path — one writer flips it, never an in-place
//! write; the clock is one named cell (expr/clock) that advances by whole
//! milliseconds only (the log rejects floats); a journaled write on a
//! clock-less document carries `kind: 3` so the first commit is grammar-
//! valid; the frame loop ticks only while the Motion page is live and
//! playing — time costs nothing on the other two pages; and the Play
//! command stands in the Motion page's registry alone, so the toolbar
//! control is a rendering of the registry.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { togglePlay, advanceClock, clockFields, shouldTick, type ClockState } from './play.ts';
import { resolveCommand, registryForPage } from './commands.ts';

test('toggle is a value on the copy path: one writer flips it, no in-place write', () => {
  assert.equal(togglePlay(false), true, 'stopped toggles to playing');
  assert.equal(togglePlay(true), false, 'playing toggles to stopped');
  assert.equal(togglePlay(togglePlay(true)), true, 'two flips round-trip');
});

test('the clock advances one named cell by whole milliseconds, never below zero', () => {
  assert.equal(advanceClock(0, 1000), 1000, 'advances by the delta');
  assert.equal(advanceClock(1000, 250.7), 1251, 'fractional deltas round to an integer');
  assert.equal(advanceClock(500, -2000), 0, 'never goes below zero');
  assert.equal(advanceClock(500, 0), 500, 'a zero delta leaves the value alone');
});

test('journaled writes are grammar-valid on a clock-less document', () => {
  const clockless: ClockState = {};
  assert.deepEqual(clockFields(clockless, 250), { value: 250, kind: 3 }, 'kind: 3 rides the first write');
  assert.deepEqual(clockless, {}, 'the input state is not mutated');

  const clocked: ClockState = { 'expr/clock': { kind: 3, value: 100 } };
  assert.deepEqual(clockFields(clocked, 300), { value: 300 }, 'an existing clock journals value alone');
  assert.deepEqual(clocked, { 'expr/clock': { kind: 3, value: 100 } }, 'the input state is not mutated');
});

test('the frame loop ticks only while the Motion page is live and playing', () => {
  assert.equal(shouldTick('motion', true), true, 'Motion + playing ticks');
  assert.equal(shouldTick('motion', false), false, 'Motion + stopped does not tick');
  assert.equal(shouldTick('design', true), false, 'Design + playing does not tick');
  assert.equal(shouldTick('logic', true), false, 'Logic + playing does not tick');
});

test('Play stands in the Motion registry alone: the control renders the registry', () => {
  assert.ok(registryForPage('motion').some((c) => c.id === 'play'), 'Play is in the Motion registry');
  assert.ok(!registryForPage('design').some((c) => c.id === 'play'), 'Play is not in the Design registry');
  assert.ok(!registryForPage('logic').some((c) => c.id === 'play'), 'Play is not in the Logic registry');
  assert.deepEqual(resolveCommand('motion', 'play'), { id: 'play', label: 'Play' }, 'Play resolves on Motion');
  assert.equal(resolveCommand('design', 'play'), null, 'Play refuses to resolve on Design');
  assert.equal(resolveCommand('logic', 'play'), null, 'Play refuses to resolve on Logic');
});
