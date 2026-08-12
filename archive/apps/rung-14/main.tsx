//! apps/rung-14/main.tsx — the venue-14 host bundle (the served page). The
//! ONLY fold on the page is the core's (initWasm -> foldEvents); the viewport
//! is a renderer and a journaler. A viewport edit journals ONE typed gesture
//! through the standard writer (LogEngine.append, `w:"human"`, the v0.1.0
//! format); the host re-folds and the viewport redraws from the folded state.
//! No second model of the document exists in this bundle (venue14_second_model
//! refused by construction).

import { initWasm, foldEvents, LogEngine, type State } from '../../ts/canvas/binding.ts';
import { replayLog } from '../../ts/persist.ts';

declare const LOG: string;

const POINT_NS = 'rung14/geometry/point';

function render(state: State): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  if (canvas === null) return;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const points: Array<{ readonly id: number; readonly x: number; readonly y: number }> = [];
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith(`${POINT_NS}/`)) continue;
    const node = state[path]!;
    points.push({ id: Number(path.slice(`${POINT_NS}/`.length)), x: node['x'] ?? 0, y: node['y'] ?? 0 });
  }
  for (const point of points.toSorted((a, b) => a.id - b.id)) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a8a8a';
    ctx.fillText(String(point.id), point.x + 6, point.y - 6);
  }
  const readout = document.getElementById('readout');
  if (readout !== null) {
    readout.textContent = `${points.length} points projected from the fold`;
  }
}

async function main(): Promise<void> {
  await initWasm();
  const engine = new LogEngine();
  replayLog(LOG, engine);
  const refresh = (): void => render(foldEvents(engine.events()));

  window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'm') return;
    event.preventDefault();
    const current = foldEvents(engine.events());
    const prior = current['rung14/geometry/point/1'] ?? { x: 0, y: 0 };
    const t = Math.max(0, Math.round(performance.now()));
    engine.append(t, 'human', 'mark_open', 'doc', {});
    engine.append(t, 'human', 'set', 'rung14/geometry/point/1', {
      x: (prior['x'] ?? 0) + 10,
      y: prior['y'] ?? 0,
    });
    engine.append(t, 'human', 'mark_close', 'doc', {});
    refresh();
  });

  (window as unknown as Record<string, unknown>)['__rung14'] = {
    log: (): string => engine.events(),
    state: (): State => foldEvents(engine.events()),
  };
  refresh();
}

void main();
