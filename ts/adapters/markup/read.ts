//! ts/adapters/markup/read.ts — the shared markup reader for the registered
//! markup emitters (svelte, vue), a streaming sibling of react/read.ts.
//!
//! The dialect is closed: which tags are document material, which attribute
//! prefixes are directives, which blocks are scaffolding, how expressions are
//! braced. Everything else an element carries is refused by name here and kept
//! out of the events, so nothing is dropped silently and nothing is guessed.

import type { ProjectionEvent, Refusal } from '../contract.ts';

/** What a markup source spells: its directive prefixes and expression braces. */
export interface MarkupDialect {
  readonly source: string;
  readonly brace: 1 | 2;
  readonly directives: readonly string[];
  /** A wrapper element that emits no event; its children take its path. */
  readonly transparent: string | null;
}

const TAGS = new Map([
  ['div', 0],
  ['span', 1],
  ['button', 2],
  ['section', 3],
  ['main', 4],
  ['header', 5],
  ['footer', 6],
]);

const STYLE_KEYS = new Set(['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height']);

/** Maps a style key to its document field; the four long forms alias the short ones. */
const GEOMETRY_ALIAS: Readonly<Record<string, string>> = {
  left: 'x',
  top: 'y',
  width: 'w',
  height: 'h',
};

const SCAFFOLDING = new Set(['script', 'style']);
const NAME_RE = /[A-Za-z_@:#][A-Za-z0-9_@:#.-]*/;

export interface MarkupReadResult {
  readonly events: readonly ProjectionEvent[];
  readonly refusals: readonly Refusal[];
}

interface Reader {
  readonly src: string;
  readonly dialect: MarkupDialect;
  pos: number;
  readonly refusals: Refusal[];
  readonly events: ProjectionEvent[];
  sawTransparent: boolean;
}

function refuse(r: Reader, path: string, construct: string, reason: string): void {
  r.refusals.push({ path, construct, reason });
}

function skipWs(r: Reader): void {
  while (r.pos < r.src.length && /\s/.test(r.src[r.pos]!)) r.pos += 1;
}

function readName(r: Reader): string {
  skipWs(r);
  const m = NAME_RE.exec(r.src.slice(r.pos));
  if (m === null) return '';
  r.pos += m[0].length;
  return m[0];
}

/** Consumes one balanced brace group; r.pos at the opening `{`. */
function skipBraceGroup(r: Reader): void {
  let depth = 0;
  while (r.pos < r.src.length) {
    const c = r.src[r.pos];
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) {
        r.pos += 1;
        return;
      }
    }
    r.pos += 1;
  }
}

/** Consumes a `{#name ...}` block to its matching `{/name}`, nested same-name blocks counted. */
function skipBlock(r: Reader, name: string): void {
  let depth = 1;
  while (r.pos < r.src.length && depth > 0) {
    const brace = r.src.indexOf('{', r.pos);
    if (brace === -1) return;
    const next = r.src[brace + 1];
    if (next === '#' || next === '/') {
      const n = NAME_RE.exec(r.src.slice(brace + 2))?.[0] ?? '';
      if (n === name) depth += next === '#' ? 1 : -1;
      r.pos = brace;
      skipBraceGroup(r);
    } else {
      r.pos = brace + 1;
    }
  }
}

/** Jumps to the end of a `<name>...</name>` scaffolding block. */
function skipScaffold(r: Reader, name: string): void {
  const close = r.src.indexOf(`</${name}`, r.pos);
  if (close === -1) {
    r.pos = r.src.length;
    return;
  }
  const end = r.src.indexOf('>', close);
  r.pos = end === -1 ? r.src.length : end + 1;
}

