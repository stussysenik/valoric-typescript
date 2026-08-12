//! apps/rung-06/emit.ts — the build's emit step: fold the one document,
//! gate it, and write the three emitted trees (react + svelte + vue) to
//! emitted/. Each target is a pure projection of the same folded state —
//! identical state → identical bytes, all three targets, one document
//! (openspec/changes/rung-06, spec §2). Runs under node (build-time only);
//! the browser bundles never import it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { registry } from '../../ts/adapters/registry.ts';
import { ROOT, buildMultiSurfaceLog } from './document.ts';

await initWasm();
const state = foldEvents(buildMultiSurfaceLog());
const refusal = validateState(state);
if (refusal !== null) {
  throw new Error(`rung-06 document folds invalid: ${refusal.path}: ${refusal.rule}`);
}

const outDir = new URL('./emitted/', import.meta.url);
for (const id of ['react', 'svelte', 'vue'] as const) {
  const entry = registry.find((e) => e.id === id);
  if (entry?.emit === undefined) {
    throw new Error(`rung-06 needs an implemented ${id} emitter — registry contract broken`);
  }
  for (const file of entry.emit(state, ROOT)) {
    const abs = new URL(file.path, outDir);
    mkdirSync(dirname(abs.pathname), { recursive: true });
    writeFileSync(abs.pathname, file.body);
  }
  console.log(`emitted ${id}: ${entry.emit(state, ROOT).length} files`);
}
