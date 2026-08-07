//! apps/rung-01/emit.ts — the build's emit step: fold the landing document,
//! gate it, and write the emitted React tree to emitted/. Build-time only.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { LANDING, buildLandingLog } from './document.ts';

await initWasm();
const state = foldEvents(buildLandingLog());
const refusal = validateState(state);
if (refusal !== null) {
  throw new Error(`rung-01 document folds invalid: ${refusal.path}: ${refusal.rule}`);
}
const outDir = new URL('./emitted/', import.meta.url);
for (const file of emitReactFiles(state, LANDING.root)) {
  const abs = new URL(file.path, outDir);
  mkdirSync(dirname(abs.pathname), { recursive: true });
  writeFileSync(abs.pathname, file.body);
}
console.log(`emitted ${emitReactFiles(state, LANDING.root).length} files to emitted/`);
