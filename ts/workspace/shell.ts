//! Workspace shell — Resolve-style page model (D24)
//!
//! Three purpose-built pages (Design / Logic / Motion) switched by a bottom rail.
//! Each page has its own toolbar, panel set, and dominant region (canvas with device frame).
//! Side panels collapse via labeled toolbar toggles and have half-height states.

import { initWasm, type State, LogEngine, HistoryEngine, coalesceEvents } from '../canvas/binding.ts';
import { renderScene, hitBox, nextBoxPath, getAnimTracks } from '../canvas/render.ts';
import { drawScene } from '../canvas/painter.ts';
import { Gesture } from '../canvas/gesture.ts';

// =============================================================================
// Types
// =============================================================================

export type PageKind = 'design' | 'logic' | 'motion';

export interface WorkspaceState {
  page: PageKind;
  sel: string | null;
  left: number;
  right: number;
  lopen: boolean[];
  ropen: boolean[];
  lhalf: boolean[];
  rhalf: boolean[];
  frame: string;
  words: boolean;
  peek: boolean;
  playing: boolean;
  tl: number;
  rules: boolean;
}

// =============================================================================
// Constants
// =============================================================================

const pages: PageKind[] = ['design', 'logic', 'motion'];

// Panel names per page: [left, right]
const panes: Record<PageKind, [string, string]> = {
  design: ['Layers', 'Inspector'],
  logic: ['Palette', 'Inspector'],
  motion: ['Layers', 'Inspector'],
};

// Device frame sizes from tokens
const frameSizes: Record<string, { w: number; h: number }> = {
  phone: { w: 375, h: 812 },
  tablet: { w: 834, h: 1194 },
  desktop: { w: 1440, h: 900 },
};

// Bezel tokens per device
const bezelTokens: Record<string, { color: string; radius: number; band: number }> = {
  phone: { color: '#141414', radius: 12, band: 2 },
  tablet: { color: '#8C8C8C', radius: 8, band: 2 },
  desktop: { color: '#CFCFCF', radius: 2, band: 2 },
};

// Workbench tokens
const tokens = {
  rail: { default: 56, iconOnly: 40 },
  toolbar: { design: 40, logic: 40, motion: 40 },
  dock: { min: 200, max: 360, default: 240 },
  timeline: { min: 96, max: 320 },
  panelTitleRow: 24,
  gutter: 24,
  unit: 8,
  row: 24,
  statusBar: 24,
  preview: 192,
  bezel: { band: 2 },
};

// =============================================================================
// State
// =============================================================================

let ws: WorkspaceState;
let hist: HistoryEngine | null = null;
let log: LogEngine | null = null;

// DOM elements
let workspaceEl: HTMLElement;
let railEl: HTMLElement;

// Canvas elements per page
const canvasElements: Map<PageKind, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; wrap: HTMLElement }> = new Map();

// Panel elements per page
const panelElements: Map<PageKind, { left: HTMLElement; right: HTMLElement; toolbar: HTMLElement }> = new Map();

// Selection and gesture state
let selection: string | null = null;
let gesture: Gesture | null = null;
let isPlaying = false;
let animationFrameId: number | null = null;
let lastFrameTime = 0;

// Timeline elements
let timelineEl: HTMLElement | null = null;
let timelineRuler: HTMLElement | null = null;
let timelineTracks: HTMLElement | null = null;
let timelinePlayhead: HTMLElement | null = null;
let timelineDisplay: HTMLElement | null = null;
let isDraggingPlayhead = false;

// =============================================================================
// Initialization
// =============================================================================

function initState(): WorkspaceState {
  return {
    page: 'design',
    sel: null,
    left: tokens.dock.default,
    right: tokens.dock.default,
    lopen: [true, true, true],
    ropen: [true, true, true],
    lhalf: [false, false, false],
    rhalf: [false, false, false],
    frame: 'desktop',
    words: true,
    peek: true,
    playing: false,
    tl: tokens.timeline.min,
    rules: true,
  };
}

function dup(s: WorkspaceState): WorkspaceState {
  return {
    page: s.page,
    sel: s.sel,
    left: s.left,
    right: s.right,
    lopen: [...s.lopen],
    ropen: [...s.ropen],
    lhalf: [...s.lhalf],
    rhalf: [...s.rhalf],
    frame: s.frame,
    words: s.words,
    peek: s.peek,
    playing: s.playing,
    tl: s.tl,
    rules: s.rules,
  };
}

// =============================================================================
// SVG Glyphs
// =============================================================================

