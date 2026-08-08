//! apps/showcase/build.ts — the valoric USB demo build (esbuild JS API). The
//! same browser-leg redirects the launch demos use: node:path/posix (the
//! emitter family's import-path arithmetic) becomes a browser shim. The wasm
//! web build is imported directly (canvas/binding.ts imports core/pkg-web),
//! and the .wasm is copied beside the bundle so the browser leg can fetch it.
//! The stylesheet is GENERATED from the token seam (ts/design/tokens.ts) at
//! build time — the page paints through the same tokens the gates test; a
//! literal color in this file is a defect. Runs under
//! node --experimental-strip-types; the demo runs at runtime in the browser.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { DARK_COLOR, SPACING, RADIUS, TYPE } from '../../ts/design/tokens.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const posixShim = new URL('./shims/posix.ts', import.meta.url);
const webWasm = new URL('../../core/pkg-web/valoric_core.js', import.meta.url);

await build({
  entryPoints: [path.join(here, 'main.ts')],
  outfile: path.join(here, 'dist/app.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  loader: { '.ts': 'ts' },
  external: ['@tauri-apps/api/core'],
  plugins: [
    {
      name: 'showcase-browser-leg',
      setup(plugin) {
        plugin.onResolve({ filter: /^node:path\/posix$/ }, () => ({ path: posixShim.pathname }));
        plugin.onResolve({ filter: /^\.\.\/core\/pkg\/valoric_core\.js$/ }, () => ({ path: webWasm.pathname }));
      },
    },
  ],
});

fs.copyFileSync(new URL('../../core/pkg-web/valoric_core_bg.wasm', import.meta.url), path.join(here, 'dist/valoric_core_bg.wasm'));
console.log('bundled dist/app.js + copied wasm');

// The stylesheet resolves through the token seam — every hex on this page is
// the dark theme's token value, never a literal invented at render time.
const C = DARK_COLOR;
const c = (t: keyof typeof C): string => `#${C[t].toString(16).padStart(6, '0')}`;
const px = (n: number): string => `${n}px`;
const s = SPACING;
const r = RADIUS;

const css = `:root {
  color-scheme: dark;
  --bg: ${c('bg')}; --surface: ${c('surface')}; --surface2: ${c('surface2')};
  --border: ${c('border')}; --border-strong: ${c('borderStrong')};
  --text: ${c('text')}; --text-dim: ${c('textDim')}; --text-faint: ${c('textFaint')};
  --accent: ${c('accent')}; --accent-hover: ${c('accentHover')}; --accent-pressed: ${c('accentPressed')};
  --danger: ${c('danger')};
  --type-sans: 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif;
  --type-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--type-sans); font-size: ${px(TYPE.body)}; line-height: 18px; }
a { color: inherit; text-decoration: none; }
button, input { font: inherit; color: inherit; }
button { cursor: pointer; }
.nav { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; padding: ${px(s.s12)} ${px(s.s24)}; background: var(--bg); border-bottom: 1px solid var(--border); }
.brand { font-size: ${px(TYPE.label)}; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; }
.links { display: flex; gap: ${px(s.s24)}; }
.links a { color: var(--text-dim); font-size: ${px(TYPE.label)}; }
.links a:hover { color: var(--text); }
main { max-width: 1080px; margin: 0 auto; padding: ${px(s.s32)} ${px(s.s24)} ${px(s.s64)}; }
.foot { max-width: 1080px; margin: 0 auto; padding: 0 ${px(s.s24)} ${px(s.s48)}; color: var(--text-faint); font-size: ${px(TYPE.caption)}; }
.hero { display: flex; flex-direction: column; gap: ${px(s.s16)}; padding: ${px(s.s64)} 0 ${px(s.s48)}; }
.brand-big { color: var(--accent); font-size: ${px(TYPE.label)}; letter-spacing: .3em; text-transform: uppercase; }
.claim { margin: 0; font-size: clamp(28px, 5vw, 48px); line-height: 1.05; letter-spacing: -.02em; font-weight: 600; max-width: 18em; }
.sub { margin: 0; color: var(--text-dim); font-size: ${px(TYPE.body)}; max-width: 52em; }
.numbers { display: flex; flex-wrap: wrap; gap: ${px(s.s12)}; }
.number { display: flex; flex-direction: column; gap: ${px(s.s4)}; padding: ${px(s.s12)} ${px(s.s16)}; background: var(--surface); border: 1px solid var(--border); border-radius: ${px(r.card)}; }
.number-v { font-size: ${px(TYPE.heading)}; font-weight: 600; font-variant-numeric: tabular-nums; }
.doors { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: ${px(s.s12)}; }
.door { display: flex; flex-direction: column; gap: ${px(s.s8)}; padding: ${px(s.s16)}; background: var(--surface); border: 1px solid var(--border); border-radius: ${px(r.card)}; }
.door:hover { border-color: var(--border-strong); }
.door-name { font-size: ${px(TYPE.heading)}; font-weight: 600; color: var(--accent); }
.lab { display: flex; flex-direction: column; gap: ${px(s.s24)}; }
.section-title { font-size: ${px(TYPE.title)}; font-weight: 600; margin-top: ${px(s.s32)}; }
.brief { display: flex; flex-direction: column; gap: ${px(s.s8)}; padding: ${px(s.s16)}; background: var(--surface); border: 1px solid var(--border); border-radius: ${px(r.panel)}; }
.label { font-size: ${px(TYPE.label)}; letter-spacing: .08em; text-transform: uppercase; color: var(--text-dim); }
.prompt-row { display: flex; gap: ${px(s.s8)}; }
.prompt { flex: 1; min-width: 0; padding: ${px(s.s8)} ${px(s.s12)}; background: var(--bg); border: 1px solid var(--border); border-radius: ${px(r.control)}; outline: none; }
.prompt:focus { border-color: var(--accent); }
.run { padding: ${px(s.s8)} ${px(s.s16)}; background: var(--accent); color: var(--bg); border: 0; border-radius: ${px(r.pill)}; font-weight: 600; }
.run:hover:not(:disabled) { background: var(--accent-hover); }
.run:disabled { opacity: .5; cursor: default; }
.tape { display: flex; flex-wrap: wrap; gap: ${px(s.s4)}; }
.tape-btn { padding: ${px(s.s4)} ${px(s.s8)}; background: transparent; border: 1px solid var(--border); border-radius: ${px(r.pill)}; color: var(--text-dim); font-size: ${px(TYPE.caption)}; }
.tape-btn:hover { border-color: var(--accent); color: var(--text); }
.run-status { margin: 0; color: var(--text-dim); font-size: ${px(TYPE.caption)}; font-family: var(--type-mono); }
.run-status.ok { color: var(--text); }
.card { display: flex; flex-direction: column; gap: ${px(s.s12)}; padding: ${px(s.s16)}; background: var(--surface); border: 1px solid var(--border); border-radius: ${px(r.panel)}; }
.card-title { font-size: ${px(TYPE.label)}; letter-spacing: .08em; text-transform: uppercase; color: var(--text-dim); }
.card-body { display: flex; flex-direction: column; gap: ${px(s.s8)}; }
.stage-row { display: grid; grid-template-columns: 120px 1fr auto auto; gap: ${px(s.s8)}; align-items: center; padding: ${px(s.s8)} 0; border-bottom: 1px solid var(--border); }
.stage-name { font-weight: 600; }
.state.proven { color: var(--accent); font-family: var(--type-mono); font-size: ${px(TYPE.caption)}; }
.state.refused { color: var(--danger); font-family: var(--type-mono); font-size: ${px(TYPE.caption)}; }
.plan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: ${px(s.s8)}; }
.plan-card { display: flex; flex-direction: column; gap: ${px(s.s4)}; padding: ${px(s.s8)} ${px(s.s12)}; background: var(--surface2); border: 1px solid var(--border); border-radius: ${px(r.card)}; }
.plan-name { font-weight: 600; }
.evidence-row { padding: ${px(s.s4)} 0; border-bottom: 1px dashed var(--border); }
.checks { display: flex; flex-direction: column; gap: ${px(s.s4)}; }
.check-row { display: flex; gap: ${px(s.s8)}; align-items: center; }
.publish { display: flex; flex-wrap: wrap; gap: ${px(s.s16)}; padding: ${px(s.s8)} ${px(s.s12)}; background: var(--surface2); border: 1px solid var(--border); border-radius: ${px(r.card)}; }
.preview-holder { display: flex; flex-direction: column; gap: ${px(s.s8)}; }
.frame { position: relative; width: 100%; max-width: 420px; background: var(--surface2); border: 1px solid var(--border-strong); border-radius: ${px(r.panel)}; overflow: hidden; }
.box { position: absolute; padding: ${px(s.s4)} ${px(s.s8)}; background: var(--surface); border: 1px solid var(--border-strong); border-radius: ${px(r.control)}; font-size: ${px(TYPE.caption)}; overflow: hidden; }
.box-btn { background: var(--accent); border-color: var(--accent-pressed); padding: 0; }
.box-inner { width: 100%; height: 100%; border: 0; background: transparent; color: var(--bg); font-weight: 600; }
.box-btn:active .box-inner { background: var(--accent-pressed); }
.click-status { margin: 0; color: var(--text-dim); font-size: ${px(TYPE.caption)}; font-family: var(--type-mono); }
.resp-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: ${px(s.s8)}; }
.resp-cell { display: flex; flex-direction: column; gap: ${px(s.s4)}; }
.resp-frame { position: relative; height: 300px; background: var(--surface2); border: 1px solid var(--border); border-radius: ${px(r.card)}; overflow: hidden; }
.resp-box { border-width: 1px; font-size: ${px(TYPE.caption)}; }
.refusal-row { padding: ${px(s.s4)} 0; border-bottom: 1px dashed var(--border); display: flex; gap: ${px(s.s8)}; }
.file { border: 1px solid var(--border); border-radius: ${px(r.card)}; }
.file-summary { display: flex; justify-content: space-between; padding: ${px(s.s8)} ${px(s.s12)}; cursor: pointer; }
.file-body { margin: 0; padding: ${px(s.s12)}; overflow: auto; background: var(--bg); border-top: 1px solid var(--border); font-family: var(--type-mono); font-size: ${px(TYPE.caption)}; line-height: 1.5; }
.honesty { display: flex; flex-direction: column; gap: ${px(s.s8)}; margin-top: ${px(s.s32)}; }
.mono { font-family: var(--type-mono); }
.dim { color: var(--text-dim); }
.danger { color: var(--danger); }
@media (max-width: 640px) { .stage-row { grid-template-columns: 1fr auto; } .nav { padding: ${px(s.s8)} ${px(s.s12)}; } main { padding: ${px(s.s16)} ${px(s.s12)} ${px(s.s32)}; } }
`;

fs.writeFileSync(path.join(here, 'dist/styles.css'), css);
console.log('wrote dist/styles.css (token-generated)');
