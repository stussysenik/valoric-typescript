//! The face (canvas tasks §6). Assembles the shell: core handles, the canvas,
//! the pointing verb, undo/redo, and the timing strip.
//!
//! The shell holds no document state. Everything rendered is derived, per frame, from
//! the two core handles (`log` for the raw stream, `hist` for the committed document).
//! `selection` is ephemeral view state, named as such, never read back into an op.

import {
  HistoryEngine,
  LogEngine,
  RefusalError,
  coalesceEvents,
  initWasm,
} from './binding.ts';
import { drawScene } from './painter.ts';
import { Gesture } from './gesture.ts';
import { hitBox, nextBoxPath, renderScene } from './render.ts';
import { timingStrip } from './timing.ts';
import { propose } from '../golem/index.ts';

let selection: string | null = null;
let gesture: Gesture | null = null;
let activeRefusal: { rule: string, path: string } | null = null;

// The engines are constructed after initWasm() below — their constructors call
// into the wasm module, which does not exist until the binary has been fetched.
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const ctx = canvas.getContext('2d')!;

const undoBtn = document.querySelector<HTMLButtonElement>('#undo')!;
const redoBtn = document.querySelector<HTMLButtonElement>('#redo')!;
const saveBtn = document.querySelector<HTMLButtonElement>('#save-btn')!;
const openBtn = document.querySelector<HTMLButtonElement>('#open-btn')!;
const emptyHint = document.querySelector<HTMLElement>('#empty-hint')!;

const eventCount = document.querySelector<HTMLElement>('#event-count')!;
const opCount = document.querySelector<HTMLElement>('#op-count')!;

const stripName = document.querySelector<HTMLElement>('#strip-name')!;
const stripDuration = document.querySelector<HTMLElement>('#strip-duration')!;
const stripEvents = document.querySelector<HTMLElement>('#strip-events')!;
const stripGap = document.querySelector<HTMLElement>('#strip-gap')!;
const stripHistory = document.querySelector<HTMLElement>('#strip-history')!;

function render(): void {
  const state = hist.state();
  const scene = renderScene(state);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

  drawScene(ctx, scene, selection === null ? null : { path: selection }, width, height);

  undoBtn.disabled = !hist.canUndo();
  redoBtn.disabled = !hist.canRedo();
  emptyHint.hidden = Object.keys(state).length > 0;
  renderStrip();
}

function renderStrip(): void {
  const stripEl = document.querySelector<HTMLElement>('#strip')!;
  const strip = timingStrip(log.events());
  const last = strip.rows.at(-1);

  if (activeRefusal !== null) {
    stripEl.classList.add('refusal');
    stripName.textContent = `Refusal: ${activeRefusal.rule} at ${activeRefusal.path}`;
    stripDuration.textContent = '—';
    stripEvents.textContent = '—';
    stripGap.textContent = '—';
    stripHistory.textContent = `${strip.rows.length} op${strip.rows.length === 1 ? '' : 's'} committed`;
    eventCount.textContent = `${strip.eventCount} events`;
    opCount.textContent = `${strip.opsCount} ops`;
    return;
  }

  stripEl.classList.remove('refusal');
  eventCount.textContent = `${strip.eventCount} events`;
  opCount.textContent = `${strip.opsCount} ops`;

  if (last === undefined) {
    stripName.textContent = '—';
    stripDuration.textContent = '—';
    stripEvents.textContent = '—';
    stripGap.textContent = '—';
  } else {
    stripName.textContent = last.name;
    stripDuration.textContent = `${last.duration} ms`;
    stripEvents.textContent = `${last.events} ev`;
    stripGap.textContent = Number.isFinite(strip.lastGap)
      ? `${strip.lastGap} ms gap`
      : '—';
  }
  stripHistory.textContent = `${strip.rows.length} op${strip.rows.length === 1 ? '' : 's'} committed`;
}

function commit(): void {
  const ops = coalesceEvents(log.events());
  const last = ops.at(-1);
  if (last !== undefined) {
    hist.commit(last.name, last);
  }
}

function appendSink(kind: 'mark_open' | 'set' | 'mark_close', path: string, fields: Readonly<Record<string, number>>): void {
  log.append(Date.now(), 'human', kind, path, fields);
}

function pointOf(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  activeRefusal = null;
  const { x, y } = pointOf(event);
  const scene = renderScene(hist.state());
  const hit = hitBox(scene, x, y);

  let path: string;
  let fieldsFor: (x: number, y: number) => Readonly<Record<string, number>>;

  if (hit === null) {
    path = nextBoxPath(hist.state());
    const anchor = { x, y };
    fieldsFor = (px, py) => ({
      x: anchor.x,
      y: anchor.y,
      w: Math.max(1, px - anchor.x),
      h: Math.max(1, py - anchor.y),
    });
  } else {
    path = hit.path;
    fieldsFor = (px, py) => ({ x: px, y: py });
  }

  selection = path;
  canvas.setPointerCapture(event.pointerId);

  gesture = new Gesture(
    appendSink,
    fieldsFor,
    () => {
      commit();
      gesture = null;
      render();
    },
  );
  gesture.down(path, x, y);
  render();
}

