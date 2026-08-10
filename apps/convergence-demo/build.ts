//! apps/convergence-demo/build.ts — the convergence-demo build (esbuild JS
//! API). The bundle imports the wasm binding through ts/canvas/binding.ts,
//! which resolves the web build (core/pkg-web). The gate reads dist/
//! mechanically; the visual verdict is the user's (Face Law §9).

import { build } from 'esbuild';

await build({
  entryPoints: ['main.ts'],
  outfile: 'dist/app.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  loader: { '.tsx': 'tsx', '.jsx': 'jsx', '.ts': 'ts' },
});
