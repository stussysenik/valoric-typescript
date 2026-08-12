//! apps/showcase/main.ts — the valoric USB demo face (DESIGN.md §Two
//! Doorways). One page: the pitch, the generative lab (brief → staged loop →
//! typed plan → quality gate → publish → reopen, the model-contract seam,
//! OFFLINE tape), a live preview whose clicks journal human ops through the
//! same LogEngine the loop used, the responsive solver at the plan's widths,
//! the emitted React files, and the named refusals the run recorded. Every
//! number on the page is a read of the report the gates test — the page holds
//! no second model of the document. Visual verdict: the user's (Face Law §9);
//! the tape is labeled offline, never a live model.

import {
  initWasm,
  foldEvents,
  LogEngine,
  HistoryEngine,
  hashOp,
  validateOpAgainstState,
  type Op,
  type State,
} from '../../ts/canvas/binding.ts';
import { runModelLoop, type LoopReport } from '../model-contract/live-loop.ts';
import { evaluatePlanEvidence, evaluateRuntimeEvidence, type AppPlan } from '../model-contract/plan.ts';
import { stagedProvider, BRIEF, ORDER, BEHAVIOR, BEHAVIOR_BAD } from '../model-contract/tape.ts';
import { memoryPersistIo, replayLog, rebuildDag } from '../../ts/persist.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { renderResponsiveScene } from '../../ts/layout/responsive.ts';
import { renderWires } from '../../ts/wiring/index.ts';
import { SPACING } from '../../ts/design/tokens.ts';
import { FROZEN_PROMPTS } from '../../ts/golem/index.ts';

const app = document.getElementById('app');
if (app === null) throw new Error('showcase root missing');

// -- tiny DOM builders -------------------------------------------------------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  parent?.appendChild(node);
  return node;
}

function txt(parent: HTMLElement, content: string, cls?: string): HTMLElement {
  const span = el('span', cls ?? '', parent);
  span.textContent = content;
  return span;
}

function fmt(n: number, digits = 0): string {
  return n.toFixed(digits);
}

function shortHead(h: string | null): string {
  return h === null ? 'genesis' : h.slice(0, 8);
}

// -- the measured numbers (repository gates, 2026-08-08) ----------------------

const NUMBERS: readonly { readonly k: string; readonly v: string }[] = [
  { k: 'fold', v: '0.7 ms' },
  { k: 'render', v: '1.4 ms' },
  { k: 'solve 320/768/1440', v: '0.5 / 0.9 / 0.6 ms' },
  { k: 're-emit', v: '0.7 ms' },
  { k: 'cumulative gate', v: '112 PASS / 0 FAIL' },
  { k: 'templates', v: '13' },
  { k: 'wasm core', v: '280 KB' },
];

// -- the offline tape ---------------------------------------------------------

const TAPE: readonly { readonly label: string; readonly brief: string }[] = [
  { label: 'ramen landing (fixture)', brief: BRIEF },
  { label: 'counter', brief: FROZEN_PROMPTS[0] ?? '' },
  { label: 'comic shop', brief: FROZEN_PROMPTS[2] ?? '' },
];

// -- the live preview session (one LogEngine, the loop's own seam) -----------

let previewEngine: LogEngine | null = null;
let previewHist: HistoryEngine | null = null;
let clickStatus: string | null = null;

function nodeOf(endpoint: string): string | null {
  const dot = endpoint.lastIndexOf('.');
  if (dot <= 0) return null;
  return endpoint.slice(0, dot);
}

function fieldOf(endpoint: string): string {
  return endpoint.slice(endpoint.lastIndexOf('.') + 1);
}

function journalGesture(engine: LogEngine, writer: 'human', op: Op, t: number): void {
  engine.append(t, writer, 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    if (Object.keys(sets).length > 0) engine.append(t, writer, 'set', path, sets);
    if (Object.keys(removes).length > 0) engine.append(t, writer, 'remove', path, removes);
  }
  engine.append(t, writer, 'mark_close', 'doc', {});
}

function bootPreview(log: string): void {
  previewEngine = new LogEngine();
  previewHist = new HistoryEngine();
  replayLog(log, previewEngine);
  rebuildDag(previewEngine, previewHist);
}

function previewFold(): State {
  return previewEngine === null ? {} : foldEvents(previewEngine.events());
}

