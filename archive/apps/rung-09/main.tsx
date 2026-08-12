//! apps/rung-09/main.tsx — the rung-09 host bundle (the served constraint
//! face). The ONLY solve on the page is the cold solver's: initWasm ->
//! foldEvents -> solveLayout at the projection width; the face renders the
//! solved boxes and never holds a hidden layout tree. Three projections
//! (phone/tablet/desktop, T14) render from ONE document — a "responsive
//! pass" would be a second drawing of the document, refused. The visual
//! verdict is the user's (Face Law §9).

import { initWasm, foldEvents, LogEngine, type State } from '../../ts/canvas/binding.ts';
import { solveLayout, type SolvedBox } from '../../ts/layout/solver.ts';
import { WIDTHS, buildFormDocument } from './document.ts';

function projectionRows(boxes: readonly SolvedBox[]): string {
  return boxes
    .map(
      (b) =>
        `<div class="row"><span class="path">${b.path}</span>` +
        `<span class="geom">x ${b.x} y ${b.y} w ${b.w} h ${b.h}</span></div>`,
    )
    .join('');
}

async function main(): Promise<void> {
  await initWasm();
  const engine = new LogEngine();
  buildFormDocument(engine, 1);
  const state: State = foldEvents(engine.events());
  engine.free();
  const mount = document.getElementById('projections');
  if (mount === null) return;
  for (const [name, width] of Object.entries(WIDTHS)) {
    const solved = solveLayout(state, width);
    if (solved.kind === 'refusal') {
      mount.insertAdjacentHTML('beforeend', `<h2>${name} (${width}px)</h2><p>refused: ${solved.refusal.rule} at ${solved.refusal.path}</p>`);
      continue;
    }
    mount.insertAdjacentHTML(
      'beforeend',
      `<h2>${name} (${width}px)</h2><div class="sheet" style="width:${width}px">${projectionRows(solved.boxes)}</div>`,
    );
  }
}

void main();
