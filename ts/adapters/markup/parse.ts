//! ts/adapters/markup/parse.ts — single-file-component markup as document
//! writes. The subset: lowercase elements with a numeric `style` string,
//! nested children. Everything else an SFC carries — text, expressions,
//! svelte blocks, components, string props — is refused by name, so nothing
//! is dropped silently and nothing is guessed. The template region differs by
//! framework: vue wraps markup in `<template>`, svelte carries it bare with
//! `<script>`/`<style>` blocks beside it.

import type { ProjectionEvent, ProjectionPlan, Refusal } from '../contract.ts';
import { GEOMETRY_ALIAS, STYLE_KEYS, TAGS } from './tags.ts';

export type MarkupKind = 'svelte' | 'vue';

interface Reader {
  readonly src: string;
  pos: number;
  readonly refusals: Refusal[];
}

const NAME_RE = /[A-Za-z_][A-Za-z0-9_.:-]*/;
const NUMBER_RE = /-?\d+(?:\.\d+)?/;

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

function skipHtmlComment(r: Reader): void {
  const end = r.src.indexOf('-->', r.pos);
  r.pos = end === -1 ? r.src.length : end + 3;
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
      const child = r.src.slice(lt + 1).match(NAME_RE)?.[0] ?? '';
      r.pos = lt + 1 + child.length;
      depth += 1;
    } else {
      r.pos = lt + 1;
    }
  }
  skipWs(r);
  if (r.src[r.pos] === '>') r.pos += 1;
}

/** `style="left: 10px; top: 20px"` — numeric declarations, px only, integer-typed. */
function parseStyle(r: Reader, path: string, fields: Record<string, number>): void {
  const q = r.src[r.pos];
  const end = r.src.indexOf(q, r.pos + 1);
  const body = r.src.slice(r.pos + 1, end === -1 ? r.src.length : end);
  r.pos = end === -1 ? r.src.length : end + 1;
  for (const decl of body.split(';')) {
    const colon = decl.indexOf(':');
    if (colon === -1) {
      if (decl.trim() !== '') refuse(r, path, 'style', 'declaration without a value');
      continue;
    }
    const key = decl.slice(0, colon).trim();
    if (!(STYLE_KEYS as readonly string[]).includes(key)) {
      refuse(r, path, `style.${key}`, 'style field is not representable');
      continue;
    }
    const raw = decl.slice(colon + 1).trim();
    const m = NUMBER_RE.exec(raw);
    const rest = raw.slice(m === null ? 0 : m[0].length).trim();
    if (m === null || (rest !== '' && rest !== 'px')) {
      refuse(r, path, `style.${key}`, 'style field must be a finite number in px');
      continue;
    }
    fields[GEOMETRY_ALIAS[key] ?? key] = Math.trunc(Number(m[0]));
  }
}

function parseAttrs(r: Reader, path: string, fields: Record<string, number>): boolean {
  for (;;) {
    skipWs(r);
    const c = r.src[r.pos];
    if (c === '>') {
      r.pos += 1;
      return false;
    }
    if (c === '/') {
      r.pos += 1;
      if (r.src[r.pos] === '>') r.pos += 1;
      return true;
    }
    const key = readName(r);
    if (key === '') {
      refuse(r, path, 'attribute', 'unreadable attribute');
      return false;
    }
    skipWs(r);
    if (r.src[r.pos] !== '=') {
      refuse(r, path, `attr:${key}`, 'attribute without a value');
      continue;
    }
    r.pos += 1;
    skipWs(r);
    const q = r.src[r.pos];
    if (key === 'style' && (q === '"' || q === "'")) {
      r.pos += 1;
      parseStyle(r, path, fields);
    } else if (q === '"' || q === "'") {
      refuse(r, path, `prop:${key}`, 'prop value is not representable');
      const end = r.src.indexOf(q, r.pos);
      r.pos = end === -1 ? r.src.length : end + 1;
    } else if (q === '{') {
      refuse(r, path, `prop:${key}`, 'expression prop is not representable');
      skipExpression(r);
    } else {
      refuse(r, path, `attr:${key}`, 'attribute is not representable');
    }
  }
}

function parseElement(r: Reader, path: string, events: ProjectionEvent[]): void {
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
  const tag = TAGS.get(name);
  if (tag === undefined) {
    refuse(r, path, `element:${name}`, 'tag is not representable');
    skipSubtree(r);
    return;
  }
  const fields: Record<string, number> = { tag };
  const selfClosing = parseAttrs(r, path, fields);
  events.push({ path, fields });
  if (selfClosing) return;
  let index = 0;
  for (;;) {
    const lt = r.src.indexOf('<', r.pos);
    if (lt === -1) {
      refuse(r, path, 'element', `unclosed element <${name}>`);
      return;
    }
    if (r.src.slice(r.pos, lt).trim() !== '') refuse(r, path, 'text', 'text nodes are not representable');
    r.pos = lt;
    if (r.src[r.pos + 1] === '!') {
      skipHtmlComment(r);
      continue;
    }
    if (r.src[r.pos + 1] === '/') {
      r.pos += 2;
      readName(r);
      skipWs(r);
      if (r.src[r.pos] === '>') r.pos += 1;
      return;
    }
    if (r.src[r.pos + 1] === '{') {
      if (r.src[r.pos + 2] === '#') {
        const block = /^[a-z]+/.exec(r.src.slice(r.pos + 3))?.[0] ?? 'unknown';
        refuse(r, path, `block:${block}`, 'svelte block is not representable');
      } else {
        refuse(r, path, 'expression', 'expressions are not representable');
      }
      skipExpression(r);
      continue;
    }
    r.pos += 1;
    parseElement(r, `${path}/${index}`, events);
    index += 1;
  }
}

/** Jumps to the first `<` that starts an element (name follows). */
function firstElementStart(r: Reader): boolean {
  while (r.pos < r.src.length) {
    const lt = r.src.indexOf('<', r.pos);
    if (lt === -1) return false;
    const ch = r.src[lt + 1];
    if (ch !== undefined && ch !== '/' && ch !== '!' && NAME_RE.test(ch)) {
      r.pos = lt + 1;
      return true;
    }
    r.pos = lt + 1;
  }
  return false;
}

/** Removes `<script ...>...</script>` and `<style ...>...</style>` blocks (svelte). */
function stripBlocks(input: string): string {
  let out = input;
  for (;;) {
    const m = /<(script|style)[\s>]/.exec(out);
    if (m === null) return out;
    const close = out.indexOf(`</${m[1]}>`, m.index);
    if (close === -1) return out;
    out = out.slice(0, m.index) + out.slice(close + m[1]!.length + 3);
  }
}

/** The markup body for the framework: vue's `<template>` section, svelte's bare markup. */
export function markupBody(input: string, kind: MarkupKind, refusals: Refusal[], rootPath: string): string {
  if (kind === 'vue') {
    const open = /<template[\s>]/.exec(input);
    if (open === null) {
      refuse(refusalsRef, rootPath, 'template', 'vue sfc has no template section');
      return '';
    }
    ...
  }
}