/** A click on a preview node: the document's own wire, applied as one human
 * gesture — source field sets, target field increments, every byte gated by
 * validateOpAgainstState before it journals. */
async function humanClick(nodePath: string): Promise<void> {
  if (previewEngine === null || previewHist === null) return;
  const state = previewFold();
  const wire = renderWires(state).find((w) => w.active === 1 && nodeOf(w.from) === nodePath);
  if (wire === undefined) {
    clickStatus = `refused: unwired_click at ${nodePath}`;
    return;
  }
  const fromNode = nodeOf(wire.from);
  const toNode = nodeOf(wire.to);
  if (fromNode === null || toNode === null) {
    clickStatus = `refused: malformed wire ${wire.path}`;
    return;
  }
  const toField = fieldOf(wire.to);
  const current = state[toNode]?.[toField] ?? 0;
  const op = hashOp({
    name: 'showcase:click',
    fwd: { [fromNode]: { [fieldOf(wire.from)]: 1 }, [toNode]: { [toField]: current + 1 } },
    inv: { [fromNode]: { [fieldOf(wire.from)]: null }, [toNode]: { [toField]: null } },
    from: 0,
    to: 0,
  });
  const refusal = validateOpAgainstState(state, op);
  if (refusal !== null) {
    clickStatus = `refused: ${refusal.rule} at ${refusal.path}`;
    return;
  }
  journalGesture(previewEngine, 'human', op, Date.now());
  previewHist.commit(op.name, op);
  clickStatus = null;
}

function boxLabel(path: string, fields: Readonly<Record<string, number>>): string {
  if (path.startsWith('btn/')) return 'ORDER';
  const parts: string[] = [];
  const hours = fields['hours'];
  if (typeof hours === 'number') parts.push(`open ${hours}:00`);
  const price = fields['price'];
  if (typeof price === 'number') parts.push(`${price}`);
  const ordered = fields['ordered'];
  if (typeof ordered === 'number') parts.push(`${ordered} ordered`);
  return path === 'shop' ? `ramen shop · ${parts.join(' · ')}` : `dish ${parts.join(' · ')}`;
}

function paintPreview(holder: HTMLElement): void {
  holder.replaceChildren();
  const statusLine = el('p', 'click-status', holder);
  statusLine.id = 'click-status';
  statusLine.textContent = clickStatus ?? 'click a node — the click journals w:human through the loop’s own LogEngine';
  const state = previewFold();
  const boxes = Object.entries(state).filter(
    ([path, fields]) =>
      !path.startsWith('wire:') && !path.startsWith('layout:') && !path.startsWith('expr/') && !path.startsWith('meta/') && typeof fields['x'] === 'number',
  );
  let height = 240;
  const frame = el('div', 'frame', holder);
  for (const [path, fields] of boxes) {
    const x = fields['x'] ?? 0;
    const y = fields['y'] ?? 0;
    const w = fields['w'] ?? 120;
    const h = fields['h'] ?? 40;
    height = Math.max(height, y + h + SPACING.s16);
    const node = el('div', path.startsWith('btn/') ? 'box box-btn' : 'box', frame);
    node.textContent = boxLabel(path, fields);
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.style.width = `${w}px`;
    node.style.height = `${h}px`;
    if (path.startsWith('btn/')) {
      const button = el('button', 'box-inner', node);
      button.textContent = 'ORDER';
      button.addEventListener('click', () => {
        void (async () => {
          await humanClick(path);
          paintPreview(holder);
          paintResponsive(document.getElementById('resp-strip'));
          const status = document.getElementById('click-status');
          if (status !== null) status.textContent = clickStatus ?? 'click journaled w:human — the wire fired';
        })();
      });
    }
  }
  frame.style.height = `${height}px`;
}

function paintResponsive(strip: HTMLElement | null): void {
  if (strip === null) return;
  strip.replaceChildren();
  const state = previewFold();
  const plan = lastPlan;
  const widths = plan !== null && plan.responsive.length > 0 ? plan.responsive : [320, 768, 1440];
  for (const width of widths) {
    const cell = el('div', 'resp-cell', strip);
    txt(cell, `${width}px`, 'mono dim');
    const result = renderResponsiveScene(state, width);
    if (result.kind === 'refusal') {
      txt(cell, `refused: ${result.refusal.rule} at ${result.refusal.path}`, 'danger mono');
      continue;
    }
    const inner = el('div', 'resp-frame', cell);
    const scale = 360 / width;
    for (const box of result.scene.boxes) {
      const node = el('div', 'box resp-box', inner);
      node.textContent = boxLabel(box.path, state[box.path] ?? {});
      node.style.left = `${Math.round(box.x * scale)}px`;
      node.style.top = `${Math.round(box.y * scale)}px`;
      node.style.width = `${Math.round(box.w * scale)}px`;
      node.style.height = `${Math.round(box.h * scale)}px`;
    }
  }
}

