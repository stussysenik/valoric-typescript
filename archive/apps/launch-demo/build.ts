//! apps/launch-demo/build.ts — the launch checkpoint demo build (esbuild JS
//! API). Mirrors apps/launch/build.ts: the CLI flags cannot express the
//! browser-leg redirects (node:path/posix → shim, core/pkg → core/pkg-web), so
//! the bundle goes through the JS API with the same plugin. The checkpoint
//! runs at runtime in the browser — there is no build-time emit step.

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
      name: 'launch-demo-browser-leg',
      setup(plugin) {
        plugin.onResolve({ filter: /^node:path\/posix$/ }, () => ({ path: posixShim.pathname }));
        plugin.onResolve({ filter: /^\.\.\/core\/pkg\/valoric_core\.js$/ }, () => ({ path: webWasm.pathname }));
      },
    },
  ],
});

console.log('bundled dist/app.js');
