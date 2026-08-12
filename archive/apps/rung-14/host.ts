//! apps/rung-14/host.ts — the venue-14 host page (openspec/changes/venues,
//! tasks 14.6). One page built from the venue's own bytes: the canonical log
//! (the memory) plus the host bundle, which folds with the CORE's fold (the
//! wasm binding) — the only fold on the page. The viewport holds no second
//! model: the host never regenerates the document from the rendered geometry
//! (venue14_second_model refused by construction — the projection is a read).
//! Deterministic: identical inputs -> identical bytes.

/** Embed a JSON value so it can never close the script block: `<` is escaped
 * as `\u003c` (robust-by-default — a document path is document data, and the
 * host page must hold any of it). */
function embed(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** The one host page: embeds the canonical log and serves the host bundle;
 * the bundle folds through the core, projects the viewport, and journals a
 * viewport edit through the standard writer. */
export function buildHostPage(log: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>rung 14 — the CAD/BIM venue</title>
  <style>
    body { margin: 0; background: #0d0d0d; color: #e5e5e5; font: 13px/1.5 ui-monospace, monospace; }
    header { padding: 10px 14px; border-bottom: 1px solid #262626; }
    main { padding: 14px; }
    canvas { background: #1a1a1a; border: 1px solid #333; }
    p.note { color: #8a8a8a; max-width: 72ch; }
    kbd { background: #262626; border: 1px solid #404040; border-radius: 4px; padding: 1px 5px; }
  </style>
</head>
<body>
  <header>rung 14 — the CAD/BIM venue: STEP/DWG bytes in, document events out; the viewport is a projection of the fold</header>
  <main>
    <canvas id="stage" width="640" height="480"></canvas>
    <p class="note">The viewport renders the folded state through the core's fold — points, edges, and the constraint matrix reads.
      <kbd>M</kbd> moves point 1: one typed gesture (mark_open..mark_close) through the standard writer, the same events a point-verb edit uses.</p>
    <p class="note">NOT PROVEN: the visual verdict (law §9) and real-world STEP/DWG corpora — the fixtures are the frozen first-rung subset.</p>
  </main>
  <script>const LOG = ${embed(log)};</script>
  <script type="module" src="app.js"></script>
</body>
</html>
`;
}