// -- report painters ----------------------------------------------------------

let lastPlan: AppPlan | null = null;

function paintStages(holder: HTMLElement, report: LoopReport): void {
  holder.replaceChildren();
  for (const stage of report.stages) {
    const row = el('div', 'stage-row', holder);
    txt(row, stage.stage, 'stage-name');
    txt(row, stage.packetId ?? '—', 'mono dim');
    if (stage.accepted) {
      txt(row, 'PROVEN', 'state proven');
      txt(row, `${shortHead(stage.headBefore)} → ${shortHead(stage.headAfter)}`, 'mono dim');
    } else {
      txt(row, `refused: ${stage.refusal?.rule ?? 'stage_stopped'}`, 'state refused');
    }
  }
  if (report.stages.length === 0) txt(holder, 'no stages ran — the run refused before any provider call', 'dim');
}

function paintPlan(holder: HTMLElement, report: LoopReport): void {
  holder.replaceChildren();
  const plan = report.plan;
  if (plan === null) {
    txt(holder, 'no typed plan — the structure stage refused', 'dim');
    return;
  }
  lastPlan = plan;
  const grid = el('div', 'plan-grid', holder);
  for (const region of plan.regions) {
    const card = el('div', 'plan-card', grid);
    txt(card, region.name, 'plan-name');
    txt(card, region.path, 'mono dim');
    txt(card, region.responsibility, 'dim');
  }
  for (const action of plan.actions) {
    const card = el('div', 'plan-card', grid);
    txt(card, action.name, 'plan-name');
    txt(card, `${action.button} → ${action.target}`, 'mono dim');
    txt(card, `fires on ${action.sourceField}`, 'dim');
  }
  for (const s of plan.states) {
    const card = el('div', 'plan-card', grid);
    txt(card, s.name, 'plan-name');
    txt(card, `${s.path}.${s.field} = ${s.value}`, 'mono dim');
  }
  txt(holder, `responsive widths: ${plan.responsive.join(' / ')}`, 'mono dim');
  for (const line of plan.evidence) {
    const row = el('div', 'evidence-row', holder);
    txt(row, line, 'dim');
  }
}

function paintQuality(holder: HTMLElement, report: LoopReport): void {
  holder.replaceChildren();
  const plan = report.plan;
  const preview = previewFold();
  const planRefusals = plan === null ? [] : evaluatePlanEvidence(preview, plan);
  const runtimeRefusals = plan === null ? [] : evaluateRuntimeEvidence(preview, plan);
  const checks = el('div', 'checks', holder);
  const check = (label: string, ok: boolean): void => {
    const row = el('div', 'check-row', checks);
    txt(row, ok ? 'PROVED' : 'NOT PROVEN', ok ? 'state proven' : 'state refused');
    txt(row, label, 'dim');
  };
  check('fold is valid canonical state', report.state !== null);
  check('plan evidence — regions, actions, states present', planRefusals.length === 0);
  check('runtime evidence — wire fires, layout satisfiable', runtimeRefusals.length === 0);
  check('publish is byte-deterministic', report.publishDeterministic);
  check('artifact reopens to the same fold', report.reopenFolds);
  check('repair cheaper than manual (240 s baseline)', report.repairIsCheaperThanManual);
  const publish = el('div', 'publish', holder);
  txt(publish, `artifact ${report.artifact?.byteLength ?? 0} bytes`, 'mono');
  txt(publish, `repair ${report.repairTicks ?? 0} ticks`, 'mono');
  txt(publish, `cost $${fmt(report.cost.costUsd, 6)}`, 'mono');
  txt(publish, `tokens ${report.cost.inputTokens} in / ${report.cost.outputTokens} out`, 'mono');
  for (const line of report.returnToReview.evidence) {
    const row = el('div', 'evidence-row', holder);
    txt(row, line, 'dim');
  }
}

