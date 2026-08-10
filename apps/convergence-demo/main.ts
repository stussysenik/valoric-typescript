//! apps/convergence-demo/main.ts — the convergence face. Three panes read ONE
//! document (SurfaceDoc) through a ConvergenceBus: a point editor (boxes), a
//! wire editor (connections), and a motion editor (timelines). A fork/merge
//! cycle runs a second device offline and folds both back to byte-identical
//! state — all three panes then repaint the same converged document from one
//! broadcast. The visual verdict is the user's (Face Law §9); the mechanical
//! claim is pinned by tests/convergence-demo.test.ts.

import { SurfaceDoc, ticker } from './surface-doc.ts';
import { ConvergenceBus } from '../../ts/convergence-bus.ts';
import { addNodeOp, wireOp } from '../../ts/workspace/edit-graph.ts';
import { createMotionOp } from '../../ts/motion/index.ts';
import { renderScene, type DrawableBox, type Scene } from '../../ts/canvas/render.ts';
import { drawScene } from '../../ts/canvas/painter.ts';
import { renderWires, type Wire } from '../../ts/wiring/index.ts';
import { renderMotion, evaluateMotion, type Motion } from '../../ts/motion/index.ts';
import type { State } from '../../ts/index.ts';

/** A two-box seed so the panes open on a non-empty surface. */
function seedLog(): State {
  return {
    'box-1': { x: 20, y: 30, w: 120, h: 70 },
    'box-2': { x: 180, y: 80, w: 120, h: 70 },
  };
}

/** Apply a seed state as a folded log — boot a throwaway surface, commit each
 * field, hand back its canonical log (the fork point for both devices). */
async function materialize(seed: State): Promise<string> {
  const doc = await SurfaceDoc.boot('', new ConvergenceBus(), ticker(1));
  let seq = 0;
  for (const [path, fields] of Object.entries(seed)) {
    const op = { id: '', name: `seed:${path}`, fwd: { [path]: fields }, inv: {}, from: seq, to: seq };
    doc.commit(op.name, op);
    seq++;
  }
  const log = doc.events();
  doc.free();
  return log;
}

