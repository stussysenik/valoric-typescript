//! The generative side panel (Aspect, VISION.md §11.2). A prompt in, a typed
//! proposal out: the model's op is validated by the same grammar gate a human's
//! edit faces, a refusal is shown by name and the document is byte-neutral, and
//! Accept/Reject land or discard the op. The dock is dumb — it renders a view
//! and fires api calls; the shell owns the document and the proposal state.

import type { Op, State } from '../canvas/binding.ts';
import type { Refusal } from '../golem/index.ts';
import { FROZEN_PROMPTS } from '../golem/index.ts';

/** What the dock shows. Owned by the shell; the dock only renders it. */
export type AspectView =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running'; readonly prompt: string }
  | { readonly kind: 'proposal'; readonly prompt: string; readonly op: Op; readonly current: State }
  | { readonly kind: 'refusal'; readonly prompt: string; readonly refusal: Refusal }
  | { readonly kind: 'error'; readonly prompt: string; readonly message: string };

export interface AspectApi {
  propose(prompt: string): void;
  accept(op: Op): void;
  reject(): void;
}

export interface AspectDock {
  readonly el: HTMLElement;
  /** Re-render the dock from the given view. Called by the shell whenever the
   * view changes AND on every page rebuild (the dock is rebuilt per page). */
  render(view: AspectView): void;
}

function el(tag: string, cls: string = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

/** One diff row: `path.field` with the current value and the proposed value.
 * A null proposal is a deletion; a missing current value is an addition. */
function diffRow(path: string, field: string, current: State, proposed: number | null): HTMLElement {
  const row = el('div', 'aspect-row');
  const label = el('span', 'aspect-path');
  label.textContent = `${path}.${field}`;
  const from = el('span', 'aspect-from');
  from.textContent = current[path]?.[field] === undefined ? '—' : String(current[path]?.[field]);
  const arrow = el('span', 'aspect-arrow');
  arrow.textContent = '→';
  const to = el('span', 'aspect-to');
  to.textContent = proposed === null ? 'delete' : String(proposed);
  row.appendChild(label);
  row.appendChild(from);
  row.appendChild(arrow);
  row.appendChild(to);
  return row;
}

function statusWord(view: AspectView): string {
  switch (view.kind) {
    case 'idle': return 'idle';
    case 'running': return 'thinking';
    case 'proposal': return 'proposal';
    case 'refusal': return 'refused';
    case 'error': return 'error';
  }
}

export function createAspectDock(api: AspectApi): AspectDock {
  const dock = el('aside', 'aspect-dock');
  dock.setAttribute('aria-label', 'Golem');

  const head = el('div', 'aspect-head');
  const title = el('span', 'aspect-title');
  title.textContent = 'Golem';
  const status = el('span', 'aspect-status');
  head.appendChild(title);
  head.appendChild(status);
  dock.appendChild(head);

  const input = el('textarea', 'aspect-input') as HTMLTextAreaElement;
  input.name = 'aspect-prompt';
  input.placeholder = 'Describe the app…';
  input.rows = 3;
  dock.appendChild(input);

  const proposeBtn = el('button', 'ctl aspect-propose') as HTMLButtonElement;
  proposeBtn.textContent = 'Propose';
  dock.appendChild(proposeBtn);

  const chips = el('div', 'aspect-chips');
  for (const prompt of FROZEN_PROMPTS) {
    const chip = el('button', 'ctl aspect-chip') as HTMLButtonElement;
    chip.textContent = prompt;
    on(chip, 'click', () => {
      input.value = prompt;
      proposeFrom(input, proposeBtn);
    });
    chips.appendChild(chip);
  }
  dock.appendChild(chips);

  const body = el('div', 'aspect-body');
  dock.appendChild(body);

  const proposeFrom = (src: HTMLTextAreaElement, btn: HTMLButtonElement): void => {
    const prompt = src.value.trim();
    if (prompt === '') return;
    btn.disabled = true;
    api.propose(prompt);
  };

  on(proposeBtn, 'click', () => proposeFrom(input, proposeBtn));

  const render = (view: AspectView): void => {
    status.textContent = statusWord(view);
    status.className = `aspect-status ${view.kind}`;
    dock.classList.toggle('busy', view.kind === 'running');

    if (view.kind === 'running') {
      input.disabled = true;
      proposeBtn.disabled = true;
    } else {
      if (view.kind !== 'idle') input.value = view.prompt;
      input.disabled = false;
      proposeBtn.disabled = false;
    }

    body.innerHTML = '';
    switch (view.kind) {
      case 'idle': {
        const empty = el('div', 'aspect-empty');
        empty.textContent = 'A model proposes; the grammar disposes.';
        body.appendChild(empty);
        break;
      }
      case 'running': {
        const thinking = el('div', 'aspect-empty');
        thinking.textContent = 'Proposing…';
        body.appendChild(thinking);
        break;
      }
      case 'proposal': {
        const intro = el('div', 'aspect-intro');
        intro.textContent = `Proposal: ${view.prompt}`;
        body.appendChild(intro);
        for (const [path, fields] of Object.entries(view.op.fwd)) {
          for (const [field, value] of Object.entries(fields)) {
            body.appendChild(diffRow(path, field, view.current, value));
          }
        }
        const actions = el('div', 'aspect-actions');
        const acceptBtn = el('button', 'ctl aspect-accept') as HTMLButtonElement;
        acceptBtn.textContent = 'Accept';
        on(acceptBtn, 'click', () => api.accept(view.op));
        const rejectBtn = el('button', 'ctl aspect-reject') as HTMLButtonElement;
        rejectBtn.textContent = 'Reject';
        on(rejectBtn, 'click', () => api.reject());
        actions.appendChild(acceptBtn);
        actions.appendChild(rejectBtn);
        body.appendChild(actions);
        break;
      }
      case 'refusal': {
        const refusal = el('div', 'aspect-refusal');
        const rule = el('div', 'aspect-refusal-rule');
        rule.textContent = view.refusal.rule;
        const path = el('div', 'aspect-refusal-path');
        path.textContent = view.refusal.path;
        refusal.appendChild(rule);
        refusal.appendChild(path);
        body.appendChild(refusal);
        break;
      }
      case 'error': {
        const err = el('div', 'aspect-error');
        err.textContent = view.message;
        body.appendChild(err);
        break;
      }
    }
  };

  return { el: dock, render };
}

function on(element: HTMLElement, event: string, handler: EventListener): void {
  element.addEventListener(event, handler);
}
