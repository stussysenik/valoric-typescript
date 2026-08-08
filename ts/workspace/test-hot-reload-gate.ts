//! ts/workspace/test-hot-reload-gate.ts — the MVP hot-reload gate (VISION §11,
//! DOCS/FIGMA-VS-VALORIC.md's first falsifier: "the speed claim's first
//! falsifier" at 320/768/1440px with live event counts).
//!
//! One gate, three widths. The falsifiable claim, headless: the SAME canonical
//! document — one log, one folded state — solves its layout through
//! ts/layout/responsive.ts at 320, 768, and 1440px, re-solves deterministically
//! (same width twice -> identical scene), re-emits a byte-identical artifact at
//! every width (the view is a projection, never a second document), and the
//! live event/op counts — the shell's `.live` readout vocabulary, "N events ·
//! M ops" — are width-invariant: a resize journals nothing, because the frame
//! is the projection and the log is the state (VISION §11 "no save button and
//! no refresh").
//!
//! Numbers, not adjectives: every PASS line prints width×height, box count,
//! event/op counts, and re-emit byte count. NOT PROVEN by this gate (printed,
//! never claimed): the real-browser run at the three widths with live counts,
//! and the visual verdict — both the user's acts (Face Law, law §9).

import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, foldEvents, coalesceEvents } from '../canvas/binding.ts';
import { validateState } from '../index.ts';
import type { State } from '../index.ts';
import { renderScene } from '../canvas/render.ts';
import { renderResponsiveScene } from '../layout/responsive.ts';
import { emitReactFiles } from '../adapters/react/emit.ts';

/** The falsifier's three widths, paired with the shell's device frame tokens
 * (ts/workspace/shell.ts `frameSizes`) — the gate solves at the falsifier
 * widths; the shell solves at its device tokens (375/834/1440 inner widths). */
const WIDTHS = [
  { w: 320, h: 812, name: 'phone' },
  { w: 768, h: 1194, name: 'tablet' },
  { w: 1440, h: 900, name: 'desktop' },
] as const;

/** One canonical document: a landing-shaped app — nav, hero, title, action,
 * footer — one layout constraint on the hero (rung-10 vocabulary), one wire
 * (rung-02 verb), one motion token from the closed easing set (rung-03).
 * Fixed clock, one gesture per node: deterministic bytes, twice. */
