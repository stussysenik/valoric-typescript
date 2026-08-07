//! apps/rung-12/main.tsx — the rung-12 host bundle (the served game page).
//! The ONLY fold on the page is the core's (initWasm -> foldEvents); the game
//! runtime is a renderer and a journaler. Input journals one typed gesture
//! through the standard writer (LogEngine.append, the v0.1.0 format); the
//! host re-folds and the game redraws from the folded state — replaying the
//! log reproduces the state the game is running. No second model of the
//! document exists in this bundle (rung12_second_model refused by
//! construction).

import { initWasm, foldEvents, LogEngine, type State } from '../../ts/canvas/binding.ts';
import { replayLog } from '../../ts/persist.ts';

declare const LOG: string;

function render(state: State): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  if (canvas === null) return;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith('rung12/box/')) continue;
    const node = state[path]!;
    const x = node['x'] ?? 0;
    const y = node['y'] ?? 0;
    const w = node['w'] ?? 0;
    const h = node['h'] ?? 0;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y, w, h);
  }
  const input = state['rung12/input'];
  const log = document.getElementById('readout');
  if (log !== null) {
    log.textContent = input === undefined ? 'no input yet' : `last key ${input['key'] ?? '?'} at clock ${input['value'] ?? '?'}`;
  }
}

async function main(): Promise<void> {
  await initWasm();
  const engine = new LogEngine();
  replayLog(LOG, engine);
  const refresh = (): void => render(foldEvents(engine.events()));

  window.addEventListener('keydown', (event) => {
    const deltas: Readonly<Record<string, readonly [number, number]>> = {
      w: [0, -8],
      s: [0, 8],
      a: [-8, 0],
      d: [8, 0],
    };
    const delta = deltas[event.key.toLowerCase()];
    if (delta === undefined) return;
    event.preventDefault();
    const current = foldEvents(engine.events());
    const prior = current['rung12/box/1'] ?? {};
    const t = Math.max(0, Math.round(performance.now()));
    engine.append(t, 'human', 'mark_open', 'doc', {});
    engine.append(t, 'human', 'set', 'rung12/box/1', {
      x: (prior['x'] ?? 40) + delta[0],
      y: (prior['y'] ?? 40) + delta[1],
    });
    engine.append(t, 'human', 'set', 'rung12/input', { key: event.key.toLowerCase().charCodeAt(0), value: t });
    engine.append(t, 'human', 'mark_close', 'doc', {});
    refresh();
  });

  (window as unknown as Record<string, unknown>)['__rung12'] = {
    log: (): string => engine.events(),
    state: (): State => foldEvents(engine.events()),
  };
  refresh();
}

void main();
