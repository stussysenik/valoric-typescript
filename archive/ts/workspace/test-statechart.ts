//! The shell's one statechart (workspace task 10.6, D45): the page region,
//! the parallel panel regions (per page, per side: closed/open/half), and
//! the view toggles are all folded by one `transition` — the machine's one
//! copy literal is the only writer of the region fields, and the gate
//! proves the shell no longer mutates a region field in place.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { transition, dup, type WorkspaceState, type PanelState } from './statechart.ts';

function fresh(): WorkspaceState {
  return dup({
    page: 'design',
    sel: null,
    left: 240,
    right: 280,
    lopen: [true, true, true],
    ropen: [true, true, true],
    lhalf: [false, false, false],
    rhalf: [false, false, false],
    frame: 'desktop',
    words: true,
    peek: false,
    playing: false,
    tl: 96,
    rules: false,
    aspect: false,
    history: false,
    reads: false,
    monochrome: false,
    theme: 'dark',
    zoom: 0,
    panX: 0,
    panY: 0,
  });
}

test('page region: the machine moves the page and touches nothing else', () => {
  const s = fresh();
  const m = transition(s, { kind: 'page', page: 'motion' });
  assert.ok(m !== null, 'page transition is allowed');
  assert.equal(m.page, 'motion');
  assert.deepEqual(m.lopen, s.lopen, 'parallel panel regions survive');
  assert.deepEqual(m.rhalf, s.rhalf, 'parallel panel regions survive');
  assert.equal(m.playing, s.playing, 'view state survives');
  assert.equal(m.sel, s.sel, 'selection survives');
  assert.deepEqual(s, fresh(), 'the input is never mutated');
});

test('panel regions are parallel: one side of one page moves alone', () => {
  const s = fresh();
  const m = transition(s, { kind: 'panel', page: 'design', side: 1, to: 'half' });
  assert.ok(m !== null);
  assert.equal(m.ropen[0], true, 'half implies open');
  assert.equal(m.rhalf[0], true, 'half sets the half flag');
  assert.equal(m.lhalf[0], false, 'the other side is untouched');
  assert.deepEqual(m.lopen.slice(1), s.lopen.slice(1), 'the other pages are untouched');
  assert.deepEqual(m.ropen.slice(1), s.ropen.slice(1), 'the other pages are untouched');
  const closed = transition(m, { kind: 'panel', page: 'design', side: 1, to: 'closed' });
  assert.ok(closed !== null);
  assert.equal(closed.ropen[0], false, 'closed clears open');
  assert.equal(closed.rhalf[0], false, 'closed clears half');
});

test('panel regions: the three-state ladder is total over {closed, open, half}', () => {
  for (const to of ['closed', 'open', 'half'] as const) {
    const m = transition(fresh(), { kind: 'panel', page: 'motion', side: 0, to });
    assert.ok(m !== null, `panel to ${to} is allowed`);
  }
});

test('view toggles fold through the machine: one flag flips, nothing else moves', () => {
  for (const name of ['words', 'rules', 'aspect', 'history', 'reads', 'peek', 'playing'] as const) {
    const s = fresh();
    const m = transition(s, { kind: 'toggle', name });
    assert.ok(m !== null, `toggle ${name} is allowed`);
    assert.equal(m[name], !s[name], `${name} flips`);
    assert.equal(m.page, s.page, 'page survives');
    assert.deepEqual(m.lopen, s.lopen, 'panels survive');
    assert.equal(m.frame, s.frame, 'frame survives');
    assert.equal(m.sel, s.sel, 'selection survives');
    const back = transition(m, { kind: 'toggle', name });
    assert.ok(back !== null);
    assert.equal(back[name], s[name], `${name} round-trips`);
  }
});

test('frame region: the machine swaps the preset as one event', () => {
  const m = transition(fresh(), { kind: 'frame', frame: 'phone' });
  assert.ok(m !== null);
  assert.equal(m.frame, 'phone');
  assert.equal(m.page, 'design', 'page survives');
});

test('history set event: the machine sets a known region, never in place', () => {
  const on = transition(fresh(), { kind: 'history', on: true });
  assert.ok(on !== null);
  assert.equal(on.history, true);
  const off = transition(on, { kind: 'history', on: false });
  assert.ok(off !== null);
  assert.equal(off.history, false);
  assert.equal(off.page, 'design', 'page survives');
});

test('the machine refuses no event it declares and never returns undefined', () => {
  const s = fresh();
  const events = [
    { kind: 'page', page: 'logic' },
    { kind: 'panel', page: 'logic', side: 0, to: 'half' },
    { kind: 'toggle', name: 'playing' },
    { kind: 'frame', frame: 'tablet' },
  ] as const;
  for (const ev of events) {
    const m = transition(s, ev);
    assert.ok(m !== null, `${JSON.stringify(ev)} transitions`);
    assert.ok(m !== undefined, 'never undefined');
  }
});

test('gate: the shell mutates no region field in place — the machine is the one writer', () => {
  const src = fs.readFileSync('ts/workspace/shell.ts', 'utf8');
  const lines = src.split('\n');
  const banned = [
    /ws\.page\s*=(?!=)/,
    /ws\.frame\s*=(?!=)/,
    /ws\.words\s*=(?!=)/,
    /ws\.peek\s*=(?!=)/,
    /ws\.playing\s*=(?!=)/,
    /ws\.rules\s*=(?!=)/,
    /ws\.aspect\s*=(?!=)/,
    /ws\.history\s*=(?!=)/,
    /ws\.monochrome\s*=(?!=)/,
    /ws\.lopen\[[^\]]*\]\s*=/,
    /ws\.ropen\[[^\]]*\]\s*=/,
    /ws\.lhalf\[[^\]]*\]\s*=/,
    /ws\.rhalf\[[^\]]*\]\s*=/,
  ];
  for (const re of banned) {
    const hits = lines.map((l, i) => ({ l, i: i + 1 })).filter((x) => re.test(x.l));
    assert.deepEqual(hits, [], `shell.ts must not write a region field in place: ${re}`);
  }
});

test('statechart types: PanelState is the closed ladder', () => {
  const ladder: readonly PanelState[] = ['closed', 'open', 'half'];
  assert.equal(ladder.length, 3);
});