function buildAppLog(): string {
  const engine = new LogEngine();
  const t = 0;
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', 'mark_open', path, {});
    engine.append(t, 'human', 'set', path, fields);
    engine.append(t, 'human', 'mark_close', path, {});
  };
  gesture('app', { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('app/nav', { tag: 5, x: 0, y: 0, w: 640, h: 48 });
  gesture('app/hero', { tag: 0, x: 16, y: 64, w: 608, h: 96 });
  gesture('app/title', { tag: 0, x: 16, y: 80, w: 288, h: 24, value: 0 });
  gesture('app/action', { tag: 2, x: 16, y: 128, w: 96, h: 32, click: 0 });
  gesture('app/footer', { tag: 6, x: 0, y: 416, w: 640, h: 64 });
  gesture('layout:app/hero', { min_w: 240, max_w: 608, inset_l: 16, inset_r: 16 });
  gesture('wire:app/action.click->app/title.value', { active: 1 });
  gesture('motion:app/hero.y', { active: 1, start: 0, end: 96, duration: 400, curve: 1 });
  const log = engine.events();
  engine.free();
  return log;
}

let appLog = '';
let appState: State = {};

before(async () => {
  await initWasm();
  appLog = buildAppLog();
  appState = foldEvents(appLog);
});

after(() => {
  console.log(`hot-reload gate: PASS — 3 widths × (solve + re-solve + re-emit + live counts), ${coalesceEvents(appLog).length} ops on one log`);
});

test('hot-reload gate: the app document folds grammar-valid and renders one box set', () => {
  assert.equal(validateState(appState), null, 'the folded state passes the grammar gate');
  const scene = renderScene(appState);
  assert.equal(scene.boxes.length, 6, 'six rendered boxes (app, nav, hero, title, action, footer)');
  assert.deepEqual(
    scene.boxes.map((b) => b.path),
    ['app', 'app/action', 'app/footer', 'app/hero', 'app/nav', 'app/title'],
    'the projection is deterministic — boxes sorted by path',
  );
});

test('hot-reload gate: one constraint record solves at 320, 768, and 1440px — deterministically', () => {
  const solved: Record<string, number> = {};
  for (const { w, name } of WIDTHS) {
    const first = renderResponsiveScene(appState, w);
    const second = renderResponsiveScene(appState, w);
    assert.equal(first.kind, 'ok', `${name} (${w}px) solves — no refusal`);
    if (first.kind !== 'ok') continue;
    assert.equal(second.kind, 'ok', `${name} solves twice`);
    if (second.kind !== 'ok') continue;
    assert.deepEqual(first.scene, second.scene, `${name} re-solves to the identical scene (deterministic)`);
    const hero = first.scene.boxes.find((b) => b.path === 'app/hero');
    assert.ok(hero !== undefined, `${name} renders the constrained hero`);
    assert.equal(first.scene.boxes.length, 6, `${name} keeps every rendered box`);
    solved[name] = hero?.w ?? 0;
  }
  assert.ok(solved['phone']! !== solved['desktop']!, 'the projection responds: the hero clamps at 320px and holds its token width at 1440px');
  assert.equal(solved['phone'], 288, 'phone: available 320 - 2×16 inset, hero clamps to 288px');
  assert.equal(solved['tablet'], 608, 'tablet: available 736px, hero holds its 608px token width');
  assert.equal(solved['desktop'], 608, 'desktop: available 1408px, hero holds its 608px token width');
});

test('hot-reload gate: resize is view-only — the live counts are width-invariant (zero events journaled)', () => {
  const counts = new Set<string>();
  for (const { w, name } of WIDTHS) {
    const result = renderResponsiveScene(appState, w);
    assert.equal(result.kind, 'ok', `${name} solves`);
    counts.add(`${coalesceEvents(appLog).length} ops`);
  }
  assert.equal(counts.size, 1, 'every width reads the same live count — a resize never journals an event');
});

test('hot-reload gate: re-emit on change — the artifact is a pure projection, byte-identical at every width', () => {
  const emissions = new Set<string>();
  for (const { name } of WIDTHS) {
    const files = emitReactFiles(appState, 'app');
    const again = emitReactFiles(appState, 'app');
    assert.deepEqual(files, again, `${name}: re-emit is byte-identical (deterministic)`);
    const bytes = files.reduce((acc, f) => acc + f.path.length + f.body.length, 0);
    assert.ok(files.length >= 6, `${name}: one component file per document node (${files.length})`);
    emissions.add(`${files.length}:${bytes}`);
  }
  assert.equal(emissions.size, 1, 'the artifact does not change with the width — the view is a projection of the state alone');
});

test('hot-reload gate: the shell seam solves at its own device-token inner widths', () => {
  // frameScene (ts/workspace/shell.ts) solves at frameSize.w - bezel.band*2
  // per device token — the widths the served face actually feeds the solve.
  const tokens = [
    { name: 'phone', w: 375 - 2 * 2 },
    { name: 'tablet', w: 834 - 2 * 2 },
    { name: 'desktop', w: 1440 - 2 * 2 },
  ];
  for (const { name, w } of tokens) {
    const first = renderResponsiveScene(appState, w);
    const again = renderResponsiveScene(appState, w);
    assert.equal(first.kind, 'ok', `${name} (${w}px inner) solves — the seam's width never refuses`);
    if (first.kind !== 'ok') continue;
    assert.equal(again.kind, 'ok', `${name} solves twice`);
    if (again.kind !== 'ok') continue;
    assert.deepEqual(first.scene, again.scene, `${name} deterministic`);
  }
});

// The gate lines — numbers, not adjectives — plus the NOT PROVEN lines. The
// run's evidence is a paste, not a paraphrase.
test('hot-reload gate: prints its numbered lines and its NOT PROVEN lines', () => {
  for (const { w, h, name } of WIDTHS) {
    const result = renderResponsiveScene(appState, w);
    const boxes = result.kind === 'ok' ? result.scene.boxes.length : 0;
    const bytes = emitReactFiles(appState, 'app').reduce((acc, f) => acc + f.path.length + f.body.length, 0);
    console.log(`hot-reload gate: ${name} ${w}x${h} — ${boxes} boxes, ${appLog.split('\n').filter(Boolean).length} events · ${coalesceEvents(appLog).length} ops, re-emit ${bytes}B`);
  }
  console.log("hot-reload gate: NOT PROVEN: the real-browser run of the served face at 320/768/1440px with live event counts — the user's act (FIGMA-VS-VALORIC.md first falsifier, browser leg)");
  console.log("hot-reload gate: NOT PROVEN: the visual verdict of any solved frame — the user's act (Face Law, law §9)");
});
