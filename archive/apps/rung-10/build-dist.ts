//! apps/rung-10/build-dist.ts — the rung's build leg: one deterministic
//! pass from the frozen demo document to the served host page, reading
//! ONLY the unpacked artifact (spec §4: the artifact is runnable from its
//! own bytes, with no second model of the document and no regeneration
//! from the emitted files). Writes dist/index.html + the emitted files.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { initWasm } from '../../ts/canvas/binding.ts';
import { buildLandingDocument } from './document.ts';
import { packPinned, unpackPinned, buildHostPage } from './pack.ts';
import { assetsForDocument } from './runtime.ts';

await initWasm();
const doc = buildLandingDocument();
const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: assetsForDocument(doc) });
if (packed.refusal !== null) throw new Error(`rung-10 build refused: ${packed.refusal.rule}`);
const unpacked = unpackPinned(packed.bytes);
const host = buildHostPage(unpacked);
const out = join(import.meta.dirname, 'dist');
for (const [path, body] of Object.entries(host.files)) {
  const target = join(out, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, body);
}
writeFileSync(join(out, 'index.html'), host.indexHtml);
const decoder = new TextDecoder();
const fingerprint = decoder.decode(packed.bytes.subarray(0, 4));
console.log(`rung-10 build: ${fingerprint} artifact, ${Object.keys(host.files).length} emitted files, ${unpacked.manifest.runtimeVersion}`);
