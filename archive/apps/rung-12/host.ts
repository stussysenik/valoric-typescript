//! apps/rung-12/host.ts — the rung-12 host page (openspec/changes/rung-12,
//! tasks 4.5/4.6). One page built from the rung's own bytes: the canonical
//! log (the memory) plus the host bundle, which folds with the CORE's fold
//! (the wasm binding) — the only fold on the page. The game runtime holds no
//! second model: the emitted Haxe is a renderer and a journaler, and the
//! host never regenerates the document from the emitted files
//! (rung12_second_model refused by construction — no fold is emitted).
//! Deterministic: identical inputs -> identical bytes.

import type { HaxeSourceFile } from '../../ts/adapters/haxe/emit.ts';

/** Embed the canonical log as a JSON literal that can never close the script
 * block: `<` is escaped as `\u003c` (robust-by-default — a document path is
 * document data, and the host page must hold any of it). */
function embedLog(log: string): string {
  return JSON.stringify(log).replace(/</g, '\\u003c');
}

/** The one host page: embeds the canonical log and serves the host bundle;
 * the bundle folds through the core (initWasm -> foldEvents), renders the
 * game, and journals input through the standard writer. */
export function buildHostPage(files: readonly HaxeSourceFile[], log: string): string {
  const emitted = files.map((file) => `${file.path} (${file.body.length} bytes)`).join(', ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>rung 12 — the game lane</title>
  <style>
    body { margin: 0; background: #0d0d0d; color: #e5e5e5; font: 13px/1.5 ui-monospace, monospace; }
    header { padding: 10px 14px; border-bottom: 1px solid #262626; }
    main { padding: 14px; }
    canvas { background: #1a1a1a; border: 1px solid #333; }
    p.note { color: #8a8a8a; max-width: 64ch; }
    kbd { background: #262626; border: 1px solid #404040; border-radius: 4px; padding: 1px 5px; }
  </style>
</head>
<body>
  <header>rung 12 — the game lane: input journals through the standard writer; the log is the memory</header>
  <main>
    <canvas id="stage" width="640" height="480"></canvas>
    <p class="note">Move box 1 with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Every key journals
      one typed gesture (mark_open..mark_close) through the v0.1.0 writer; the host re-folds with the core
      and the game redraws from the folded state. Emitted files: ${emitted}.</p>
    <p class="note">NOT PROVEN: the OpenFL-on-HTML5 runtime (openfl/lime toolchain absent) and the visual
      verdict (law §9) — the running game is judged by the user.</p>
  </main>
  <script>const LOG = ${embedLog(log)};</script>
  <script type="module" src="app.js"></script>
</body>
</html>
`;
}