/** Consumes one element subtree without building it (refused components/tags). */
function skipSubtree(r: Reader): void {
  let depth = 1;
  while (r.pos < r.src.length && depth > 0) {
    const lt = r.src.indexOf('<', r.pos);
    if (lt === -1) return;
    const next = r.src[lt + 1];
    if (next === '/') {
      depth -= 1;
      r.pos = lt + 2;
      readName(r);
    } else if (next !== undefined && next !== '!' && NAME_RE.test(next)) {
      const name = r.src.slice(lt + 1).match(NAME_RE)?.[0] ?? '';
      r.pos = lt + 1 + name.length;
      depth += 1;
    } else {
      r.pos = lt + 1;
    }
  }
  skipWs(r);
  if (r.src[r.pos] === '>') r.pos += 1;
}

/** `style="left:10px; top:20px; width:100px; height:60px"` — px lengths only. */
function parseCssStyle(content: string, path: string, fields: Record<string, number>, r: Reader): void {
  for (const decl of content.split(';')) {
    const seg = decl.trim();
    if (seg === '') continue;
    const [k, ...rest] = seg.split(':');
    const key = (k ?? '').trim();
    const value = rest.join(':').trim();
    if (!STYLE_KEYS.has(key)) {
      refuse(r, path, `style.${key}`, 'style field is not representable');
      continue;
    }
    const m = /^(-?\d+(?:\.\d+)?)(px)?$/.exec(value);
    if (m === null) {
      refuse(r, path, `style.${key}`, 'style field must be a finite number in px');
      continue;
    }
    fields[GEOMETRY_ALIAS[key] ?? key] = Math.trunc(Number(m[1]));
  }
}

function readAttrValue(r: Reader): string {
  const q = r.src[r.pos];
  if (q === undefined) return '';
  const end = r.src.indexOf(q, r.pos + 1);
  const value = r.src.slice(r.pos + 1, end === -1 ? r.src.length : end);
  r.pos = end === -1 ? r.src.length : end + 1;
  return value;
}

function parseAttrs(r: Reader, path: string): { readonly fields: Record<string, number>; readonly selfClosing: boolean } {
  const fields: Record<string, number> = {};
  for (;;) {
    skipWs(r);
    const c = r.src[r.pos];
    if (c === '>') {
      r.pos += 1;
      return { fields, selfClosing: false };
    }
    if (c === '/') {
      r.pos += 1;
      if (r.src[r.pos] === '>') r.pos += 1;
      return { fields, selfClosing: true };
    }
    const key = readName(r);
    if (key === '') {
      refuse(r, path, 'attribute', 'unreadable attribute');
      return { fields, selfClosing: false };
    }
    skipWs(r);
    if (r.src[r.pos] !== '=') {
      refuse(r, path, `attr:${key}`, 'bare attribute is not representable');
      continue;
    }
    r.pos += 1;
    skipWs(r);
    const directive = r.dialect.directives.some((p) => key.startsWith(p));
    if (key === 'style' && (r.src[r.pos] === '"' || r.src[r.pos] === "'")) {
      parseCssStyle(readAttrValue(r), path, fields, r);
    } else if (r.src[r.pos] === '{') {
      refuse(r, path, directive ? `directive:${key}` : `prop:${key}`, 'expression value is not representable');
      skipBraceGroup(r);
    } else if (r.src[r.pos] === '"' || r.src[r.pos] === "'") {
      readAttrValue(r);
      refuse(r, path, directive ? `directive:${key}` : `prop:${key}`, 'attribute value is not representable');
    } else {
      refuse(r, path, `attr:${key}`, 'attribute is not representable');
    }
  }
}

