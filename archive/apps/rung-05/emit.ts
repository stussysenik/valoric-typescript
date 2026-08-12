//! apps/rung-05/emit.ts — the build's emit step: fold the list document,
//! gate it, and write the emitted React tree to emitted/. The emitted tree
//! is a pure projection of the folded state (identical state → identical
//! bytes); the emitted APP (main.tsx) imports the rung's runtime module as
//! its store — rows and status render from the runtime's reads, never a
//! UI-local shadow list. Runs under node (build-time only); the browser
//! bundle never imports it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { ROOT, buildListLog } from './document.ts';

await initWasm();
const state = foldEvents(buildListLog());
const refusal = validateState(state);
if (refusal !== null) {
  throw new Error(`rung-05 document folds invalid: ${refusal.path}: ${refusal.rule}`);
}
const outDir = new URL('./emitted/', import.meta.url);
for (const file of emitReactFiles(state, ROOT)) {
  const abs = new URL(file.path, outDir);
  mkdirSync(dirname(abs.pathname), { recursive: true });
  writeFileSync(abs.pathname, file.body);
}
console.log(`emitted ${emitReactFiles(state, ROOT).length} files to emitted/`);
