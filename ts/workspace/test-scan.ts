//! The mechanical scan test (workspace task 8.1/8.2): each page's regions
//! at the 1440×900 gate size are measured mechanically — edge alignment
//! within 1px, gutters on the unit token, one dominant region by area, and
//! the most important action identifiable. The gate prints `SCAN OK` /
//! `SCAN FAIL` per page (8.2). The boxes here are the shell's own token-
//! derived layout; a served page's real boxes are the user's browser
//! (task 11.1), never self-certified.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { scanPage, scanLine, type RegionBox } from './scan.ts';

const UNIT = 8;

// The shell's own layout at 1440×900, derived from the workbench tokens:
// rail 56, toolbar 40, side panels 240/280, timeline dock 96, gutters 24.
// 1440 wide: left panel + gutter + center + gutter + right panel + rail pads.
const DESIGN: readonly RegionBox[] = [
  { name: 'Toolbar', x: 0, y: 0, w: 1440, h: 40 },
  { name: 'Layers', x: 24, y: 72, w: 240, h: 660 },
  { name: 'Insert', x: 24, y: 72, w: 96, h: 32 },
  { name: 'Canvas', x: 312, y: 72, w: 768, h: 660 },
  { name: 'Inspector', x: 1128, y: 72, w: 280, h: 660 },
  { name: 'Timeline', x: 0, y: 780, w: 1440, h: 96 },
  { name: 'Rail', x: 0, y: 876, w: 1440, h: 24 },
];

const LOGIC: readonly RegionBox[] = [
  { name: 'Toolbar', x: 0, y: 0, w: 1440, h: 40 },
  { name: 'Palette', x: 24, y: 72, w: 240, h: 660 },
  { name: 'Reset', x: 24, y: 72, w: 96, h: 32 },
  { name: 'Graph', x: 312, y: 72, w: 768, h: 660 },
  { name: 'Inspector', x: 1128, y: 72, w: 280, h: 660 },
  { name: 'Timeline', x: 0, y: 780, w: 1440, h: 96 },
  { name: 'Rail', x: 0, y: 876, w: 1440, h: 24 },
];

const MOTION: readonly RegionBox[] = [
  { name: 'Toolbar', x: 0, y: 0, w: 1440, h: 40 },
  { name: 'Layers', x: 24, y: 72, w: 240, h: 660 },
  { name: 'Play', x: 24, y: 72, w: 96, h: 32 },
  { name: 'Canvas', x: 312, y: 72, w: 768, h: 660 },
  { name: 'Inspector', x: 1128, y: 72, w: 280, h: 660 },
  { name: 'Timeline', x: 0, y: 780, w: 1440, h: 96 },
  { name: 'Rail', x: 0, y: 876, w: 1440, h: 24 },
];

test('scan: all three pages pass at the token-derived 1440×900 layout', () => {
  for (const [page, boxes] of [
    ['design', DESIGN],
    ['logic', LOGIC],
    ['motion', MOTION],
  ] as const) {
    const report = scanPage(page, boxes, UNIT, page === 'design' ? 'Canvas' : page === 'logic' ? 'Graph' : 'Canvas');
    for (const v of report.verdicts) {
      assert.ok(v.ok, `${page}: ${v.name} — ${v.detail}`);
    }
  }
});

test('scan: the gate prints SCAN OK per page', () => {
  assert.equal(scanLine(scanPage('design', DESIGN, UNIT, 'Canvas')), 'SCAN OK design');
  assert.equal(scanLine(scanPage('logic', LOGIC, UNIT, 'Graph')), 'SCAN OK logic');
  assert.equal(scanLine(scanPage('motion', MOTION, UNIT, 'Canvas')), 'SCAN OK motion');
});

test('scan: ragged edges fail alignment by name', () => {
  const ragged = DESIGN.map((b) => (b.name === 'Layers' ? { ...b, y: b.y - 31 } : b));
  const report = scanPage('design', ragged, UNIT, 'Canvas');
  const alignment = report.verdicts.find((v) => v.name === 'alignment');
  assert.ok(alignment !== undefined);
  assert.equal(alignment.ok, false);
  assert.match(alignment.detail, /share an edge/);
  assert.match(scanLine(report), /^SCAN FAIL design: alignment/);
});

test('scan: an off-token gap fails spacing by name', () => {
  const offGutter = DESIGN.map((b) => (b.name === 'Canvas' ? { ...b, x: b.x + 4 } : b));
  const report = scanPage('design', offGutter, UNIT, 'Canvas');
  const spacing = report.verdicts.find((v) => v.name === 'spacing');
  assert.ok(spacing !== undefined);
  assert.equal(spacing.ok, false);
  assert.match(scanLine(report), /^SCAN FAIL design: spacing/);
});

test('scan: a usurped dominant region fails dominance by name', () => {
  const usurped = DESIGN.map((b) => (b.name === 'Layers' ? Object.assign({}, b, { w: 900 }) : b));
  const report = scanPage('design', usurped, UNIT, 'Canvas');
  const dominance = report.verdicts.find((v) => v.name === 'dominance');
  assert.ok(dominance !== undefined);
  assert.equal(dominance.ok, false);
  assert.match(dominance.detail, /Layers/);
  assert.match(scanLine(report), /^SCAN FAIL design: dominance/);
});

test('scan: a missing most-important action fails action by name', () => {
  const noPlay = MOTION.filter((b) => b.name !== 'Play');
  const report = scanPage('motion', noPlay, UNIT, 'Canvas');
  const action = report.verdicts.find((v) => v.name === 'action');
  assert.ok(action !== undefined);
  assert.equal(action.ok, false);
  assert.match(scanLine(report), /^SCAN FAIL motion: action/);
});
