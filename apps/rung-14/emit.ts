//! apps/rung-14/emit.ts — the venue-14 build emit (node-side). Builds the
//! venue document from the frozen STEP fixture, folds, gates, and emits the
//! host page from the canonical log — every byte derived from the document,
//! deterministically. The viewport's visual verdict stays NOT PROVEN.

import { LogEngine, foldEvents, initWasm } from '../../ts/canvas/binding.ts';
import { ROOT, STEP_FIXTURE, gateGeometry, journalImport } from './document.ts';
import { parseStep } from './import.ts';
import { buildHostPage } from './host.ts';
import { mkdirSync, writeFileSync } from 'node:fs';

await initWasm();

const result = parseStep(STEP_FIXTURE);
if (!result.ok) {
  console.error(`refused: ${result.refusal.rule} at ${result.refusal.path}`);
  process.exit(1);
}
const engine = new LogEngine();
journalImport(engine, 1000, result.writes);
const log = engine.events();
engine.free();

const state = foldEvents(log);
const gate = gateGeometry(state);
if (gate !== null) {
  console.error(`refused: ${gate.rule} at ${gate.path}`);
  process.exit(1);
}

mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', buildHostPage(log));
writeFileSync('dist/data.json', JSON.stringify({ log }));
console.log(`emitted the venue document (${log.trimEnd().split('\n').length} events, root ${ROOT})`);