function pointerMove(event: PointerEvent): void {
  if (gesture === null) return;
  const { x, y } = pointOf(event);
  gesture.move(x, y);
  render();
}

function pointerUp(): void {
  if (gesture === null) return;
  gesture.up();
}

function onKeyDown(event: KeyboardEvent): void {
  const mod = event.metaKey || event.ctrlKey;
  if (!mod || event.key.toLowerCase() !== 'z') return;
  event.preventDefault();
  activeRefusal = null;
  if (event.shiftKey) {
    if (hist.canRedo()) {
      hist.redo();
      render();
    }
  } else if (hist.canUndo()) {
    hist.undo();
    render();
  }
}

canvas.addEventListener('pointerdown', pointerDown);
canvas.addEventListener('pointermove', pointerMove);
canvas.addEventListener('pointerup', pointerUp);
canvas.addEventListener('pointercancel', pointerUp);
window.addEventListener('keydown', onKeyDown);
undoBtn.addEventListener('click', () => {
  if (hist.canUndo()) {
    hist.undo();
    render();
  }
});
redoBtn.addEventListener('click', () => {
  if (hist.canRedo()) {
    hist.redo();
    render();
  }
});

saveBtn.addEventListener('click', async () => {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { save } = await import('@tauri-apps/plugin-dialog');
    const path = await save({ filters: [{ name: 'Valoric Log', extensions: ['ndjson'] }] });
    if (path) {
      await invoke('save_log', { path, content: log.events() });
    }
  } else {
    const blob = new Blob([log.events()], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'valoric.ndjson';
    a.click();
    URL.revokeObjectURL(url);
  }
});

openBtn.addEventListener('click', async () => {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { open } = await import('@tauri-apps/plugin-dialog');
    const path = await open({ filters: [{ name: 'Valoric Log', extensions: ['ndjson'] }] });
    if (path) {
      const content = await invoke<string>('load_log', { path: Array.isArray(path) ? path[0] : path });
      loadFromContent(content);
    }
  } else {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ndjson';
    input.addEventListener('change', async () => {
      if (input.files && input.files[0]) {
        const text = await input.files[0].text();
        loadFromContent(text);
      }
    });
    input.click();
  }
});

function loadFromContent(content: string) {
  log.free();
  hist.free();
  activeRefusal = null;

  log = new LogEngine();
  hist = new HistoryEngine();

  const lines = content.trim().split('\n');
  for (const line of lines) {
    if (!line) continue;
    try {
      const ev = JSON.parse(line);
      log.append(ev.t, ev.w, ev.kind, ev.payload.path, ev.payload.fields);
    } catch {}
  }

  const ops = coalesceEvents(log.events());
  for (const op of ops) {
    hist.commit(op.name, op);
  }

  render();
}

await initWasm();
let log = new LogEngine();
let hist = new HistoryEngine();

const golemInput = document.querySelector<HTMLInputElement>('#golem-input')!;
if (golemInput) {
  golemInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const prompt = golemInput.value.trim();
      if (!prompt) return;

      activeRefusal = null;
      golemInput.disabled = true;
      golemInput.style.opacity = '0.5';

      try {
        const op = await propose(prompt, hist.state());
        hist.commit(op.name, op);

        // Validation passed! Append mark_open, set events, mark_close under Golem writer
        const t = Date.now();
        log.append(t, 'golem', 'mark_open', op.name, {});
        for (const [path, fields] of Object.entries(op.fwd)) {
          const cleanFields: Record<string, number> = {};
          for (const [k, v] of Object.entries(fields)) {
            if (v !== null) {
              cleanFields[k] = v;
            }
          }
          log.append(t, 'golem', 'set', path, cleanFields);
        }
        log.append(t, 'golem', 'mark_close', op.name, {});
        
        golemInput.value = '';
      } catch (err: any) {
        if (err instanceof RefusalError) {
          log.append(Date.now(), 'golem', 'set', `refusal:${err.refusal.rule}:${err.refusal.path}`, {});
          activeRefusal = { rule: err.refusal.rule, path: err.refusal.path };
        } else {
          console.error("Golem error:", err);
        }
      } finally {
        golemInput.disabled = false;
        golemInput.style.opacity = '1';
        render();
      }
    }
  });
}

render();
