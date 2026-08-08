//! The MVP hot-reload measurement leg (VISION §11, FIGMA-VS-VALORIC.md's first
//! falsifier): one document, three widths, live event counts, numbers not
//! adjectives. The gate line verify.sh must see carries the measured ms and
//! the event count — a grammar or latency regression changes the line's shape.

import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { initWasm, LogEngine, HistoryEngine, foldEvents, coalesceEvents } from './canvas/binding.ts';
import { renderScene } from './canvas/render.ts';
import { renderResponsiveScene } from './layout/responsive.ts';
import { settleLastOperation } from './settle.ts';
import type { State } from './index.ts';

export const HOT_RELOAD_WIDTHS: readonly [number, number, number] = [320, 768, 1440];

export const HOT_RELOAD_BUDGETS = {
  /** Fold + render + three solves, one settled-edit re-emit included — the
   *  12ms law's MVP shape: the settled edit must land in the same breath. */
  totalMs: 1000,
  /** Any single stage (fold, render, per-width solve) may not take half the
   *  budget; a quadratic fold over the event log would trip this long before
   *  the total. */
  stageMs: 500,
} as const;

export interface HotReloadStage {
  readonly width: number;
  readonly solveMs: number;
}

export interface HotReloadMeasurement {
  readonly events: number;
  readonly ops: number;
  readonly foldMs: number;
  readonly renderMs: number;
  readonly stages: readonly HotReloadStage[];
  readonly reemitMs: number;
}

export type NowFn = () => number;

/** Builds the measurement document: N pointed boxes (x/y/w/h), a wire, a
 *  motion track, and layout constraints on the first box — the three verbs
 *  on one log, the same shape the workspace face folds. */
export function buildDocument(log: LogEngine, hist: HistoryEngine, boxes = 40): void {
  let t = 0;
  for (let i = 0; i < boxes; i += 1) {
    const path = `box/${i}`;
    log.append(t, 'human', 'mark_open', path, {});
    t += 1;
    log.append(t, 'human', 'set', path, { x: i * 40, y: 24, w: 120, h: 80 });
    t += 1;
    log.append(t, 'human', 'mark_close', path, {});
    t += 1;
  }
  log.append(t, 'human', 'mark_open', 'wire:box/0.x->box/1.x', {});
  t += 1;
  log.append(t, 'human', 'set', 'wire:box/0.x->box/1.x', { active: 1 });
  t += 1;
  log.append(t, 'human', 'mark_close', 'wire:box/0.x->box/1.x', {});
  t += 1;
  log.append(t, 'human', 'mark_open', 'motion:box/0.x', {});
  t += 1;
  log.append(t, 'human', 'set', 'motion:box/0.x', { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 });
  t += 1;
  log.append(t, 'human', 'mark_close', 'motion:box/0.x', {});
  t += 1;
  log.append(t, 'human', 'mark_open', 'layout:box/0', {});
  t += 1;
  log.append(t, 'human', 'set', 'layout:box/0', { min_w: 280, max_w: 720, inset_l: 16, inset_r: 16 });
  t += 1;
  log.append(t, 'human', 'mark_close', 'layout:box/0', {});
  settleLastOperation(log, hist);
}

/** One hot-reload cycle: fold the log, render the scene, solve each width,
 *  then append one settled edit and re-emit — measured, not asserted. One
 *  warm-up pass runs first so the numbers report steady state, not cold JIT
 *  and wasm-init cost (the browser face is warm in normal use). */
export async function measureHotReload(now: NowFn = () => performance.now()): Promise<HotReloadMeasurement> {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  buildDocument(log, hist);
  const events = log.len();

  const warm: State = foldEvents(log.events());
  renderScene(warm);
  for (const width of HOT_RELOAD_WIDTHS) {
    renderResponsiveScene(warm, width);
  }

  const t0 = now();
  const state: State = foldEvents(log.events());
  const foldMs = now() - t0;

  const t1 = now();
  const scene = renderScene(state);
  const renderMs = now() - t1;

  const stages: HotReloadStage[] = [];
  for (const width of HOT_RELOAD_WIDTHS) {
    const tSolve = now();
    const result = renderResponsiveScene(state, width);
    if (result.kind !== 'ok') {
      stages.push({ width, solveMs: now() - tSolve });
      throw new Error(`hot reload refused at ${width}px: ${result.refusal.rule} ${result.refusal.path}`);
    }
    stages.push({ width, solveMs: now() - tSolve });
  }

  const tReemit = now();
  log.append(events, 'human', 'mark_open', 'box/new', {});
  log.append(events + 1, 'human', 'set', 'box/new', { x: 600, y: 400, w: 96, h: 48 });
  log.append(events + 2, 'human', 'mark_close', 'box/new', {});
  const stateAfter: State = foldEvents(log.events());
  const reemitMs = now() - tReemit;
  const ops = coalesceEvents(log.events()).length;

  log.free();
  hist.free();

  // The hot claim, in numbers: a settled edit lands in the folded state — the
  // re-emitted frame is a different projection, and the layout still solves.
  const settled = JSON.stringify(state) !== JSON.stringify(stateAfter);
  const reemitScene = renderResponsiveScene(stateAfter, HOT_RELOAD_WIDTHS[0]);
  const reemitSolves = reemitScene.kind === 'ok' && scene.boxes.length > 0;
  if (!settled || !reemitSolves) {
    throw new Error('hot reload re-emit did not land a settled edit in the folded state');
  }
  return { events, ops, foldMs, renderMs, stages, reemitMs };
}

/** The gate line: verify.sh must see exactly this shape. */
export function formatHotReload(m: HotReloadMeasurement): string {
  const stages = m.stages.map((s) => `${s.width}px ${s.solveMs.toFixed(1)}ms`).join(' / ');
  return (
    `MVP Hot Reload: ${m.events} events / ${m.ops} ops, fold ${m.foldMs.toFixed(1)}ms, ` +
    `render ${m.renderMs.toFixed(1)}ms, solve ${stages}, re-emit ${m.reemitMs.toFixed(1)}ms`
  );
}

/** Returns the budget verdict: every stage under its budget, total under the
 *  total. The gate prints the number it measured and asserts the envelope. */
export function withinBudget(m: HotReloadMeasurement): boolean {
  const total = m.foldMs + m.renderMs + m.reemitMs + m.stages.reduce((sum, s) => sum + s.solveMs, 0);
  const anyStageSlow = m.foldMs > HOT_RELOAD_BUDGETS.stageMs || m.renderMs > HOT_RELOAD_BUDGETS.stageMs
    || m.reemitMs > HOT_RELOAD_BUDGETS.stageMs || m.stages.some((s) => s.solveMs > HOT_RELOAD_BUDGETS.stageMs);
  return !anyStageSlow && total <= HOT_RELOAD_BUDGETS.totalMs;
}

async function main(): Promise<void> {
  const m = await measureHotReload();
  console.log(formatHotReload(m));
  if (!withinBudget(m)) {
    throw new Error('hot reload exceeded the MVP budget envelope');
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('Measurement failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
