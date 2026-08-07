//! apps/rung-12/emit.ts — the rung-12 build emit (node-side). Builds the game
//! scene on a fresh engine, folds, emits the Haxe adapter files (the
//! artifact), and generates the host page from the canonical log — every
//! byte derived from the document, deterministically. The emitted Haxe is
//! compiled by build.sh when a haxe toolchain is present (mechanical proof
//! the emitted code is valid Haxe); the OpenFL-on-HTML5 run and the visual
//! verdict stay NOT PROVEN.

import { LogEngine, foldEvents, initWasm } from '../../ts/canvas/binding.ts';
import { emitHaxeFiles } from '../../ts/adapters/haxe/emit.ts';
import { buildGameDocument, ROOT } from './document.ts';
import { buildHostPage } from './host.ts';
import { mkdirSync, writeFileSync } from 'node:fs';

await initWasm();

const engine = new LogEngine();
buildGameDocument(engine, 1000);
const log = engine.events();
engine.free();

const state = foldEvents(log);
const files = emitHaxeFiles(state, ROOT);

mkdirSync('emitted', { recursive: true });
mkdirSync('dist', { recursive: true });
for (const file of files) {
  writeFileSync(`emitted/${file.path}`, file.body);
}
writeFileSync('dist/index.html', buildHostPage(files, log));
writeFileSync('dist/data.json', JSON.stringify({ log }));
console.log(`emitted ${files.length} haxe files, host page with ${log.trimEnd().split('\n').length} events`);
