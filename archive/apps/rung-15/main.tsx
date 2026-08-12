//! apps/rung-15/main.tsx — the venue-15 workbench bundle (the served venue
//! page). The ONLY fold on the page is the core's (initWasm -> foldEvents);
//! the workbench reads the storefront from the fold, journals price edits
//! through the standard writer, and publishes the rendered site through the
//! rung-10 pack seam — the artifact is the preview, not a second drawing of
//! it. No second model of the document exists in this bundle
//! (venue15_second_model refused by construction).

import { initWasm, foldEvents, LogEngine, type State } from '../../ts/canvas/binding.ts';
import { replayLog } from '../../ts/persist.ts';
import { createPublishArtifact } from '../../ts/publish.ts';
import { ROOT } from './document.ts';
import { emitStorefrontSite } from './emit.ts';

declare const LOG: string;

function render(state: State): void {
  const list = document.getElementById('catalog') as HTMLElement | null;
  if (list === null) return;
  list.textContent = '';
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith(`${ROOT}/product/`)) continue;
    const node = state[path]!;
    const card = document.createElement('article');
    const name = document.createElement('h3');
    name.textContent = `Product ${path.split('/').at(-1)}`;
    const price = document.createElement('p');
    price.textContent = `$${((node['price'] ?? 0) / 100).toFixed(2)}`;
    const stock = document.createElement('p');
    stock.textContent = `${node['stock'] ?? 0} in stock`;
    card.append(name, price, stock);
    list.append(card);
  }
  const readout = document.getElementById('readout');
  if (readout !== null) {
    readout.textContent = `folded ${Object.keys(state).length} nodes from ${state[ROOT] !== undefined ? 'the canonical log' : 'nothing'}`;
  }
}

async function main(): Promise<void> {
  await initWasm();
  const engine = new LogEngine();
  replayLog(LOG, engine);
  const refresh = (): void => render(foldEvents(engine.events()));

  const publishBtn = document.getElementById('publish') as HTMLButtonElement | null;
  if (publishBtn !== null) {
    publishBtn.addEventListener('click', () => {
      const state = foldEvents(engine.events());
      const site = emitStorefrontSite(state);
      const artifact = createPublishArtifact({
        projectId: 'venue15',
        target: 'commerce',
        log: engine.events(),
        assets: { 'index.html': new TextEncoder().encode(site) },
        preview: state,
      });
      const out = document.getElementById('publish-out');
      if (out !== null) {
        out.textContent = `published ${artifact.byteLength} bytes — the artifact is the preview, not a second drawing of it`;
      }
    });
  }

  (window as unknown as Record<string, unknown>)['__rung15'] = {
    log: (): string => engine.events(),
    state: (): State => foldEvents(engine.events()),
  };
  refresh();
}

void main();
