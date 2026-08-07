//! The history surface (product-horizon: "Finish the professional workbench
//! face"). One clear dominant action — Undo — beside the active branch: every
//! commit as [label · op name], oldest first, with the current head marked.
//! Clicking a head inspects it: the dock shows that head's folded state
//! through the wasm read seam (`HistoryEngine::state_at`), which never moves
//! the DAG. The dock is dumb — it renders a view and fires api calls; the
//! shell owns the document and the DAG.

import type { State } from '../canvas/binding.ts';

/** What the dock shows. Owned by the shell; the dock only renders it. */
export type HistoryView =
  | {
      readonly kind: 'history';
      /** One commit per entry: [version id, commit label, op name]. */
      readonly branch: readonly (readonly [string, string, string])[];
      readonly canUndo: boolean;
      readonly canRedo: boolean;
      /** The inspected head's version id, when a prior head is selected. */
      readonly inspecting: string | null;
      readonly inspected: State | null;
    }
  | { readonly kind: 'empty' };

export interface HistoryApi {
  undo(): void;
  redo(): void;
  inspect(version: string): void;
}

export interface HistoryDock {
  readonly el: HTMLElement;
  render(view: HistoryView): void;
}

function el(tag: string, cls: string = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

function btnEl(cls: string, label: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  return b;
}

/** The dominant action of the surface: one Undo control, enabled by the DAG. */
function primaryUndo(api: HistoryApi, canUndo: boolean): HTMLButtonElement {
  const undo = btnEl('history-undo', 'Undo');
  undo.setAttribute('aria-label', 'Undo');
  undo.disabled = !canUndo;
  undo.addEventListener('click', () => api.undo());
  return undo;
}

/** One commit row. A selected (inspecting) row is marked, not renamed. */
function commitRow(
  entry: readonly [string, string, string],
  inspecting: boolean,
  api: HistoryApi,
): HTMLButtonElement {
  const [version, label, opName] = entry;
  const row = btnEl(`history-row${inspecting ? ' inspecting' : ''}`, '');
  row.title = opName;
  const name = el('span', 'history-label');
  name.textContent = label || opName;
  const op = el('span', 'history-op');
  op.textContent = opName;
  row.appendChild(name);
  row.appendChild(op);
  row.addEventListener('click', () => api.inspect(version));
  return row;
}

/** The inspected head's state, as short plain-language lines. */
function inspectedLines(state: State): string[] {
  const lines: string[] = [];
  for (const [path, fields] of Object.entries(state)) {
    const parts = Object.entries(fields).map(([k, v]) => `${k}=${v}`);
    lines.push(`${path} · ${parts.join(' ')}`);
  }
  return lines.length > 0 ? lines : ['(empty document)'];
}

export function createHistoryDock(api: HistoryApi): HistoryDock {
  const dock = el('aside', 'history-dock');
  dock.setAttribute('aria-label', 'History');

  const head = el('div', 'history-head');
  const title = el('span', 'history-title');
  title.textContent = 'History';
  head.appendChild(title);
  dock.appendChild(head);

  const actions = el('div', 'history-actions');
  const redo = btnEl('history-redo', 'Redo');
  redo.setAttribute('aria-label', 'Redo');
  redo.addEventListener('click', () => api.redo());
  actions.appendChild(redo);
  head.appendChild(actions);

  const list = el('div', 'history-list');
  dock.appendChild(list);

  const inspector = el('div', 'history-inspector');
  inspector.hidden = true;
  const inspectorTitle = el('div', 'history-inspector-title');
  inspector.appendChild(inspectorTitle);
  const inspectorBody = el('div', 'history-inspector-body');
  inspector.appendChild(inspectorBody);
  dock.appendChild(inspector);

  const empty = el('div', 'history-empty');
  empty.textContent = 'No commits yet — make an edit.';
  dock.appendChild(empty);

  const render = (view: HistoryView): void => {
    if (view.kind === 'empty') {
      list.replaceChildren();
      inspector.hidden = true;
      empty.hidden = false;
      head.replaceChildren(title, el('span', ''));
      return;
    }

    const { branch, canUndo, canRedo, inspecting, inspected } = view;
    empty.hidden = true;
    head.replaceChildren(title, actions);

    // Undo is the dominant action: first control, always present, armed by the DAG.
    actions.replaceChildren(primaryUndo(api, canUndo), redo);
    redo.disabled = !canRedo;

    list.replaceChildren(
      ...branch.map((entry) =>
        commitRow(entry, inspecting === entry[0], api),
      ),
    );

    if (inspecting !== null && inspected !== null) {
      inspector.hidden = false;
      inspectorTitle.textContent = 'Inspecting prior head';
      inspectorBody.replaceChildren(
        ...inspectedLines(inspected).map((line) => {
          const p = el('div', 'history-inspected-line');
          p.textContent = line;
          return p;
        }),
      );
    } else {
      inspector.hidden = true;
    }
  };

  return { el: dock, render };
}