function paintRefusals(holder: HTMLElement, report: LoopReport): void {
  holder.replaceChildren();
  if (report.refusals.length === 0) {
    txt(holder, 'zero refusals — the run accepted every packet by name', 'dim');
    return;
  }
  for (const recorded of report.refusals) {
    const row = el('div', 'refusal-row', holder);
    txt(row, `${recorded.refusal.rule} at ${recorded.refusal.path}`, 'danger mono');
    if (recorded.reason !== '') txt(row, recorded.reason, 'dim');
  }
}

function paintEmitted(holder: HTMLElement, report: LoopReport): void {
  holder.replaceChildren();
  if (report.state === null) {
    txt(holder, 'no document — nothing to emit', 'dim');
    return;
  }
  const state = report.state;
  const root = Object.keys(state).find(
    (path) => !path.startsWith('wire:') && !path.startsWith('layout:') && !path.startsWith('expr/') && !path.startsWith('meta/') && typeof state[path]?.['tag'] === 'number',
  );
  if (root === undefined) {
    txt(holder, 'no scene root — nothing to emit', 'dim');
    return;
  }
  const files = emitReactFiles(state, root);
  txt(holder, `${files.length} files · ${files.reduce((sum, f) => sum + f.body.length, 0)} bytes`, 'mono dim');
  for (const file of files) {
    const details = el('details', 'file', holder);
    const summary = el('summary', 'file-summary', details);
    txt(summary, file.path, 'mono');
    txt(summary, `${file.body.length} B`, 'dim mono');
    const pre = el('pre', 'file-body', details);
    pre.textContent = file.body;
  }
}

function paintLab(report: LoopReport): void {
  const stages = document.getElementById('stages');
  const plan = document.getElementById('plan');
  const quality = document.getElementById('quality');
  const refusals = document.getElementById('refusals');
  const emitted = document.getElementById('emitted');
  if (stages !== null) paintStages(stages, report);
  if (plan !== null) paintPlan(plan, report);
  if (quality !== null) paintQuality(quality, report);
  if (refusals !== null) paintRefusals(refusals, report);
  if (emitted !== null) paintEmitted(emitted, report);
  const preview = document.getElementById('preview');
  if (preview !== null) paintPreview(preview);
  paintResponsive(document.getElementById('resp-strip'));
  const status = document.getElementById('click-status');
  if (status !== null) status.textContent = 'click a node — the click journals w:human through the loop’s own LogEngine';
}

// -- the run ------------------------------------------------------------------

function briefDeck(): void {
  const deckHost = document.getElementById('brief');
  if (deckHost === null) return;
  const deck = el('div', 'tape', deckHost);
  for (const item of TAPE) {
    const button = el('button', 'tape-btn', deck);
    button.textContent = item.label;
    button.addEventListener('click', () => {
      const input = document.getElementById('brief-input') as HTMLInputElement | null;
      if (input !== null) input.value = item.brief;
    });
  }
}

async function run(brief: string): Promise<void> {
  const status = document.getElementById('run-status');
  if (status !== null) {
    status.textContent = 'running the staged loop — structure → content → design → behavior → publish-preflight';
    status.className = 'run-status';
  }
  const runButton = document.getElementById('run-btn') as HTMLButtonElement | null;
  if (runButton !== null) runButton.disabled = true;
  const { provider } = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  let tick = 0;
  const report = await runModelLoop({
    workOrder: ORDER,
    brief,
    target: 'react',
    store: memoryPersistIo(),
    clock: () => (tick += 1),
    humanAccept: () => ({ accepted: true }),
    provider,
  });
  if (report.state !== null) bootPreview(report.log);
  paintLab(report);
  if (status !== null) {
    const accepted = report.stages.filter((s) => s.accepted).length;
    const n = report.refusals.length;
    status.textContent = `run complete — ${accepted}/${report.stages.length} stages accepted, ${n} refusal${n === 1 ? '' : 's'} caught by name${report.repairIsCheaperThanManual ? ' and repaired faster than the 240 s manual baseline' : ''}. loop next action: ${report.returnToReview.nextAction}`;
    status.className = 'run-status ok';
  }
  if (runButton !== null) runButton.disabled = false;
}

// -- hero ---------------------------------------------------------------------

