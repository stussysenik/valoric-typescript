//! apps/rung-13/host.ts — the venue-13 host page (openspec/changes/venues,
//! tasks 13.5/13.6). One page built from the venue's own bytes: the canonical
//! log (the memory) plus the host bundle, which folds with the CORE's fold
//! (the wasm binding) — the only fold on the page. The intent surface holds
//! no second model: the host never regenerates the document from the emitted
//! metadata (venue13_second_model refused by construction — the metadata is
//! data, the only fold is the core's). Deterministic: identical inputs ->
//! identical bytes.

import type { IntentSurface } from './surface.ts';

/** Embed a JSON value so it can never close the script block: `<` is escaped
 * as `\u003c` (robust-by-default — a document path is document data, and the
 * host page must hold any of it). */
function embed(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** The one host page: embeds the canonical log and the emitted intent
 * metadata, and serves the host bundle; the bundle folds through the core
 * (initWasm -> foldEvents), renders the intent surface, and journals an
 * agent act through the standard writer. */
export function buildHostPage(log: string, surface: IntentSurface): string {
  const intents = surface.intents.map((i) => `${i.slug} (${i.action} -> ${i.target})`).join(', ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>rung 13 — the Apple lane</title>
  <style>
    body { margin: 0; background: #0d0d0d; color: #e5e5e5; font: 13px/1.5 ui-monospace, monospace; }
    header { padding: 10px 14px; border-bottom: 1px solid #262626; }
    main { padding: 14px; }
    p.note { color: #8a8a8a; max-width: 72ch; }
    ul { list-style: none; padding: 0; max-width: 72ch; }
    li { border: 1px solid #262626; border-radius: 6px; padding: 10px; margin: 8px 0; }
    li h3 { margin: 0 0 6px; font-size: 14px; }
    li code { color: #7dd3fc; }
    button { background: #1e3a8a; color: #fff; border: 0; border-radius: 4px; padding: 5px 12px; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    kbd { background: #262626; border: 1px solid #404040; border-radius: 4px; padding: 1px 5px; }
    #readout { color: #a3e635; }
    #refusal { color: #f87171; }
  </style>
</head>
<body>
  <header>rung 13 — the Apple lane: a document declares intents; an agent act journals ONE gesture on the same log</header>
  <main>
    <p class="note">Each intent below is a projection of the folded state — its arguments are named by document path, its
      result is the declared edit set. <button id="act" type="button">Act</button> journals the selected intent's declared
      edits through the standard writer (<kbd>w</kbd>:<kbd>golem</kbd>, one gesture, the same grammar gate a human drag
      faces). Intents: ${intents}.</p>
    <ul id="intents"></ul>
    <p id="readout"></p>
    <p id="refusal"></p>
    <p class="note">NOT PROVEN: the per-device intent surface on a bound relay, any real OS intent invocation, and the
      visual verdict (law §9) — the surface is judged by the user.</p>
  </main>
  <script>const LOG = ${embed(log)}; const SURFACE = ${embed(surface)};</script>
  <script type="module" src="app.js"></script>
</body>
</html>
`;
}
