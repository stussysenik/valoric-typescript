//! ts/adapters/markup/tags.ts — the shared tag table and geometry projection
//! for single-file-component markup (svelte, vue). The tag ids are pinned to
//! the react importer's table so the same layout imports to the same document
//! data from any source (the IR claim: one document, any origin).

export const TAGS = new Map([
  ['div', 0],
  ['span', 1],
  ['button', 2],
  ['section', 3],
  ['main', 4],
  ['header', 5],
  ['footer', 6],
]);

/** The geometry keys a markup `style` attribute may carry. */
export const STYLE_KEYS = ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const;

/** Maps a style key to its document field; the four long forms alias the short ones. */
export const GEOMETRY_ALIAS: Readonly<Record<string, string>> = {
  left: 'x',
  top: 'y',
  width: 'w',
  height: 'h',
};