interface Pane {
  readonly canvas: HTMLCanvasElement;
  readonly repaint: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

/** The point pane: boxes on a grid. The box the motion targets is ringed. */
function makePointPane(getDoc: () => SurfaceDoc, clock: () => number, motion: () => Motion | null): Pane {
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d')!;
  const repaint = () => {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scene: Scene = renderScene(getDoc().read());
    // The motion target box is ringed so the point pane reads as the source
    // the motion acts on — the three panes are one document, not three.
    const target = motion()?.target;
    const selection = target ? { path: target.split('.')[0] ?? '' } : null;
    drawScene(ctx, scene, selection, w, h, { grid: true, hint: null });
  };
  return { canvas, repaint };
}

/** Resolve a box's pixel center for wire endpoints. */
function boxCenter(state: State, path: string): { x: number; y: number } | null {
  const b = state[path];
  if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') return null;
  return { x: b.x + (b.w ?? 0) / 2, y: b.y + (b.h ?? 0) / 2 };
}

/** The wire pane: boxes with their connections drawn as live edges. */
function makeWirePane(getDoc: () => SurfaceDoc): Pane {
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d')!;
  const repaint = () => {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const state = getDoc().read();
    drawScene(ctx, renderScene(state), null, w, h, { grid: true, hint: null });
    ctx.strokeStyle = '#6fd3a8';
    ctx.lineWidth = 2;
    for (const wire of renderWires(state)) {
      const from = boxCenter(state, wire.from.split('.')[0] ?? '');
      const to = boxCenter(state, wire.to.split('.')[0] ?? '');
      if (!from || !to) continue;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  };
  return { canvas, repaint };
}

/** The motion pane: a timeline readback — each live motion's value tracked
 * against the live clock, so the pane animates without owning state. */
function makeMotionPane(getDoc: () => SurfaceDoc, clock: () => number): Pane {
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d')!;
  const repaint = () => {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const state = getDoc().read();
    drawScene(ctx, renderScene(state), null, w, h, { grid: false, hint: 'no motions yet' });
    const motions = renderMotion(state);
    const cy = h / 2;
    for (let i = 0; i < motions.length; i++) {
      const m = motions[i]!;
      const value = evaluateMotion(m, clock());
      const trackY = cy + (i - (motions.length - 1) / 2) * 28;
      // Track line (start..end range).
      const x0 = 24;
      const x1 = w - 24;
      ctx.strokeStyle = '#39414f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, trackY);
      ctx.lineTo(x1, trackY);
      ctx.stroke();
      // Playhead mapped through the motion's own range.
      const frac = m.duration > 0 ? Math.max(0, Math.min(1, (value - m.start) / (m.end - m.start || 1))) : 0;
      const px = x0 + frac * (x1 - x0);
      ctx.fillStyle = '#d7a04a';
      ctx.beginPath();
      ctx.arc(px, trackY, 5, 0, Math.PI * 2);
      ctx.fill();
      // Label.
      ctx.fillStyle = '#8b93a5';
      ctx.font = '11px ui-monospace, Menlo, monospace';
      ctx.fillText(`${m.target} → ${value}`, x0, trackY - 10);
    }
  };
  return { canvas, repaint };
}

async function main(): Promise<void> {
  const app = document.getElementById('app')!;

  const header = el('header');
  header.innerHTML = `<h1>one document, three verbs</h1>
    <p class="lede">One SurfaceDoc, one ConvergenceBus. A point edit, a wire,
    and a motion all land on the same log; a forked second device edits offline
    and merges back. All three panes then show the same converged document.
    Green status = byte-identical logs after merge.</p>`;
  app.appendChild(header);

  // --- the single source of truth -------------------------------------------------
  const seed = await materialize(seedLog());
  const bus = new ConvergenceBus();
  const doc = await SurfaceDoc.boot(seed, bus, ticker(1000));

  // A forked second device (offline — its own bus, never cross-talks until merge).
  const fork = await SurfaceDoc.boot(seed, new ConvergenceBus(), ticker(2000));

  let refused: string | null = null;
  let merged = false;

  // --- controls --------------------------------------------------------------------
  const bar = el('bar');

  const status = el('span', 'status');
  const renderStatus = () => {
    if (refused) {
      status.innerHTML = `<span class="refused">refused: ${refused}</span>`;
    } else if (merged) {
      status.innerHTML = `<span class="ok">converged — byte-identical logs</span>`;
    } else {
      status.textContent = 'one doc · three panes';
    }
  };

  const btn = (label: string, primary?: boolean) =>
    Object.assign(el('button'), { textContent: label, className: primary ? 'primary' : '' });

  const addBoxBtn = btn('+ box');
  addBoxBtn.onclick = () => {
    const op = addNodeOp(doc.read(), 40 + Math.random() * 240, 30 + Math.random() * 120);
    const r = doc.commit('add-node', op);
    refused = r ? r.rule : null;
    renderStatus();
  };

  const wireBtn = btn('+ wire');
  wireBtn.onclick = () => {
    const r = wireOp(doc.read(), 'box-1.x', 'box-2.x');
    if (r.kind === 'op') {
      const ref = doc.commit('connect', r.op);
      refused = ref ? ref.rule : null;
    } else {
      refused = r.kind;
    }
    renderStatus();
  };

  const motionBtn = btn('+ motion');
  motionBtn.onclick = () => {
    const op = createMotionOp('box-1.x', 0, 200, 1500, 0, 3);
    const r = doc.commit('create-motion', op);
    refused = r ? r.rule : null;
    renderStatus();
  };

  const undoBtn = btn('undo');
  undoBtn.onclick = () => {
    doc.undo();
    refused = null;
    renderStatus();
  };

  // The convergence gesture: forked device edits offline, then both merge.
  const convergeBtn = btn('fork → edit offline → merge', true);
  convergeBtn.onclick = () => {
    // Offline edits on the fork (point + motion verbs the main surface may not have).
    fork.commit('fork:add-node', addNodeOp(fork.read(), 320, 160));
    fork.commit('fork:create-motion', createMotionOp('box-2.y', 0, 120, 1200, 0, 2));
    // Merge both directions through the core law — commutative, so both converge.
    const r1 = doc.mergeBytes(fork.events());
    if (r1) refused = r1.rule;
    const r2 = fork.mergeBytes(doc.events());
    if (r2) refused = r2.rule;
    merged = doc.events() === fork.events();
    renderStatus();
  };

  bar.append(addBoxBtn, wireBtn, motionBtn, undoBtn, el('div', 'sep'), convergeBtn, status);
  app.appendChild(bar);
  renderStatus();

  // --- the three panes -------------------------------------------------------------
  const surfaces = el('surfaces');

  const now = ticker(0); // motion clock, advanced by the rAF loop
  const motionOf = () => renderMotion(doc.read())[0] ?? null;

  const point = makePointPane(() => doc, now, motionOf);
  const wire = makeWirePane(() => doc);
  const motion = makeMotionPane(() => doc, now);

  const paneEl = (pane: Pane, title: string, hint: string) => {
    const wrap = el('div', 'pane');
    const h = el('header');
    h.innerHTML = `<span class="dot"></span><h2>${title}</h2><span class="hint">${hint}</span>`;
    wrap.append(h, pane.canvas);
    const readout = el('div', 'readout');
    wrap.append(readout);
    // Stash the readout node on the pane object so the paint loop can fill it.
    (pane as Pane & { _readout: HTMLElement })._readout = readout;
    return wrap;
  };

  surfaces.append(
    paneEl(point, 'point', 'boxes'),
    paneEl(wire, 'wire', 'connections'),
    paneEl(motion, 'motion', 'timelines'),
  );
  app.appendChild(surfaces);

  // Subscribe all three panes to the bus — one commit, one broadcast, three repaints.
  bus.subscribe(() => point.repaint());
  bus.subscribe(() => wire.repaint());
  bus.subscribe(() => motion.repaint());

  // Paint loop: the motion pane animates on the live clock; readouts refresh.
  const tick = () => {
    now();
    point.repaint();
    wire.repaint();
    motion.repaint();
    for (const pane of [point, wire, motion] as const) {
      const r = (pane as Pane & { _readout: HTMLElement })._readout;
      r.textContent = summarize(doc.read());
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // Footer — the honest contract, not a claim.
  const footer = el('footer');
  footer.innerHTML = `mechanical claim (proven by <code>tests/convergence-demo.test.ts</code>): two
    surfaces fork, edit offline, merge to byte-identical logs — one commit fans out to every
    subscribed pane in one tick. the visual verdict is yours (Face Law §9).`;
  app.appendChild(footer);
}

/** A compact gesture-level readout — the document as its coalesced ops. */
function summarize(state: State): string {
  const boxCount = Object.keys(state).filter((p) => !p.startsWith('wire:') && !p.startsWith('motion:')).length;
  const wires = Object.keys(state).filter((p) => p.startsWith('wire:')).length;
  const motions = Object.keys(state).filter((p) => p.startsWith('motion:')).length;
  return `${boxCount} box · ${wires} wire · ${motions} motion`;
}

void main();
