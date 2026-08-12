//! ts/adapters/react/read.ts — a real page's element tree, bounded subset.
//!
//! Reads the root element of a page's source as the projection input. The subset:
//! lowercase elements, `style={{ k: v }}` with numeric values, nested children.
//! Everything else an element carries — text, expressions, string props, component
//! functions — is refused by name here and kept out of the tree, so nothing is dropped
//! silently and nothing is guessed. Module scaffolding (imports, the export wrapper) is
//! not document material and is skipped, not refused.

import type { ReactElementNode, ReactNode, ReactRefusal } from './model.ts';

export interface ReadPageResult {
  readonly tree: ReactNode;
  readonly refusals: readonly ReactRefusal[];
}

interface Reader {
  readonly src: string;
  pos: number;
  readonly refusals: ReactRefusal[];
}

const WS = /[\s]/;
const NAME_RE = /[A-Za-z_][A-Za-z0-9_.-]*/;

function refuse(r: Reader, path: string, construct: string, reason: string): void {
  r.refusals.push({ path, construct, reason });
}

function skipWs(r: Reader): void {
  while (r.pos < r.src.length && WS.test(r.src[r.pos]!)) r.pos += 1;
}

function readName(r: Reader): string {
  skipWs(r);
  const m = NAME_RE.exec(r.src.slice(r.pos));
  if (m === null) return '';
  r.pos += m[0].length;
  return m[0];
}

function readNumber(r: Reader): number | null {
  skipWs(r);
  const m = /-?\d+(?:\.\d+)?/.exec(r.src.slice(r.pos));
  if (m === null) return null;
  r.pos += m[0].length;
  const value = Number(m[0]);
  if (String(value) !== m[0]) return null;
  return value;
}

/** A refused style field's recovery: skip to the field separator or the
 * object end, never past it — a skip to `,` alone could overshoot the
 * closing brace and spin the caller's loop forever on the empty tail. */
function skipToFieldEnd(r: Reader): void {
  while (r.pos < r.src.length && r.src[r.pos] !== ',' && r.src[r.pos] !== '}') r.pos += 1;
  if (r.src[r.pos] === ',') r.pos += 1;
}

function skipExpression(r: Reader): void {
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

function skipToEndComment(r: Reader): void {
  const end = r.src.indexOf('*/', r.pos);
  r.pos = end === -1 ? r.src.length : end + 2;
}

function skipHtmlComment(r: Reader): void {
  const end = r.src.indexOf('-->', r.pos);
  r.pos = end === -1 ? r.src.length : end + 3;
}

/** Jumps to the first `<` that starts an element (name follows). Skips the rest. */
function firstElementStart(r: Reader): void {
  while (r.pos < r.src.length) {
    const lt = r.src.indexOf('<', r.pos);
    if (lt === -1) return;
    const ch = r.src[lt + 1];
    if (ch !== undefined && ch !== '/' && ch !== '!' && NAME_RE.test(ch)) {
      r.pos = lt + 1;
      return;
    }
    r.pos = lt + 1;
  }
}

/** From just after a tag name, advances to the end of its opening tag.
 * Returns true if the tag is self-closing (`/>`). Strings and `{}` expressions
 * in attributes are skipped whole so a `>` inside either is not mistaken for
 * the tag end. */
function skipOpeningTagEnd(r: Reader): boolean {
  for (;;) {
    const c = r.src[r.pos];
    if (c === undefined) return false;
    if (c === '>') {
      r.pos += 1;
      return false;
    }
    if (c === '/' && r.src[r.pos + 1] === '>') {
      r.pos += 2;
      return true;
    }
    if (c === '"' || c === "'") {
      const end = r.src.indexOf(c, r.pos + 1);
      r.pos = end === -1 ? r.src.length : end + 1;
      continue;
    }
    if (c === '{') {
      skipExpression(r);
      continue;
    }
    r.pos += 1;
  }
}

/** Consumes one element subtree without building it (used for refused components). */
function skipSubtree(r: Reader, _name: string): void {
  // r.pos lands just after the component's tag name. If that tag is self-closing
  // there is no subtree to skip — `indexOf('<', …)` would otherwise jump straight
  // past the `/>` (it holds no `<`) to the enclosing close tag and eat it.
  if (skipOpeningTagEnd(r)) return;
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
      const child = r.src.slice(lt + 1).match(NAME_RE)?.[0] ?? '';
      r.pos = lt + 1 + child.length;
      if (!skipOpeningTagEnd(r)) depth += 1;
    } else {
      r.pos = lt + 1;
    }
  }
  skipWs(r);
  if (r.src[r.pos] === '>') r.pos += 1;
}

/** `style={{ k: v, ... }}` — r.pos at the inner `{`. Integer-typed fields only;
 * `position: 'relative'` (the emitter's own layout constant, presentation not
 * document material) is skipped like scaffolding, never refused. */
