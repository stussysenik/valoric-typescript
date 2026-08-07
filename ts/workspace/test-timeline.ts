//! The workspace timeline panel's laws (workspace task 5.3): the dock's
//! bounds come from one token surface (min > 0, max > min, both on the
//! lattice), the ruler's ticks are one derivation (real time values on a
//! fixed step, a major every 500), the panel clamps to its tokens and snaps
//! to the lattice, and the rows are the document's own motion tracks — one
//! row per motion-carrying node, zero rows for a motionless document.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { getAnimTracks } from '../canvas/render.ts';
import { timelineTokens, rulerEnd, rulerTicks, clampTimelineHeight } from './timeline.ts';

test('timeline tokens: min > 0, max > min, both on the lattice', () => {
  const { min, max, unit } = timelineTokens;
  assert.ok(min > 0, 'min must be positive');
  assert.ok(max > min, 'max must exceed min');
  assert.equal(min % unit, 0, 'min must sit on the lattice');
  assert.equal(max % unit, 0, 'max must sit on the lattice');
});

test('ruler end: the clock floor or the longest track, never shorter', () => {
  assert.equal(rulerEnd([]), 5000);
  assert.equal(rulerEnd([2000]), 5000);
  assert.equal(rulerEnd([12000]), 12000);
});

test('ruler ticks: real time values from 0 to the end, a major every 500', () => {
  const ticks = rulerTicks(5000);
  assert.equal(ticks[0]?.at, 0);
  assert.equal(ticks.at(-1)?.at, 5000);
  assert.equal(ticks.length, 51);
  for (const tick of ticks) {
    assert.equal(tick.at % 100, 0, `tick ${tick.at} is not on the 100ms step`);
    assert.equal(tick.major, tick.at % 500 === 0, `tick ${tick.at} major flag is wrong`);
  }
});

test('timeline height: clamps to the tokens and snaps to the lattice', () => {
  const { min, max, unit } = timelineTokens;
  assert.equal(clampTimelineHeight(0, min, max, unit), min, 'below the floor clamps to min');
  assert.equal(clampTimelineHeight(9000, min, max, unit), max, 'above the ceiling clamps to max');
  assert.equal(clampTimelineHeight(101, min, max, unit), 104, '101 snaps up to the next lattice point');
  assert.equal(clampTimelineHeight(200, min, max, unit), 200, 'an on-lattice value is unchanged');
  assert.equal(clampTimelineHeight(min, min, max, unit), min, 'min is stable');
  assert.equal(clampTimelineHeight(max, min, max, unit), max, 'max is stable');
});

test('track rows: one per motion-carrying node, zero for a motionless document', () => {
  const moving = {
    'box/card': { x: 0, y: 0, w: 100, h: 100 },
    'expr/clock': { kind: 3, value: 500 },
    'motion:box/card.x': { active: 1, at: 0, duration: 2000, curve: 0 },
  };
  const tracks = getAnimTracks(moving);
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0]?.path, 'box/card');
  assert.equal(tracks[0]?.field, 'x');
  assert.equal(tracks[0]?.duration, 2000);

  const still = { 'box/card': { x: 0, y: 0, w: 100, h: 100 } };
  assert.equal(getAnimTracks(still).length, 0);
});