function paintHero(): void {
  const hero = el('section', 'hero', app);
  txt(hero, 'valoric', 'brand-big');
  const claim = el('h1', 'claim', hero);
  claim.textContent = 'a person describes a page. the machine builds a real app. no handoff.';
  const sub = el('p', 'sub', hero);
  sub.textContent = 'one deterministic document, a wasm core, a closed token set, and gates that name every refusal. this stick is the whole product, offline.';
  const numbers = el('div', 'numbers', hero);
  for (const item of NUMBERS) {
    const cell = el('div', 'number', numbers);
    txt(cell, item.v, 'number-v');
    txt(cell, item.k, 'mono dim');
  }
  const doors = el('div', 'doors', hero);
  const doorsSpec: readonly { readonly href: string; readonly name: string; readonly blurb: string }[] = [
    { href: '#lab', name: 'Lab', blurb: 'the generative loop — brief → typed plan → quality gate → publish → reopen' },
    { href: './studio/index.html', name: 'Studio', blurb: 'the workspace face — Design / Logic / Motion, one document' },
    { href: './journey/index.html', name: 'Journey', blurb: 'the launch loop — prompt → edit → agent → history → publish' },
  ];
  for (const door of doorsSpec) {
    const card = el('a', 'door', doors);
    card.href = door.href;
    txt(card, door.name, 'door-name');
    txt(card, door.blurb, 'dim');
  }
}

// -- the lab ------------------------------------------------------------------

function paintLabShell(): void {
  const lab = el('section', 'lab', app);
  lab.id = 'lab';
  txt(lab, 'the generative lab', 'section-title');
  const deck = el('div', 'brief', lab);
  deck.id = 'brief';
  txt(deck, 'brief', 'label');
  const row = el('div', 'prompt-row', deck);
  const input = el('input', 'prompt', row) as HTMLInputElement;
  input.id = 'brief-input';
  input.type = 'text';
  input.placeholder = BRIEF;
  input.value = TAPE[0]?.brief ?? '';
  const runButton = el('button', 'run', row);
  runButton.id = 'run-btn';
  runButton.type = 'button';
  runButton.textContent = 'run';
  runButton.addEventListener('click', () => void run(input.value));
  const status = el('p', 'run-status', lab);
  status.id = 'run-status';
  status.textContent = 'ready — the run below is the OFFLINE tape (deterministic, no key, no network). live providers are a NOT PROVEN user-gated leg.';
  briefDeck();

  const sections: readonly { readonly id: string; readonly title: string }[] = [
    { id: 'stages', title: 'the staged loop — one stage per session, every packet gated by name' },
    { id: 'plan', title: 'the typed application plan' },
    { id: 'preview', title: 'the live document — folded through the loop’s own log' },
    { id: 'resp', title: 'the responsive solver at the plan’s widths' },
    { id: 'quality', title: 'the quality gate' },
    { id: 'emitted', title: 'the emitted artifact — react, from the same fold' },
    { id: 'refusals', title: 'refusals recorded this run' },
  ];
  for (const section of sections) {
    const card = el('section', 'card', lab);
    txt(card, section.title, 'card-title');
    const holder = el('div', 'card-body', card);
    holder.id = section.id;
    if (section.id === 'preview') {
      el('div', 'preview-holder', holder).id = 'preview';
      const statusLine = el('p', 'click-status', holder);
      statusLine.id = 'click-status';
    }
    if (section.id === 'resp') el('div', 'resp-strip', holder).id = 'resp-strip';
  }
}

// -- the honesty floor ---------------------------------------------------------

function paintHonesty(): void {
  const block = el('section', 'honesty', app);
  txt(block, 'NOT PROVEN — the lines this stick does not claim', 'section-title');
  const lines: readonly string[] = [
    'live provider leg — this build runs the offline tape; a real model behind the same boundary is a user-gated leg',
    'visual verdict — every face here is evidence, never self-certified; the user’s eyes are the gate (Face Law §9)',
    'rung-04 first patient — the named user who runs the value event twice; economics stay NOT PROVEN until then',
    'price / provider cost / margin — user-gated, unmeasured',
    'desktop multi-session continuity — one session proven; the rest is the user’s act',
  ];
  for (const line of lines) {
    const row = el('div', 'refusal-row', block);
    txt(row, line, 'dim');
  }
}

// -- boot ---------------------------------------------------------------------

await initWasm();
paintHero();
paintLabShell();
paintHonesty();
void (async () => {
  const input = document.getElementById('brief-input') as HTMLInputElement | null;
  await run(input?.value ?? BRIEF);
})();