function glyph(name: string): string {
  const body = {
    Design: '<rect x="2.5" y="3" width="11" height="10" rx="1"/><path d="M2.5 6.5h11"/>',
    Logic: '<rect x="1.5" y="3.5" width="5" height="4" rx="1"/><rect x="9.5" y="8.5" width="5" height="4" rx="1"/><path d="M6.5 5.5h1.5v5h1.5"/>',
    Motion: '<path d="M2 13c4 0 6-10 12-10"/><circle cx="2" cy="13" r="1"/><circle cx="14" cy="3" r="1"/>',
    Publish: '<path d="M8 10.5V3"/><path d="M4.5 6.5L8 3l3.5 3.5"/><path d="M2.5 13.5h11"/>',
    Layers: '<path d="M8 2.5l5.5 3-5.5 3-5.5-3z"/><path d="M2.5 8.5l5.5 3 5.5-3"/>',
    Inspector: '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M9.5 2.5v11"/>',
    Palette: '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
    Half: '<rect x="2.5" y="2.5" width="11" height="5.5" rx="1"/><path d="M2.5 13.5h11"/>',
    Insert: '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M8 5.5v5"/><path d="M5.5 8h5"/>',
    Preview: '<rect x="1.5" y="3.5" width="13" height="9" rx="1"/><path d="M6.5 6.5l4 1.5-4 1.5z"/>',
    ZoomIn: '<circle cx="7" cy="7" r="4.5"/><path d="M7 4.5v5"/><path d="M4.5 7h5"/><path d="M10.5 10.5l3 3"/>',
    ZoomOut: '<circle cx="7" cy="7" r="4.5"/><path d="M4.5 7h5"/><path d="M10.5 10.5l3 3"/>',
    Fit: '<rect x="3" y="3" width="10" height="10" rx="1"/><path d="M3 3l3 3"/><path d="M13 3l-3 3"/><path d="M3 13l3-3"/><path d="M13 13l-3-3"/>',
    Rulers: '<path d="M2.5 2.5h11v11h-11z"/><path d="M2.5 6h3"/><path d="M2.5 9.5h2"/><path d="M2.5 13h3"/><path d="M6 2.5v3"/><path d="M9.5 2.5v2"/><path d="M13 2.5v3"/>',
    Play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    Stop: '<rect x="4" y="4" width="16" height="16" rx="2" ry="2"/>',
    Reset: '<path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2v3h-3"/>',
    Golem: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v6"/><path d="M5 8h6"/>',
  }[name] || '';

  if (!body) return '';
  return `<svg viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}

// =============================================================================
// DOM Utilities
// =============================================================================

function el(tag: string, cls: string = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

function on(element: HTMLElement, event: string, handler: EventListener): void {
  element.addEventListener(event, handler);
}

function btn(cls: string, label: string, icon: string): HTMLButtonElement {
  const b = el('button', cls) as HTMLButtonElement;
  b.setAttribute('aria-label', label);
  const i = el('span', 'ico');
  i.innerHTML = icon;
  b.appendChild(i);
  const w = el('span', 'word');
  w.textContent = label;
  b.appendChild(w);
  return b;
}

// =============================================================================
// Rail
// =============================================================================

function syncRail(): void {
  const words = ws.words;
  railEl.classList.toggle('icons', !words);
  
  const tabs = railEl.querySelectorAll<HTMLElement>('.tab .word');
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    if (tab) tab.style.display = words ? '' : 'none';
  }
  const pubs = railEl.querySelectorAll<HTMLElement>('.pub .word');
  for (let i = 0; i < pubs.length; i++) {
    const pub = pubs[i];
    if (pub) pub.style.display = words ? '' : 'none';
  }
}

// =============================================================================
// Toolbar
// =============================================================================

function toolbarForPage(page: PageKind): HTMLElement {
  const tb = el('header', `top ${page}`);
  
  // Left side
  const left = el('div', 'bar left');
  
  // Creation name
  const name = el('span', 'name');
  name.textContent = 'Untitled';
  left.appendChild(name);
  
  // Device preset dropdown
  const dev = el('div', 'ctl cmd dev');
  const devSel = el('select', '') as HTMLSelectElement;
  for (const key of Object.keys(frameSizes)) {
    const opt = el('option', '') as HTMLOptionElement;
    opt.value = key;
    opt.textContent = key.charAt(0).toUpperCase() + key.slice(1);
    if (key === ws.frame) opt.selected = true;
    devSel.appendChild(opt);
  }
  on(devSel, 'change', () => {
    ws = dup(ws);
    ws.frame = devSel.value;
    buildPages();
  });
  dev.appendChild(devSel);
  left.appendChild(dev);
  
  // Page-specific controls
  if (page === 'design') {
    const insert = btn('ctl cmd add', 'Insert', glyph('Insert'));
    on(insert, 'click', () => alert('Insert'));
    left.appendChild(insert);
  } else if (page === 'logic') {
    const reset = btn('ctl cmd rst', 'Reset', glyph('Reset'));
    on(reset, 'click', () => {
      if (hist && log) {
        log.free();
        hist.free();
        log = new LogEngine();
        hist = new HistoryEngine();
        render();
      }
    });
    left.appendChild(reset);
    
    const preview = btn('ctl cmd see', 'Preview', glyph('Preview'));
    preview.setAttribute('aria-pressed', String(ws.peek));
    on(preview, 'click', () => {
      ws = dup(ws);
      ws.peek = !ws.peek;
      render();
    });
    left.appendChild(preview);
  } else if (page === 'motion') {
    const play = btn('ctl cmd play', 'Play', glyph('Play'));
    play.setAttribute('aria-pressed', String(ws.playing));
    on(play, 'click', togglePlay);
    left.appendChild(play);
  }
  
  // Panel toggles
  const [leftPane, rightPane] = panes[page];
  
  const leftToggle = btn('ctl cmd pin', leftPane, glyph(leftPane));
  leftToggle.setAttribute('aria-pressed', String(shown(page, false)));
  on(leftToggle, 'click', () => show(page, false, !shown(page, false)));
  left.appendChild(leftToggle);
  
  const rightToggle = btn('ctl cmd pin', rightPane, glyph(rightPane));
  rightToggle.setAttribute('aria-pressed', String(shown(page, true)));
  on(rightToggle, 'click', () => show(page, true, !shown(page, true)));
  left.appendChild(rightToggle);
  
  // Right side
  const right = el('div', 'bar right');
  
  const zoomOut = btn('ctl cmd', 'Zoom Out', glyph('ZoomOut'));
  on(zoomOut, 'click', () => alert('Zoom Out'));
  right.appendChild(zoomOut);
  
  const zoomIn = btn('ctl cmd', 'Zoom In', glyph('ZoomIn'));
  on(zoomIn, 'click', () => alert('Zoom In'));
  right.appendChild(zoomIn);
  
  const fit = btn('ctl cmd', 'Fit', glyph('Fit'));
  on(fit, 'click', () => alert('Fit'));
  right.appendChild(fit);
  
  const rulers = btn('ctl cmd', 'Rulers', glyph('Rulers'));
  rulers.setAttribute('aria-pressed', String(ws.rules));
  on(rulers, 'click', () => {
    ws = dup(ws);
    ws.rules = !ws.rules;
    render();
  });
  right.appendChild(rulers);
  
   const publish = btn('ctl cmd pub', 'Publish', glyph('Publish'));
   on(publish, 'click', () => togglePublishPopover(publish));
   right.appendChild(publish);
  
  tb.appendChild(left);
  tb.appendChild(right);
  
  return tb;
}

// =============================================================================
// Panels
// =============================================================================

function panel(title: string, right: boolean, page: PageKind): HTMLElement {
  const p = el('aside', `pane ${right ? 'r' : 'l'}`);
  
  const head = el('div', 'pt');
  const name = el('span', 'name');
  name.textContent = title;
  head.appendChild(name);
  
  const half = btn('ctl cmd half', 'Half', glyph('Half'));
  half.setAttribute('aria-pressed', right ? String(halved(page, true)) : String(halved(page, false)));
  half.style.marginLeft = 'auto';
  on(half, 'click', () => halve(page, right, !halved(page, right)));
  head.appendChild(half);
  
  p.appendChild(head);
  
  const rows = el('div', 'rows');
   // Content based on panel type
   if (title === 'Layers') {
     const hint = el('div', 'hint');
     hint.textContent = 'No layers';
     rows.appendChild(hint);
   } else if (title === 'Inspector') {
     const hint = el('div', 'hint');
     hint.textContent = selection ? `Selected: ${selection}` : 'No selection';
     rows.appendChild(hint);
   } else if (title === 'Palette') {
     // Node categories for Logic page
     const categories = ['Input', 'Output', 'Logic', 'Math', 'Text', 'Shape'];
     for (const cat of categories) {
       const catRow = el('div', 'palette-category');
       catRow.textContent = cat;
       rows.appendChild(catRow);
     }
   }
  p.appendChild(rows);
  
  return p;
}

function shown(page: PageKind, right: boolean): boolean {
  const idx = pages.indexOf(page);
  return right ? ws.ropen[idx] ?? false : ws.lopen[idx] ?? false;
}

function halved(page: PageKind, right: boolean): boolean {
  const idx = pages.indexOf(page);
  return right ? ws.rhalf[idx] ?? false : ws.lhalf[idx] ?? false;
}

function show(page: PageKind, right: boolean, visible: boolean): void {
  const idx = pages.indexOf(page);
  if (right) {
    ws.ropen[idx] = visible;
  } else {
    ws.lopen[idx] = visible;
  }
  render();
}

function halve(page: PageKind, right: boolean, halfHeight: boolean): void {
  const idx = pages.indexOf(page);
  if (right) {
    ws.rhalf[idx] = halfHeight;
  } else {
    ws.lhalf[idx] = halfHeight;
  }
  render();
}

// =============================================================================
// Device Frame
// =============================================================================

function screen(cls: string, w: number, h: number, page: PageKind): HTMLElement {
  const s = el('div', `stage ${cls}`);
  
  // Label
  const label = el('div', 'label');
  label.textContent = page === 'logic' ? 'Preview' : ws.frame.charAt(0).toUpperCase() + ws.frame.slice(1);
  s.appendChild(label);
  
  // Frame with bezel
  const bezel = bezelTokens[ws.frame];
  if (!bezel) return s;
  
  const frame = el('div', 'frame');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  frame.style.border = `${bezel.band}px solid ${bezel.color}`;
  frame.style.borderRadius = `${bezel.radius}px`;
  
  // Background based on bezel color
  let bgColor = '#fff';
  if (bezel.color === '#141414') bgColor = '#000';
  else if (bezel.color === '#8C8C8C') bgColor = '#f5f5f5';
  frame.style.backgroundColor = bgColor;
  
  const clip = el('div', 'clip');
  const innerW = w - bezel.band * 2;
  const innerH = h - bezel.band * 2;
  clip.style.width = `${innerW}px`;
  clip.style.height = `${innerH}px`;
  
  const cvwrap = el('div', 'cvwrap');
  const canvas = el('canvas', '') as HTMLCanvasElement;
  canvas.id = `canvas-${page}`;
  cvwrap.appendChild(canvas);
  clip.appendChild(cvwrap);
  frame.appendChild(clip);
  s.appendChild(frame);
  
  canvasElements.set(page, { canvas, ctx: canvas.getContext('2d')!, wrap: cvwrap });
  
  return s;
}

// =============================================================================
// Canvas Rendering
// =============================================================================

function renderCanvas(page: PageKind): void {
  const entry = canvasElements.get(page);
  if (!entry || !hist) return;
  
  const { canvas, ctx } = entry;
  const state = hist.state();
  const scene = renderScene(state);
  
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  
  if (width === 0 || height === 0) return;
  
  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  
  const frameSize = frameSizes[ws.frame];
  const bezel = bezelTokens[ws.frame];
  if (!frameSize || !bezel) return;
  
  const innerW = frameSize.w - bezel.band * 2;
  const innerH = frameSize.h - bezel.band * 2;
  
  // Clear with frame background
  let bgColor = '#fff';
  if (bezel.color === '#141414') bgColor = '#000';
  else if (bezel.color === '#8C8C8C') bgColor = '#f5f5f5';
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);
  
  // Draw scene scaled to fit frame
  const scale = Math.min(width / innerW, height / innerH);
  const offsetX = (width - innerW * scale) / 2;
  const offsetY = (height - innerH * scale) / 2;
  
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  
  drawScene(ctx, scene, selection === null ? null : { path: selection }, innerW, innerH);
  
  ctx.restore();
}

// =============================================================================
// Timeline
// =============================================================================

function buildTimeline(): HTMLElement {
  const tl = el('div', 'timeline');
  
  const header = el('div', 'tl-header');
  const label = el('span', 'tl-label');
  label.textContent = 'Track';
  header.appendChild(label);
  tl.appendChild(header);
  
  const body = el('div', 'tl-body');
  
  const ruler = el('div', 'tl-ruler');
  const ticks = el('div', 'tl-ticks');
  ruler.appendChild(ticks);
  body.appendChild(ruler);
  
  const tracks = el('div', 'tl-tracks');
  body.appendChild(tracks);
  
  tl.appendChild(body);
  
  timelineEl = tl;
  timelineRuler = ruler;
  timelineTracks = tracks;
  
  // Playhead
  const playhead = el('div', 'tl-playhead');
  ruler.appendChild(playhead);
  timelinePlayhead = playhead;
  
  // Time display
  const timeDisplay = el('span', 'tl-time');
  timeDisplay.textContent = '0 ms';
  header.appendChild(timeDisplay);
  timelineDisplay = timeDisplay;
  
  // Playhead drag handling
  ruler.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    isDraggingPlayhead = true;
    ruler.setPointerCapture(e.pointerId);
    
    if (isPlaying) {
      stopPlayback();
    }
    
    updatePlayheadFromPointer(e);
  });
  
  ruler.addEventListener('pointermove', (e) => {
    if (!isDraggingPlayhead) return;
    e.stopPropagation();
    updatePlayheadFromPointer(e);
  });
  
  const endPlayheadDrag = () => {
    if (!isDraggingPlayhead) return;
    isDraggingPlayhead = false;
    if (log) {
      log.append(Date.now(), 'human', 'mark_close', 'expr/clock', {});
    }
    if (hist && log) {
      const ops = coalesceEvents(log.events());
      const last = ops.at(-1);
      if (last) hist.commit(last.name, last);
    }
    render();
  };
  
  ruler.addEventListener('pointerup', endPlayheadDrag);
  ruler.addEventListener('pointercancel', endPlayheadDrag);
  
  return tl;
}

function updatePlayheadFromPointer(e: PointerEvent): void {
  if (!timelineRuler || !log) return;
  
  const rect = timelineRuler.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const scale = 0.2;
  const time = Math.max(0, Math.round(x / scale));
  
  log.append(Date.now(), 'human', 'set', 'expr/clock', { value: time });
  render();
}

function renderTimeline(state: State): void {
  if (!timelineEl || !timelineRuler || !timelineTracks || !hist) return;
  
  const tracks = getAnimTracks(state);
  const clock = state['expr/clock']?.['value'] ?? 0;
  
  // Update time display
  if (timelineDisplay) {
    timelineDisplay.textContent = `${clock} ms`;
  }
  
  // Update playhead
  if (timelinePlayhead) {
    const PX_PER_MS = 0.2;
    timelinePlayhead.style.left = `${clock * PX_PER_MS}px`;
  }
  
  // Render ruler ticks
  const ticksEl = timelineRuler.querySelector('.tl-ticks');
  if (ticksEl) {
    ticksEl.innerHTML = '';
    const maxDuration = Math.max(5000, ...tracks.map(t => t.duration));
    const step = 100;
    for (let t = 0; t <= maxDuration; t += step) {
      const isMajor = t % 500 === 0;
      const tick = el('div', `tl-tick ${isMajor ? 'major' : ''}`);
      tick.style.left = `${t * 0.2}px`;
      if (isMajor) {
        const label = el('span', 'tl-tick-label');
        label.textContent = `${t}ms`;
        tick.appendChild(label);
      }
      ticksEl.appendChild(tick);
    }
  }
  
  // Render tracks
  timelineTracks.innerHTML = '';
  for (const track of tracks) {
    const row = el('div', 'tl-row');
    const labelCol = el('div', 'tl-label-col');
    labelCol.textContent = `${track.path}.${track.field}`;
    const contentCol = el('div', 'tl-content-col');
    
    const motionFields = state[`motion:${track.path}.${track.field}`];
    if (motionFields && motionFields['active'] === 1) {
      const duration = motionFields['duration'] ?? 1000;
      const range = el('div', 'tl-range');
      range.style.width = `${duration * 0.2}px`;
      contentCol.appendChild(range);
    }
    
    row.appendChild(labelCol);
    row.appendChild(contentCol);
    timelineTracks.appendChild(row);
  }
}

// =============================================================================
// Page Building
// =============================================================================

function buildPage(page: PageKind): HTMLElement {
  const pg = el('div', `page ${page}`);
  
  // Toolbar
  const tb = toolbarForPage(page);
  pg.appendChild(tb);
  
  // Body with panels and center
  const body = el('div', 'body');
  
  // Left panel
  const [leftPane, rightPane] = panes[page];
  const left = panel(leftPane, false, page);
  left.style.width = `${ws.left}px`;
  left.style.display = shown(page, false) ? '' : 'none';
  left.classList.toggle('half', halved(page, false));
  body.appendChild(left);
  
   // Center with canvas
   const center = el('div', 'center');
  
   if (page === 'logic') {
     // Logic page: node graph + device preview
     const graphContainer = el('div', 'graph-container');
     
     // Node graph canvas
     const graphCanvas = el('canvas', 'graph-canvas') as HTMLCanvasElement;
     graphCanvas.id = `graph-${page}`;
     graphContainer.appendChild(graphCanvas);
     center.appendChild(graphContainer);
     
      // Device preview frame (small)
      if (ws.peek) {
        const frameSize = frameSizes[ws.frame];
        if (frameSize) {
          const previewSize = { w: frameSize.w / 2, h: frameSize.h / 2 };
          const preview = screen('preview', previewSize.w, previewSize.h, page);
          center.appendChild(preview);
        }
      }
   } else {
     // Design and Motion pages: device frame
     const frameSize = frameSizes[ws.frame];
     if (!frameSize) return pg;
     const stage = screen('frame', frameSize.w, frameSize.h, page);
     center.appendChild(stage);
   }

   // Timeline for Motion page
   if (page === 'motion') {
     const tl = buildTimeline();
     tl.style.height = `${ws.tl}px`;
     body.appendChild(tl);
   }
  
  body.appendChild(center);
  
  // Right panel
  const right = panel(rightPane, true, page);
  right.style.width = `${ws.right}px`;
  right.style.display = shown(page, true) ? '' : 'none';
  right.classList.toggle('half', halved(page, true));
  body.appendChild(right);
  
  pg.appendChild(body);
  
  panelElements.set(page, { left, right, toolbar: tb });
  
  return pg;
}

function buildPages(): void {
  workspaceEl.innerHTML = '';
  
  for (const page of pages) {
    const pg = buildPage(page);
    pg.style.display = page === ws.page ? '' : 'none';
    workspaceEl.appendChild(pg);
  }
  
  renderCanvas(ws.page);
}

// =============================================================================
// State Mutations
// =============================================================================

function go(page: PageKind): void {
  ws = dup(ws);
  ws.page = page;
  buildPages();
  syncRail();
}


function togglePlay(): void {
  ws = dup(ws);
  ws.playing = !ws.playing;
  if (ws.playing) {
    startPlayback();
  } else {
    stopPlayback();
  }
  render();
}

// =============================================================================
// Playback
// =============================================================================

function startPlayback(): void {
  if (isPlaying || !log || !hist) return;
  isPlaying = true;
  
  log.append(Date.now(), 'human', 'mark_open', 'expr/clock', {});
  lastFrameTime = performance.now();
  
  function loop(now: number): void {
    if (!isPlaying) return;
    
    const delta = now - lastFrameTime;
    lastFrameTime = now;
    
    const latestState = hist!.state();
    const prevClock = latestState['expr/clock']?.['value'] ?? 0;
    const newClock = Math.round(prevClock + delta);
    
    log!.append(Date.now(), 'human', 'set', 'expr/clock', { value: newClock });
    renderCanvas(ws.page);
    renderTimeline(hist!.state());
    
    animationFrameId = requestAnimationFrame(loop);
  }
  
  animationFrameId = requestAnimationFrame(loop);
}

function stopPlayback(): void {
  if (!isPlaying) return;
  isPlaying = false;
  
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  
  if (log) {
    log.append(Date.now(), 'human', 'mark_close', 'expr/clock', {});
  }
  
  renderCanvas(ws.page);
  renderTimeline(hist!.state());
}

// =============================================================================
// Gesture Handling
// =============================================================================

function pointOfCanvas(event: PointerEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  
  const entry = canvasElements.get(ws.page);
  if (!entry || !hist || !log) return;
  
  const { x, y } = pointOfCanvas(event, entry.canvas);
  const state = hist.state();
  const scene = renderScene(state);
  const hit = hitBox(scene, x, y);
  
  let path: string;
  let fieldsFor: (x: number, y: number) => Readonly<Record<string, number>>;
  
  if (hit === null) {
    path = nextBoxPath(state);
    const anchor = { x, y };
    fieldsFor = (px: number, py: number) => ({
      x: anchor.x,
      y: anchor.y,
      w: Math.max(1, px - anchor.x),
      h: Math.max(1, py - anchor.y),
    });
  } else {
    path = hit.path;
    fieldsFor = (px: number, py: number) => ({ x: px, y: py });
  }
  
  selection = path;
  entry.canvas.setPointerCapture(event.pointerId);
  
  gesture = new Gesture(
    (kind, p, fields) => {
      if (log) log.append(Date.now(), 'human', kind, p, fields);
    },
    fieldsFor,
    () => {
      if (hist && log) {
        const ops = coalesceEvents(log.events());
        const last = ops.at(-1);
        if (last) hist.commit(last.name, last);
      }
      gesture = null;
      renderCanvas(ws.page);
    },
  );
  gesture.down(path, x, y);
  renderCanvas(ws.page);
}

function pointerMove(event: PointerEvent): void {
  if (gesture === null) return;
  const entry = canvasElements.get(ws.page);
  if (!entry) return;
  const { x, y } = pointOfCanvas(event, entry.canvas);
  gesture.move(x, y);
  renderCanvas(ws.page);
}

function pointerUp(): void {
  if (gesture === null) return;
  gesture.up();
}

// =============================================================================
// Command Palette
// =============================================================================

let commandPalette: HTMLElement | null = null;

function toggleCommandPalette(): void {
  if (commandPalette) {
    commandPalette.remove();
    commandPalette = null;
    return;
  }

  commandPalette = el('div', 'command-palette');
  
  const inputContainer = el('div', 'command-input-container');
  const input = el('input', 'command-input') as HTMLInputElement;
  input.type = 'text';
  input.placeholder = 'Search commands...';
  input.autofocus = true;
  inputContainer.appendChild(input);
  commandPalette.appendChild(inputContainer);

  const results = el('div', 'command-results');
  commandPalette.appendChild(results);

  // Position palette
  commandPalette.style.position = 'absolute';
  commandPalette.style.left = '50%';
  commandPalette.style.top = '100px';
  commandPalette.style.transform = 'translateX(-50%)';
  commandPalette.style.zIndex = '1000';

  document.body.appendChild(commandPalette);

  // Get all commands for the current page
  const commands = getPageCommands(ws.page);

  function renderResults(query: string = ''): void {
    results.innerHTML = '';
    
    if (query.length === 0) {
      // Show all commands when empty
      for (const cmd of commands) {
        const row = el('div', 'command-row');
        row.textContent = cmd;
        on(row, 'click', () => {
          executeCommand(cmd);
          toggleCommandPalette();
        });
        results.appendChild(row);
      }
    } else {
      // Filter and fuzzy match
      const matches = commands.filter(cmd => 
        cmd.toLowerCase().includes(query.toLowerCase())
      );
      
      for (const cmd of matches) {
        const row = el('div', 'command-row');
        row.textContent = cmd;
        on(row, 'click', () => {
          executeCommand(cmd);
          toggleCommandPalette();
        });
        results.appendChild(row);
      }
    }
  }

  input.addEventListener('input', () => renderResults(input.value));
  renderResults();

  // Close on Escape
  const closePalette = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      toggleCommandPalette();
      document.removeEventListener('keydown', closePalette);
    }
  };
  document.addEventListener('keydown', closePalette);

  // Close on outside click
  const closeOnOutside = (e: MouseEvent) => {
    if (commandPalette && !commandPalette.contains(e.target as Node)) {
      toggleCommandPalette();
      document.removeEventListener('click', closeOnOutside);
    }
  };
  setTimeout(() => document.addEventListener('click', closeOnOutside), 0);
}

function getPageCommands(page: PageKind): string[] {
  const commonCommands = [
    'Undo', 'Redo', 'Cut', 'Copy', 'Paste', 'Delete',
    'Select All', 'Deselect', 'Zoom In', 'Zoom Out', 'Fit',
    'Rulers', 'Publish'
  ];
  
  const pageCommands: Record<PageKind, string[]> = {
    design: ['Insert', 'Layers', 'Inspector', ...commonCommands],
    logic: ['Reset', 'Preview', 'Palette', 'Inspector', ...commonCommands],
    motion: ['Play', 'Layers', 'Inspector', ...commonCommands]
  };
  
  return pageCommands[page] || commonCommands;
}

function executeCommand(cmd: string): void {
  console.log('Executing command:', cmd);
  // For now, just log the command
  // In a full implementation, this would dispatch to the appropriate handler
}

// =============================================================================
// Keyboard
// =============================================================================

function onKeyDown(event: KeyboardEvent): void {
  // Command palette shortcut (⌘K)
  const mod = event.metaKey || event.ctrlKey;
  if (mod && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    toggleCommandPalette();
    return;
  }

  if (event.key === ' ' && (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT')) {
    event.preventDefault();
    togglePlay();
    return;
  }
  
  if (mod && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) {
      if (hist?.canRedo()) {
        hist.redo();
        renderCanvas(ws.page);
        renderTimeline(hist.state());
      }
    } else if (hist?.canUndo()) {
      hist.undo();
      renderCanvas(ws.page);
      renderTimeline(hist.state());
    }
  }
}

// =============================================================================
// Publish Popover
// =============================================================================

let publishPopover: HTMLElement | null = null;

function togglePublishPopover(host: HTMLElement): void {
  if (publishPopover) {
    publishPopover.remove();
    publishPopover = null;
    return;
  }

  publishPopover = el('div', 'publish-popover');
  
  // View row with Copy link
  const viewRow = el('div', 'publish-row');
  const viewLabel = el('span', 'publish-label');
  viewLabel.textContent = 'View';
  const viewValue = el('span', 'publish-value');
  viewValue.textContent = '—';
  const viewCopy = el('button', 'publish-copy');
  viewCopy.textContent = 'Copy link';
  on(viewCopy, 'click', () => {
    navigator.clipboard.writeText(window.location.href);
    viewCopy.textContent = 'Copied!';
    setTimeout(() => { viewCopy.textContent = 'Copy link'; }, 2000);
  });
  viewRow.appendChild(viewLabel);
  viewRow.appendChild(viewValue);
  viewRow.appendChild(viewCopy);
  publishPopover.appendChild(viewRow);

  // Remix row
  const remixRow = el('div', 'publish-row');
  const remixLabel = el('span', 'publish-label');
  remixLabel.textContent = 'Remix';
  const remixValue = el('span', 'publish-value');
  remixValue.textContent = '—';
  remixRow.appendChild(remixLabel);
  remixRow.appendChild(remixValue);
  publishPopover.appendChild(remixRow);

  // App row
  const appRow = el('div', 'publish-row');
  const appLabel = el('span', 'publish-label');
  appLabel.textContent = 'App';
  const appValue = el('span', 'publish-value');
  appValue.textContent = '—';
  appRow.appendChild(appLabel);
  appRow.appendChild(appValue);
  publishPopover.appendChild(appRow);

  // Position popover
  const rect = host.getBoundingClientRect();
  publishPopover.style.position = 'absolute';
  publishPopover.style.left = `${rect.left}px`;
  publishPopover.style.top = `${rect.bottom + window.scrollY}px`;
  publishPopover.style.zIndex = '1000';

  document.body.appendChild(publishPopover);

  // Close on outside click
  const closePopover = (e: MouseEvent) => {
    if (publishPopover && !publishPopover.contains(e.target as Node)) {
      publishPopover.remove();
      publishPopover = null;
      document.removeEventListener('click', closePopover);
    }
  };
  setTimeout(() => document.addEventListener('click', closePopover), 0);
}

// =============================================================================
// Render
// =============================================================================

function render(): void {
  if (!hist) return;
  
  const state = hist.state();
  
  // Update rail
  syncRail();
  
  // Update panels
  for (const page of pages) {
    const entry = panelElements.get(page);
    if (!entry) continue;
    
    entry.left.style.display = shown(page, false) ? '' : 'none';
    entry.right.style.display = shown(page, true) ? '' : 'none';
    entry.left.classList.toggle('half', halved(page, false));
    entry.right.classList.toggle('half', halved(page, true));
    
    // Update panel content
    const leftRows = entry.left.querySelector('.rows');
    const rightRows = entry.right.querySelector('.rows');
    if (leftRows) {
      const leftPane = panes[page][0];
      if (leftPane === 'Inspector' && selection) {
        leftRows.innerHTML = '';
        const hint = el('div', 'hint');
        hint.textContent = `Selected: ${selection}`;
        leftRows.appendChild(hint);
      }
    }
    if (rightRows) {
      const rightPane = panes[page][1];
      if (rightPane === 'Inspector' && selection) {
        rightRows.innerHTML = '';
        const hint = el('div', 'hint');
        hint.textContent = `Selected: ${selection}`;
        rightRows.appendChild(hint);
      }
    }
  }
  
  // Update toolbar toggles
  const pageEntry = panelElements.get(ws.page);
  if (pageEntry) {
    const [leftPane, rightPane] = panes[ws.page];
    const leftToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(`[aria-label="${leftPane}"]`);
    const rightToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(`[aria-label="${rightPane}"]`);
    const previewToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>('[aria-label="Preview"]');
    const playToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>('[aria-label="Play"]');
    const rulersToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>('[aria-label="Rulers"]');
    
    if (leftToggle) leftToggle.setAttribute('aria-pressed', String(shown(ws.page, false)));
    if (rightToggle) rightToggle.setAttribute('aria-pressed', String(shown(ws.page, true)));
    if (previewToggle) previewToggle.setAttribute('aria-pressed', String(ws.peek));
    if (playToggle) playToggle.setAttribute('aria-pressed', String(ws.playing));
    if (rulersToggle) rulersToggle.setAttribute('aria-pressed', String(ws.rules));
  }
  
  // Render current page
  renderCanvas(ws.page);
  renderTimeline(state);
}

// =============================================================================
// Scan Test
// =============================================================================

function runScanTest(): void {
  console.log('Running scan test...');
  
  const scanPages = ['design', 'logic', 'motion'] as const;
  let allPassed = true;
  
  for (const page of scanPages) {
    console.log(`\nScanning ${page} page:`);
    
    // Switch to the page
    const oldPage = ws.page;
    go(page);
    
    // Wait for render to complete
    setTimeout(() => {
      const pageEl = document.querySelector(`.page.${page}`);
      if (!pageEl) {
        console.error(`  FAIL: ${page} page not found`);
        allPassed = false;
        go(oldPage);
        return;
      }
      
      // Check for dominant region
      const center = pageEl.querySelector<HTMLElement>('.center');
      const timeline = pageEl.querySelector<HTMLElement>('.timeline');
      const graphContainer = pageEl.querySelector<HTMLElement>('.graph-container');
      
      let dominantRegion: HTMLElement | null = null;
      if (page === 'motion' && timeline) {
        dominantRegion = center || timeline;
      } else if (page === 'logic' && graphContainer) {
        dominantRegion = graphContainer;
      } else if (center) {
        dominantRegion = center;
      }
      
      if (!dominantRegion) {
        console.error(`  FAIL: No dominant region found for ${page}`);
        allPassed = false;
      } else {
        console.log(`  PASS: Dominant region found`);
      }
      
      // Check for most important action
      let importantAction: HTMLElement | null = null;
      if (page === 'design') {
        importantAction = pageEl.querySelector<HTMLElement>('.ctl.cmd.dev') || pageEl.querySelector<HTMLElement>('.ctl.cmd.add');
      } else if (page === 'logic') {
        importantAction = pageEl.querySelector<HTMLElement>('.ctl.cmd.rst') || graphContainer;
      } else if (page === 'motion') {
        importantAction = pageEl.querySelector<HTMLElement>('.ctl.cmd.play') || timeline;
      }
      
      if (!importantAction) {
        console.error(`  FAIL: Most important action not found for ${page}`);
        allPassed = false;
      } else {
        console.log(`  PASS: Most important action found`);
      }
      
      // Switch back
      go(oldPage);
    }, 100);
  }
  
  setTimeout(() => {
    if (allPassed) {
      console.log('\nScan test: ALL PASSED');
    } else {
      console.log('\nScan test: SOME FAILED');
    }
  }, 500);
}

// =============================================================================
// Main
// =============================================================================

async function mountShell(): Promise<void> {
  await initWasm();
  
  ws = initState();
  
  // Get DOM elements
  workspaceEl = document.getElementById('workspace')!;
  railEl = document.getElementById('rail')!;
  
  // Initialize engines
  log = new LogEngine();
  hist = new HistoryEngine();
  
  // Set global references for debugging
  (window as any).log = log;
  (window as any).hist = hist;
  (window as any).scanTest = runScanTest;
  
  // Build initial UI
  buildPages();
  syncRail();
  
  // Event listeners
  window.addEventListener('resize', () => render());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointerdown', away);
  
  // Canvas event listeners
  for (const page of pages) {
    const entry = canvasElements.get(page);
    if (entry) {
      entry.canvas.addEventListener('pointerdown', pointerDown);
      entry.canvas.addEventListener('pointermove', pointerMove);
      entry.canvas.addEventListener('pointerup', pointerUp);
      entry.canvas.addEventListener('pointercancel', pointerUp);
    }
  }
  
   // Populate rail icons
   const tabs = railEl.querySelectorAll<HTMLButtonElement>('.tab');
   for (let i = 0; i < tabs.length; i++) {
     const tab = tabs[i];
     if (tab && tab.dataset.page) {
       on(tab, 'click', () => go(tab.dataset.page as PageKind));
       const ico = tab.querySelector('.ico');
       if (ico) {
         const page = tab.dataset.page as PageKind;
         ico.innerHTML = glyph(page.charAt(0).toUpperCase() + page.slice(1));
       }
     }
   }

   // Populate Publish icon
   const pubBtn = railEl.querySelector<HTMLButtonElement>('.cmd.pub');
   if (pubBtn) {
     const pubIco = pubBtn.querySelector('.ico');
     if (pubIco) {
       pubIco.innerHTML = glyph('Publish');
     }
   }

   render();
}

function away(event: PointerEvent): void {
  // Handle pointer down on non-canvas elements
  if (gesture && (event.target as HTMLElement).closest('.pane, .top, .rail')) {
    gesture.up();
  }
}

// Start
mountShell().catch(console.error);
