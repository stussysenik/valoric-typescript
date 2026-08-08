//! apps/rung-13/emit.ts — the venue-13 build emit (node-side). Builds the
//! venue fixture on a fresh engine, folds, gates the surface, and emits the
//! intent metadata (the data the OS speaks — deterministic, a projection of
//! the folded state), plus the host page from the canonical log — every byte
//! derived from the document, deterministically. The metadata artifact ships
//! beside the host as `dist/intents.json`; a real OS intent invocation and
//! the visual verdict stay NOT PROVEN.

import { LogEngine, foldEvents, initWasm } from '../../ts/canvas/binding.ts';
import { buildIntentDocument, ROOT } from './document.ts';
import { gateIntentDocument, emitIntentSurface } from './surface.ts';
import { buildHostPage } from './host.ts';
import { mkdirSync, writeFileSync } from 'node:fs';

await initWasm();

const engine = new LogEngine();
buildIntentDocument(engine, 1000);
const log = engine.events();
engine.free();

const state = foldEvents(log);
const gate = gateIntentDocument(state);
if (gate !== null) {
  console.error(`refused: ${gate.rule} at ${gate.path}`);
  process.exit(1);
}
const surface = emitIntentSurface(state);

mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', buildHostPage(log, surface));
writeFileSync('dist/data.json', JSON.stringify({ log }));
writeFileSync('dist/intents.json', JSON.stringify(surface, null, 2));
console.log(`emitted ${surface.intents.length} intents (venue: ${ROOT}), host page with ${log.trimEnd().split('\n').length} events`);
