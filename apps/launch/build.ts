//! apps/launch/build.ts — the launch-loop demo build (esbuild JS API). The
//! CLI flags cannot express the journey's browser-leg redirects: node:path/posix
//! (the emitter family's import-path arithmetic) must become a browser shim, and
//! the node wasm binding (core/pkg) must become the web binding (core/pkg-web) —
//! the same wasm API, so validateState binds in the browser exactly as the gate
//! binds it under node. Runs under node --experimental-strip-types; the journey
//! emits at runtime in the browser, so there is no build-time emit step.

import { build } from 'esbuild';

const webWasm = new URL('../../core/pkg-web/valoric_core.js', import.meta.url);
const posixShim = new URL('./shims/posix.ts', import.meta.url);

await build({
  entryPoints: ['main.tsx'],
  outfile: 'dist/app.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  loader: { '.tsx': 'tsx', '.jsx': 'jsx' },
  external: ['@tauri-apps/api/core'],
  plugins: [
    {
      name: 'launch-browser-leg',
      setup(plugin) {
        plugin.onResolve({ filter: /^node:path\/posix$/ }, () => ({ path: posixShim.pathname }));
        plugin.onResolve({ filter: /^\.\.\/core\/pkg\/valoric_core\.js$/ }, () => ({ path: webWasm.pathname }));
      },
    },
  ],
});

console.log('bundled dist/app.js');
