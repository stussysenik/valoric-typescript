//! CE-5: tokenizer for the `App` text-form grammar. A pure scanner — no
//! parsing, no refusal. Produces a flat token stream a view uses for syntax
//! highlighting and the editor uses for caret movement. The grammar is the one
//! `ir/text-form.ts` parses: directives (`@version`, `@cell`, `@clock`,
//! `@edge`), node kinds (`stack`, `text`, `button`, `input`, `each`, `img`,
//! `grid`, `screen`), `name = decl` headers, and the values inside
//! declarations (strings, numbers, identifiers, punctuation).

export type TokenKind =
  | 'directive' // @version, @cell, @clock, @edge
  | 'keyword' // stack, text, button, input, each, img, grid, screen
  | 'string' // "..." or '...'
  | 'number' // integer (optional leading -)
  | 'ident' // bare identifier (cell ids, dir/gap/act names, header names)
  | 'punct' // ( ) , =
  | 'comment' // #...
  | 'newline' // line terminator (\n or \r\n)
  | 'error'; // unrecognized character

export interface Token {
  readonly type: TokenKind;
  readonly value: string;
  /** 0-based line where the token starts. */
  readonly line: number;
  /** 0-based column where the token starts. */
  readonly column: number;
  /** Offset in the source where the token starts. */
  readonly start: number;
  /** Offset in the source where the token ends (exclusive). */
  readonly end: number;
}

const NODE_KINDS = new Set(['stack', 'text', 'button', 'input', 'each', 'img', 'grid', 'screen']);

export function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 0;
  let col = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i]!;
    const s = i;
    const sl = line;
    const sc = col;

    // newline (\n or \r\n)
    if (ch === '\r' || ch === '\n') {
      const lf = ch === '\r' && src[i + 1] === '\n' ? 2 : 1;
      tokens.push({ type: 'newline', value: src.slice(s, s + lf), line: sl, column: sc, start: s, end: s + lf });
      i += lf;
      line++;
      col = 0;
      continue;
    }

    // horizontal whitespace — skip (no token), advance column
    if (ch === ' ' || ch === '\t') {
      i++;
      col++;
      continue;
    }

    // comment to end of line
    if (ch === '#') {
      let j = i + 1;
      while (j < n && src[j] !== '\n' && src[j] !== '\r') j++;
      const w = j - i;
      tokens.push({ type: 'comment', value: src.slice(i, j), line: sl, column: sc, start: i, end: j });
      i = j;
      col += w;
      continue;
    }

    // directive @ident
    if (ch === '@') {
      let j = i + 1;
      while (j < n && isIdentChar(src[j]!)) j++;
      const w = j - i;
      tokens.push({ type: 'directive', value: src.slice(i, j), line: sl, column: sc, start: i, end: j });
      i = j;
      col += w;
      continue;
    }

    // string
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < n && src[j] !== q) {
        if (src[j] === '\\') j++; // skip escaped char
        j++;
      }
      if (j < n) j++; // include closing quote when present
      const w = j - i;
      tokens.push({ type: 'string', value: src.slice(i, j), line: sl, column: sc, start: i, end: j });
      i = j;
      col += w;
      continue;
    }

    // number (optional leading -)
    if (isDigit(ch) || (ch === '-' && isDigit(src[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < n && isDigit(src[j]!)) j++;
      const w = j - i;
      tokens.push({ type: 'number', value: src.slice(i, j), line: sl, column: sc, start: i, end: j });
      i = j;
      col += w;
      continue;
    }

    // identifier or keyword
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentChar(src[j]!)) j++;
      const word = src.slice(i, j);
      const w = j - i;
      tokens.push({
        type: NODE_KINDS.has(word) ? 'keyword' : 'ident',
        value: word,
        line: sl,
        column: sc,
        start: i,
        end: j,
      });
      i = j;
      col += w;
      continue;
    }

    // punctuation
    if (ch === '(' || ch === ')' || ch === ',' || ch === '=') {
      tokens.push({ type: 'punct', value: ch, line: sl, column: sc, start: i, end: i + 1 });
      i++;
      col++;
      continue;
    }

    // anything else — error token (one char), so the stream still covers input
    tokens.push({ type: 'error', value: ch, line: sl, column: sc, start: i, end: i + 1 });
    i++;
    col++;
  }

  return tokens;
}

function isDigit(c: string): boolean {
  return c >= '0' && c <= '9';
}
function isIdentStart(c: string): boolean {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_';
}
function isIdentChar(c: string): boolean {
  return isIdentStart(c) || isDigit(c);
}