function parseStyleObject(r: Reader, path: string, fields: Record<string, number>): void {
  r.pos += 1;
  for (;;) {
    skipWs(r);
    if (r.src[r.pos] === '}') {
      r.pos += 1;
      return;
    }
    const key = readName(r);
    if (key === '') {
      refuse(r, path, 'style', 'unreadable style field');
      skipToFieldEnd(r);
      continue;
    }
    skipWs(r);
    if (r.src[r.pos] !== ':') {
      refuse(r, path, `style.${key}`, 'style field without a value');
      skipToFieldEnd(r);
      continue;
    }
    r.pos += 1;
    skipWs(r);
    // The emitter's own layout constant (`position: 'relative'`, pinned by
    // ts/test.ts) is presentation, not document material — skipped exactly,
    // never refused. Any other non-numeric style field still refuses below.
    if (key === 'position') {
      const ch = r.src[r.pos];
      if (ch === "'" || ch === '"') {
        const end = r.src.indexOf(ch, r.pos + 1);
        const literal = r.src.slice(r.pos + 1, end === -1 ? r.src.length : end);
        r.pos = end === -1 ? r.src.length : end + 1;
        if (literal === 'relative') {
          skipWs(r);
          if (r.src[r.pos] === ',') r.pos += 1;
          continue;
        }
        refuse(r, path, `style.${key}`, 'style field must be a number');
        skipToFieldEnd(r);
        continue;
      }
    }
    const value = readNumber(r);
    if (value === null) {
      refuse(r, path, `style.${key}`, 'style field must be a number');
      skipToFieldEnd(r);
      continue;
    }
    fields[key] = value;
    skipWs(r);
    if (r.src[r.pos] === ',') r.pos += 1;
  }
}

function parseAttrs(
  r: Reader,
  path: string,
): { readonly fields: Readonly<Record<string, number>>; readonly selfClosing: boolean } {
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
      refuse(r, path, `attr:${key}`, 'attribute without a value');
      continue;
    }
    r.pos += 1;
    skipWs(r);
    const q = r.src[r.pos];
    if (key === 'style' && q === '{') {
      r.pos += 1;
      skipWs(r);
      if (r.src[r.pos] === '{') parseStyleObject(r, path, fields);
      else refuse(r, path, 'style', 'style must be an object literal');
      skipWs(r);
      if (r.src[r.pos] === '}') r.pos += 1;
    } else if (key === 'data-path' || key === 'data-wire' || key === 'data-motion') {
      // The emitter's own identity markers — document identity, not document
      // material. Skipped like scaffolding; any other attribute still refuses.
      if (q === '"' || q === "'") {
        const end = r.src.indexOf(q, r.pos + 1);
        r.pos = end === -1 ? r.src.length : end + 1;
      } else {
        refuse(r, path, `attr:${key}`, 'attribute is not representable');
      }
    } else if (q === '{') {
      refuse(r, path, `prop:${key}`, 'expression prop is not representable');
      skipExpression(r);
    } else if (q === '"' || q === "'") {
      refuse(r, path, `prop:${key}`, 'prop value is not representable');
      const end = r.src.indexOf(q, r.pos + 1);
      r.pos = end === -1 ? r.src.length : end + 1;
    } else {
      refuse(r, path, `attr:${key}`, 'attribute is not representable');
    }
  }
}

function parseElement(r: Reader, path: string): ReactElementNode | null {
  const name = readName(r);
  if (name === '') {
    refuse(r, path, 'element', 'unreadable element name');
    return null;
  }
  if (/^[A-Z]/.test(name)) {
    refuse(r, path, `component:${name}`, 'component functions are not representable');
    skipSubtree(r, name);
    return null;
  }
  const children: ReactNode[] = [];
  const attrs = parseAttrs(r, path);
  if (attrs.selfClosing) {
    return { type: name, props: { style: attrs.fields }, children };
  }
  for (;;) {
    const lt = r.src.indexOf('<', r.pos);
    const brace = r.src.indexOf('{', r.pos);
    const next = lt === -1 ? brace : brace === -1 ? lt : Math.min(lt, brace);
    if (next === -1) {
      refuse(r, path, 'element', `unclosed element <${name}>`);
      return { type: name, props: { style: attrs.fields }, children };
    }
    if (r.src.slice(r.pos, next).trim() !== '') {
      refuse(r, path, 'text', 'text nodes are not representable');
    }
    r.pos = next;
    const c = r.src[r.pos];
    if (c === '{') {
      if (r.src[r.pos + 1] === '*') {
        r.pos += 2;
        skipToEndComment(r);
        if (r.src[r.pos] === '}') r.pos += 1;
        continue;
      }
      refuse(r, path, 'expression', 'expressions are not representable');
      skipExpression(r);
      continue;
    }
    if (r.src[r.pos + 1] === '!') {
      skipHtmlComment(r);
      continue;
    }
    if (r.src[r.pos + 1] === '/') {
      r.pos += 2;
      readName(r);
      skipWs(r);
      if (r.src[r.pos] === '>') r.pos += 1;
      return { type: name, props: { style: attrs.fields }, children };
    }
    r.pos += 1;
    const child = parseElement(r, `${path}/${children.length}`);
    if (child !== null) children.push(child);
  }
}

/**
 * Reads the root element of a page's source. Refusals carry full document paths
 * under `rootPath` so they read like every other refusal in the plan.
 */
export function readPage(source: string, rootPath = 'react/root'): ReadPageResult {
  const r: Reader = { src: source, pos: 0, refusals: [] };
  firstElementStart(r);
  const tree = parseElement(r, rootPath);
  if (tree === null && r.refusals.length === 0) {
    refuse(r, rootPath, 'element', 'no root element found in source');
  }
  return { tree, refusals: r.refusals };
}
