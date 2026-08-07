//! apps/rung-08/emit.ts — the build's emit step: run the propose/accept
//! loop (frozen tape, deterministic under node), gate the folded state, and
//! write the emitted React tree to emitted/. The emitted tree is a pure
//! projection of the folded state (identical state → identical bytes);
//! the emitted APP (main.tsx) imports the rung's runtime module as its
//! store — the count renders from the runtime's reads, never a UI-local
//! shadow. Runs under node (build-time only); the browser bundle never
//! imports it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { initWasm, foldEvents, LogEngine } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { ROOT, acceptProposal, proposeApp } from './document.ts';

await initWasm();
const outcome = await proposeApp('a counter with one button that adds one');
if (!outcome.accepted || outcome.op === null || outcome.refusal !== null) {
  throw new Error(`rung-08 propose refused: ${outcome.refusal?.rule ?? 'no op'}`);
}
const engine = new LogEngine();
acceptProposal(engine, outcome.op, 1);
const state = foldEvents(engine.events());
const refusal = validateState(state);
if (refusal !== null) {
  throw new Error(`rung-08 document folds invalid: ${refusal.path}: ${refusal.rule}`);
}
const outDir = new URL('./emitted/', import.meta.url);
for (const file of emitReactFiles(state, ROOT)) {
  const abs = new URL(file.path, outDir);
  mkdirSync(dirname(abs.pathname), { recursive: true });
  writeFileSync(abs.pathname, file.body);
}
engine.free();
console.log(`emitted ${emitReactFiles(state, ROOT).length} files to emitted/`);
