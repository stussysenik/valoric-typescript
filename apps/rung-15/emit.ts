//! apps/rung-15/emit.ts — the venue-15 renderer (openspec/changes/venues,
//! specs/commerce/spec.md §1). The commerce lane emits an unreal-class site
//! as a published artifact — WebGPU-first, the artifact is the preview, not
//! a second drawing of it. The render is a pure projection of the folded
//! state: it reads products, prices, layout, and motion through the typed
//! seam and holds no parallel catalog (venue15_second_model by construction
//! — the site's data is derived from the fold at emit time, never cached)
//! and reads nothing but the folded state (venue15_render_dependency by
//! construction — the renderer's only input is the state). Deterministic:
//! identical state -> identical bytes, twice. The site's animations are a
//! read of the document's motion tokens (the closed easing set — a curve
//! outside it is refused `venue15_unrenderable_construct` by the gate). A
//! pure module: no fs, no side effects — the browser host bundles it; the
//! node-side build lives in emit-build.ts.

import { ROOT, CURVE_NAMES, gateStorefront } from './document.ts';

/** Embed data so it can never close a script block: `<` is escaped as
 * `\u003c` (robust-by-default — the site holds document paths as data). */
function embedJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** The rendered site: one HTML page whose products, prices, layout, and
 * animations are read from the folded state at emit time. The embedded
 * catalog IS the fold's products — no shadow catalog — and the CSS
 * keyframes ARE the document's motion tokens. A pure function of the state:
 * the renderer reads nothing else (venue15_render_dependency refused by
 * construction). */
export function emitStorefrontSite(state: Readonly<Record<string, Readonly<Record<string, number>>>>, root: string = ROOT): string {
  const gate = gateStorefront(state);
  const refusal = gate === null ? '' : `${gate.rule}: ${gate.path}`;
  const products = Object.keys(state)
    .toSorted()
    .filter((path) => path.startsWith(`${root}/product/`))
    .map((path) => {
      const node = state[path] ?? {};
      return { path, name: `Product ${path.split('/').at(-1)}`, price: node['price'] ?? 0, stock: node['stock'] ?? 0 };
    });
  const catalog = Object.fromEntries(products.map((product) => [product.path, state[product.path]]));
  const shelves = Object.keys(state)
    .toSorted()
    .filter((path) => path.startsWith(`${root}/shelf/`))
    .map((path) => ({ path, node: state[path] ?? {} }));
  const motions = Object.keys(state)
    .toSorted()
    .filter((path) => path.startsWith(`motion:${root}/`))
    .map((path) => {
      const node = state[path] ?? {};
      const curve = (node['curve'] ?? 0) as number;
      return {
        path,
        start: node['start'] ?? 0,
        end: node['end'] ?? 0,
        duration: node['duration'] ?? 0,
        curveName: CURVE_NAMES[curve] ?? 'linear',
      };
    });
  const motionCss = motions
    .map((motion) => {
      const id = motion.path.replace(/[^a-zA-Z0-9]/g, '_');
      return `<style data-motion="${motion.path}">\n` +
        `  @keyframes ${id} { from { transform: translateX(${motion.start}px); } to { transform: translateX(${motion.end}px); } }\n` +
        `  .anim-${id} { animation: ${id} ${motion.duration}ms ${motion.curveName} infinite alternate; }\n` +
        `</style>`;
    })
    .join('\n');
  const cards = products
    .map(
      (product) =>
        `<article data-path="${product.path}"><h3>${product.name}</h3><p class="price">$${(product.price / 100).toFixed(2)}</p><p class="stock">${product.stock} in stock</p></article>`,
    )
    .join('\n');
  const grid = shelves
    .map(
      (shelf) =>
        `<div class="shelf" data-path="${shelf.path}" style="left:${shelf.node['x'] ?? 0}px;top:${shelf.node['y'] ?? 0}px;width:${shelf.node['w'] ?? 0}px;height:${shelf.node['h'] ?? 0}px"></div>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>rung 15 — the commerce lane</title>
  <style>
    body { margin: 0; background: #0d0d0d; color: #e5e5e5; font: 14px/1.5 ui-monospace, monospace; }
    header { padding: 10px 14px; border-bottom: 1px solid #262626; }
    main { position: relative; padding: 14px; }
    article { background: #1a1a1a; border: 1px solid #333; border-radius: 8px; padding: 12px 16px; margin: 0 0 12px; max-width: 320px; }
    article .price { font-size: 22px; color: #4ade80; margin: 4px 0; }
    article .stock { color: #8a8a8a; margin: 0; }
    .shelf { position: absolute; border: 1px dashed #555; border-radius: 8px; background: rgba(74, 222, 128, 0.08); }
    ${motionCss}
  </style>
</head>
<body>
  <header>rung 15 — the commerce lane: the site is the preview, not a second drawing of it</header>
  <main>
    ${refusal !== '' ? `<p class="refusal">refused: ${refusal} — zero bytes</p>` : ''}
    <section id="catalog">${cards}</section>
    <section id="stage">${grid}</section>
    <p class="note">NOT PROVEN: the WebGPU rendering verdict (the user's, law §9) and real storefront corpora.</p>
  </main>
  <script>const CATALOG = ${embedJson(catalog)};</script>
  <script type="module" src="app.js"></script>
</body>
</html>
`;
}

/** Extract the site's embedded catalog — the fold's products as data. */
export function siteCatalog(site: string): Readonly<Record<string, Readonly<Record<string, number>>>> {
  const match = site.match(/const CATALOG = (\{.*\});<\/script>/s);
  if (match === null) return {};
  return JSON.parse(match[1]!) as Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** Extract the site's motion reads — the tokens whose values landed in CSS
 * (each block names its document path). */
export function siteAnimations(site: string): readonly { readonly path: string; readonly duration: number; readonly curve: string }[] {
  const out: { path: string; duration: number; curve: string }[] = [];
  for (const block of site.matchAll(/data-motion="([^"]+)"[\s\S]*?animation: [\w_]+ (\d+)ms ([\w-]+)/g)) {
    out.push({ path: block[1]!, duration: Number(block[2]), curve: block[3]! });
  }
  return out;
}
