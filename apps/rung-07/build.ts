//! apps/rung-07/build.ts — the rung-07 build (esbuild JS API). The bundle
//! imports the wasm binding through ts/canvas/binding.ts, which already
//! resolves the web build (core/pkg-web) — no browser-leg redirects needed.
//! The gate (task 4.1) reads dist/ mechanically; the visual verdict is the
//! user's.

import { build } from 'esbuild';

await build({
  entryPoints: ['main.tsx'],
  outfile: 'dist/app.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  loader: { '.tsx': 'tsx', '.jsx': 'jsx' },
  external: ['@tauri-apps/api/core'],
});