function parseElement(r: Reader, path: string): void {
  const name = readName(r);
  if (name === '') {
    refuse(r, path, 'element', 'unreadable element name');
    return;
  }
  if (/^[A-Z]/.test(name)) {
    refuse(r, path, `component:${name}`, 'components are not representable');
    skipSubtree(r);
    return;
  }
  if (SCAFFOLDING.has(name)) {
    skipScaffold(r, name);
    return;
  }
  const transparent = name === r.dialect.transparent;
  const tag = TAGS.get(name);
  if (tag === undefined && !transparent) {
    refuse(r, path, `element:${name}`, 'tag is not representable');
    skipSubtree(r);
    return;
  }
  if (transparent) r.sawTransparent = true;
  const { fields, selfClosing } = parseAttrs(r, path);
  if (!transparent && tag !== undefined) {
    r.events.push({ path, fields: { tag, ...fields } });
  }
  if (selfClosing) return;
  let children = 0;
  for (;;) {
    const lt = r.src.indexOf('<', r.pos);
    const brace = r.src.indexOf('{', r.pos);
    const next = lt === -1 ? brace : brace === -1 ? lt : Math.min(lt, brace);
    if (next === -1) {
      refuse(r, path, 'element', `unclosed element <${name}>`);
      return;
    }
    const textChunk = r.src.slice(r.pos, next).trim();
    if (textChunk !== '') {
      const encoded = encodeURIComponent(textChunk);
      // The cap is measured on the encoded segment — the core grammar's one
      // definition (text.len() on the path segment). A second definition
      // (UTF-16 units) accepts texts the fold then refuses (sweep-13
      // FINDING 1).
      if (encoded.length > 256) {
        refuse(r, path, 'text', 'text exceeds the 256-byte encoded cap');
      } else {
        // The materializer field is the core's own content-node spelling
        // (core/tests/text_grammar.rs set_line): an empty `{}` set folds to
        // nothing by the core fold law, so a text node must carry a real
        // field or every imported text silently vanishes at fold.
        r.events.push({ path: `content:${path}/${encoded}`, fields: { active: 1 } });
      }
    }
    r.pos = next;
    const c = r.src[r.pos];
    if (c === '{') {
      const kind = r.src[r.pos + 1];
      if (kind === '#' || kind === '/' || kind === ':') {
        r.pos += kind === '#' ? 2 : 1;
        const blockName = NAME_RE.exec(r.src.slice(r.pos))?.[0] ?? 'unknown';
        refuse(r, path, `block:${blockName}`, 'svelte block is not representable');
        const close = r.src.indexOf('}', r.pos);
        r.pos = close === -1 ? r.src.length : close + 1;
        if (kind === '#' && blockName !== 'unknown') skipBlock(r, blockName);
      } else {
        refuse(r, path, 'expression', 'expressions are not representable');
        skipBraceGroup(r);
      }
      continue;
    }
    if (r.src[r.pos + 1] === '!') {
      const end = r.src.indexOf('-->', r.pos);
      r.pos = end === -1 ? r.src.length : end + 3;
      continue;
    }
    if (r.src[r.pos + 1] === '/') {
      r.pos += 2;
      readName(r);
      skipWs(r);
      if (r.src[r.pos] === '>') r.pos += 1;
      return;
    }
    r.pos += 1;
    if (transparent) {
      parseElement(r, path);
    } else {
      parseElement(r, `${path}/${children}`);
      children += 1;
    }
  }
}

/** Reads one markup source into document events and named refusals. */
export function readMarkup(src: string, dialect: MarkupDialect, rootPath: string): MarkupReadResult {
  const r: Reader = { src, dialect, pos: 0, refusals: [], events: [], sawTransparent: false };
  while (r.pos < src.length) {
    const lt = src.indexOf('<', r.pos);
    if (lt === -1) break;
    const ch = src[lt + 1];
    if (ch === '!') {
      const end = src.indexOf('-->', lt);
      r.pos = end === -1 ? src.length : end + 3;
      continue;
    }
    if (ch !== undefined && ch !== '/' && NAME_RE.test(ch)) {
      r.pos = lt + 1;
      parseElement(r, rootPath);
      continue;
    }
    r.pos = lt + 1;
  }
  if (r.events.length === 0 && r.refusals.length === 0) {
    if (dialect.transparent !== null && !r.sawTransparent) {
      refuse(r, rootPath, 'template', 'vue sfc has no template section');
    } else {
      refuse(r, rootPath, 'element', 'no root element found in source');
    }
  }
  return { events: r.events, refusals: r.refusals };
}
