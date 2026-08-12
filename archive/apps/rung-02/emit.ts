//! apps/rung-02/emit.ts — the build's emit step: fold the counter-card
//! document, gate it, and write the emitted React tree to emitted/.
//! Runs under node (build-time only); the browser bundle never imports it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { DOC, buildCounterLog } from './document.ts';

await initWasm();
const state = foldEvents(buildCounterLog());
const refusal = validateState(state);
if (refusal !== null) {
  throw new Error(`rung-02 document folds invalid: ${refusal.path}: ${refusal.rule}`);
}
const outDir = new URL('./emitted/', import.meta.url);
for (const file of emitReactFiles(state, DOC.root)) {
  const abs = new URL(file.path, outDir);
  mkdirSync(dirname(abs.pathname), { recursive: true });
  writeFileSync(abs.pathname, file.body);
}
console.log(`emitted ${emitReactFiles(state, DOC.root).length} files to emitted/`);
