//! apps/rung-13/main.tsx — the venue-13 host bundle (the served page). The
//! ONLY fold on the page is the core's (initWasm -> foldEvents); the surface
//! is a renderer and a journaler. An agent act journals the intent's declared
//! edits as ONE typed gesture through the standard writer (LogEngine.append,
//! `w:"golem"`, the v0.1.0 format); the host re-folds and the surface redraws
//! from the folded state. No second model of the document exists in this
//! bundle (venue13_second_model refused by construction).

import { initWasm, foldEvents, LogEngine, type State } from '../../ts/canvas/binding.ts';
import { replayLog } from '../../ts/persist.ts';
import type { EmittedIntent } from './surface.ts';

declare const LOG: string;
declare const SURFACE: { readonly intents: readonly EmittedIntent[] };

function argLines(intent: EmittedIntent): string {
  return intent.args.map((a) => `${a.name} @ ${a.path} = ${a.value}`).join(', ');
}

function resultLines(intent: EmittedIntent): string {
  return intent.result
    .map((r) => `${r.path} { ${Object.entries(r.edits).map(([k, v]) => `${k}: ${v}`).join(', ')} }`)
    .join('; ');
}

function render(state: State, selected: string | null, readout: string, refusal: string): void {
  const list = document.getElementById('intents');
  const readoutEl = document.getElementById('readout');
  const refusalEl = document.getElementById('refusal');
  if (readoutEl !== null) readoutEl.textContent = readout;
  if (refusalEl !== null) refusalEl.textContent = refusal;
  if (list === null) return;
  list.replaceChildren();
  for (const intent of SURFACE.intents) {
    const row = document.createElement('li');
    const head = document.createElement('h3');
    head.textContent = `intent ${intent.slug} — ${intent.action} (${intent.target})`;
    const args = document.createElement('div');
    args.innerHTML = `<code>args:</code> ${argLines(intent)}`;
    const result = document.createElement('div');
    result.innerHTML = `<code>result:</code> ${resultLines(intent)}`;
    row.appendChild(head);
    row.appendChild(args);
    row.appendChild(result);
    if (selected === intent.slug) row.style.borderColor = '#3b82f6';
    list.appendChild(row);
  }
}

async function main(): Promise<void> {
  await initWasm();
  const engine = new LogEngine();
  replayLog(LOG, engine);
  let selected: string | null = null;
  let readout = 'no act yet';
  let refusal = '';

  const refresh = (): void => render(foldEvents(engine.events()), selected, readout, refusal);

  const act = document.getElementById('act');
  if (act !== null) {
    act.addEventListener('click', () => {
      if (selected === null) {
        refusal = 'refused: venue13_intent_not_document_data — no intent selected (the click chose none)';
        refresh();
        return;
      }
      const intent = SURFACE.intents.find((i) => i.slug === selected);
      if (intent === undefined) return;
      const current = foldEvents(engine.events());
      const t = Math.max(0, Math.round(performance.now()));
      engine.append(t, 'golem', 'mark_open', 'doc', {});
      for (const edit of intent.result) {
        const fields: Record<string, number> = {};
        for (const [field, value] of Object.entries(edit.edits)) fields[field] = value;
        engine.append(t, 'golem', 'set', edit.path, fields);
      }
      engine.append(t, 'golem', 'mark_close', 'doc', {});
      const next = foldEvents(engine.events());
      readout = `act ${intent.slug}: ${editSummary(intent, current)}`;
      refusal = '';
      refresh();
      void next;
    });
  }

  const list = document.getElementById('intents');
  if (list !== null) {
    list.addEventListener('click', (event) => {
      const row = (event.target as HTMLElement).closest('li');
      if (row === null) return;
      const head = row.querySelector('h3');
      if (head === null) return;
      selected = head.textContent!.replace(/^intent /, '').split(' ')[0]!;
      refresh();
    });
  }

  (window as unknown as Record<string, unknown>)['__venue13'] = {
    log: (): string => engine.events(),
    state: (): State => foldEvents(engine.events()),
    surface: SURFACE,
  };
  refresh();
}

function editSummary(intent: EmittedIntent, before: State): string {
  return intent.result
    .map((r) => {
      const prior = before[r.path] ?? {};
      return `${r.path}: { ${Object.entries(r.edits).map(([k, v]) => `${k} ${prior[k] ?? '∅'} -> ${v}`).join(', ')} }`;
    })
    .join('; ');
}

void main();
