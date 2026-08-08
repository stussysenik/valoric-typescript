//! apps/rung-15/emit-build.ts — the venue-15 node-side build (build.sh runs
//! this). Builds the storefront on a fresh engine, folds, renders the site,
//! packs it through the rung-10 seam, and writes the host page, the log, and
//! the published artifact — every byte derived from the document,
//! deterministically. The renderer itself stays pure (emit.ts); this file is
//! the only node-side surface of the lane.

import { LogEngine, foldEvents, initWasm } from '../../ts/canvas/binding.ts';
import { buildStorefrontDocument } from './document.ts';
import { emitStorefrontSite } from './emit.ts';
import { createPublishArtifact } from '../../ts/publish.ts';
import { mkdirSync, writeFileSync } from 'node:fs';

await initWasm();

const engine = new LogEngine();
buildStorefrontDocument(engine, 1000);
const log = engine.events();
engine.free();

const state = foldEvents(log);
const site = emitStorefrontSite(state);
const artifact = createPublishArtifact({
  projectId: 'venue15',
  target: 'commerce',
  log,
  assets: { 'index.html': new TextEncoder().encode(site) },
  preview: state,
});

mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', site);
writeFileSync('dist/data.json', JSON.stringify({ log }));
writeFileSync('dist/venue15.vpk1', artifact);
console.log(`emitted the rendered site (${site.length} bytes), packed artifact (${artifact.byteLength} bytes) with ${log.trimEnd().split('\n').length} events`);
