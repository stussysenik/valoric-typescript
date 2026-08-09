import { initWasm, LogEngine, foldEvents } from '../../ts/canvas/binding.ts';
import { importSource, planSource, type ProjectionPlan } from '../../ts/adapters/registry.ts';

type SupportedSource = 'react' | 'svelte' | 'vue' | 'tokens';

interface IntakeFile { readonly file: File; readonly source: SupportedSource; readonly text: string; }

const root = document.getElementById('intake');
if (root === null) throw new Error('intake_root_missing');

const log = new LogEngine();
let selected: IntakeFile | null = null;
let plan: ProjectionPlan | null = null;
let accepted = false;

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function sourceFor(name: string): SupportedSource | null {
  if (name.endsWith('.tsx') || name.endsWith('.jsx')) return 'react';
  if (name.endsWith('.svelte')) return 'svelte';
  if (name.endsWith('.vue')) return 'vue';
  if (name.endsWith('.json')) return 'tokens';
  return null;
}

function render(): void {
  root.replaceChildren();
  const header = node('header', 'intake-header');
  const heading = node('div');
  const eyebrow = node('div', 'eyebrow');
  eyebrow.textContent = 'Valoric / source intake';
  const title = node('h1');
  title.textContent = selected?.file.name ?? 'Choose a source to begin';
  heading.append(eyebrow, title);
  const status = node('div', `status${plan && plan.refusals.length > 0 ? ' refused' : ''}`);
  status.textContent = plan === null ? 'WAITING FOR SOURCE' : plan.refusals.length > 0 ? `${plan.refusals.length} REFUSAL(S)` : accepted ? 'APPENDED TO JOURNAL' : 'PLAN READY';
  header.append(heading, status);

  const body = node('div', 'intake-body');
  const rail = node('aside', 'source-rail');
  const label = node('div', 'label');
  label.textContent = 'Source';
  const copy = node('p');
  copy.textContent = 'Select a local file or folder. Nothing enters the journal until the plan is accepted.';
  const pickers = node('div', 'pickers');
  pickers.append(filePicker('Choose file', false), filePicker('Choose folder', true));
  const files = node('div', 'file-list');
  if (selected) {
    const row = node('div', 'file-row');
    row.textContent = `${selected.source} / ${selected.file.name}`;
    files.append(row);
  }
  rail.append(label, copy, pickers, files);

  const content = node('section', 'plan');
  const top = node('div', 'plan-top');
  const summary = node('div');
  const summaryLabel = node('div', 'label');
  summaryLabel.textContent = 'Projection plan';
  const summaryCopy = node('p');
  summaryCopy.textContent = plan ? `${plan.events.length} document writes / ${plan.refusals.length} named refusals` : 'Preview the typed document writes before append.';
  summary.append(summaryLabel, summaryCopy);
  const accept = node('button', 'primary');
  accept.textContent = 'Accept into journal';
  accept.disabled = plan === null || plan.refusals.length > 0 || accepted;
  accept.addEventListener('click', acceptPlan);
  top.append(summary, accept);
  content.append(top, projectionMap(), report());
  body.append(rail, content);
  root.append(header, body);
}

function filePicker(labelText: string, directory: boolean): HTMLLabelElement {
  const label = node('label', 'file-button');
  label.textContent = labelText;
  const input = node('input');
  input.type = 'file';
  if (directory) input.setAttribute('webkitdirectory', '');
  input.addEventListener('change', () => choose(input.files));
  label.append(input);
  return label;
}

async function choose(files: FileList | null): Promise<void> {
  const file = files ? Array.from(files).find((candidate) => sourceFor(candidate.name) !== null) : undefined;
  if (file === undefined) return;
  const source = sourceFor(file.name);
  if (source === null) return;
  const text = await file.text();
  selected = { file, source, text };
  plan = planSource(source, text, `${source}/root`);
  accepted = false;
  render();
}

function acceptPlan(): void {
  if (selected === null || plan === null || plan.refusals.length > 0) return;
  importSource((kind, path, fields) => log.append(Date.now(), 'import', kind, path, fields), selected.source, selected.text, `${selected.source}/root`);
  accepted = true;
  render();
}

function projectionMap(): HTMLElement {
  const map = node('div', 'projection-map');
  const state = foldEvents(log.events());
  const count = Object.keys(state).length;
  for (const [name, detail] of [['Design', 'canvas'], ['Logic', 'graph'], ['Motion', 'timeline'], ['AI', 'proposal'], ['Preview', 'runtime']] as const) {
    const card = node('article', 'projection');
    const label = node('div', 'label');
    label.textContent = name;
    const title = node('strong');
    title.textContent = detail;
    const copy = node('span');
    copy.textContent = `${count} folded node${count === 1 ? '' : 's'}`;
    card.append(label, title, copy);
    map.append(card);
  }
  return map;
}

function report(): HTMLElement {
  const wrap = node('div', 'report');
  const planPanel = node('section', 'report-panel');
  const planTitle = node('h2');
  planTitle.textContent = 'Typed writes';
  const planBody = node('pre');
  planBody.textContent = plan ? JSON.stringify(plan.events, null, 2) : 'No source selected.';
  planPanel.append(planTitle, planBody);
  const refusalPanel = node('section', 'report-panel');
  const refusalTitle = node('h2');
  refusalTitle.textContent = 'Refusal report';
  const refusalBody = node('pre');
  refusalBody.textContent = plan ? JSON.stringify(plan.refusals, null, 2) : 'No refusals yet.';
  refusalPanel.append(refusalTitle, refusalBody);
  wrap.append(planPanel, refusalPanel);
  return wrap;
}

await initWasm();
render();
