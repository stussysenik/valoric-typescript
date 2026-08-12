//! CE-5 gate: the `App` text-form tokenizer. A pure scanner — no parse, no
//! refusal. Produces a flat token stream (kind + value + line/column/offset)
//! a view uses for syntax highlighting and the editor for caret movement.
//! The grammar is the one `ir/text-form.ts` parses.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { tokenize, type Token } from '../../ts/editor/tokenize.ts';

const SRC = [
  '@version 0',
  '@cell count int 0',
  '# a comment',
  'root = stack(v, 2)',
  '  0 = text("Hello")',
  '  1 = button("+1", incr(count))',
].join('\n');

function find(tokens: Token[], type: Token['type'], value: string): Token | undefined {
  return tokens.find(t => t.type === type && t.value === value);
}

test('CE-5: directives tokenize with @', () => {
  const toks = tokenize(SRC);
  const v = find(toks, 'directive', '@version');
  assert.ok(v, '@version directive');
  assert.equal(v!.line, 0);
  assert.equal(v!.column, 0);
  assert.ok(find(toks, 'directive', '@cell'), '@cell directive');
});

test('CE-5: node kinds tokenize as keywords', () => {
  const toks = tokenize(SRC);
  assert.ok(find(toks, 'keyword', 'stack'), 'stack keyword');
  assert.ok(find(toks, 'keyword', 'text'), 'text keyword');
  assert.ok(find(toks, 'keyword', 'button'), 'button keyword');
});

test('CE-5: strings, numbers, idents, punctuation', () => {
  const toks = tokenize(SRC);
  assert.ok(find(toks, 'string', '"Hello"'), 'string literal');
  assert.ok(find(toks, 'number', '0'), 'number 0');
  assert.ok(find(toks, 'number', '2'), 'number 2');
  assert.ok(find(toks, 'ident', 'count'), 'ident');
  assert.ok(find(toks, 'ident', 'v'), 'dir ident');
  assert.ok(find(toks, 'ident', 'incr'), 'act ident');
  assert.ok(find(toks, 'punct', '('), 'open paren');
  assert.ok(find(toks, 'punct', ','), 'comma');
  assert.ok(find(toks, 'punct', ')'), 'close paren');
  assert.ok(find(toks, 'punct', '='), 'equals');
});

test('CE-5: comment is one token to end of line', () => {
  const toks = tokenize(SRC);
  const c = find(toks, 'comment', '# a comment');
  assert.ok(c, 'comment token');
  // comment is on line 2, the next token (root) is on line 3
  const root = find(toks, 'ident', 'root');
  assert.equal(root!.line, 3, 'root follows the comment line');
});

test('CE-5: newlines are tracked and line/column advance correctly', () => {
  const toks = tokenize(SRC);
  const newlines = toks.filter(t => t.type === 'newline');
  // SRC is 6 lines joined by \n → 5 separators (no trailing newline)
  assert.equal(newlines.length, 5, 'six lines joined by \\n → five newlines');
  // 'root' is the first token on line 3 → column 0
  const root = find(toks, 'ident', 'root')!;
  assert.equal(root.line, 3);
  assert.equal(root.column, 0);
  // line 4 is '  0 = text("Hello")': 2-space indent + '0 = ' (4) → text at col 6
  const text = find(toks, 'keyword', 'text')!;
  assert.equal(text.line, 4);
  assert.equal(text.column, 6);
});

test('CE-5: tokens are non-overlapping, in order, and span the input', () => {
  const toks = tokenize(SRC);
  // Whitespace is skipped (not emitted), so non-ws tokens are NOT necessarily
  // byte-contiguous — but they must be monotonic and non-overlapping, and the
  // token ranges plus the skipped whitespace together cover the whole input.
  for (let k = 1; k < toks.length; k++) {
    assert.ok(toks[k]!.start >= toks[k - 1]!.end, `token ${k} non-overlapping`);
  }
  assert.equal(toks[0]!.start, 0, 'first token at offset 0');
  assert.equal(toks[toks.length - 1]!.end, SRC.length, 'last token ends at input end');
});

test('CE-5: unrecognized characters become error tokens (no throw)', () => {
  const toks = tokenize('root = text(`hi`)');
  const bt = toks.filter(t => t.type === 'error' && t.value === '`');
  assert.equal(bt.length, 2, 'each backtick is its own error token');
  // backticks are not quote chars in this grammar, so `hi` tokenizes as an
  // ident between two error tokens — the whole input is still covered.
  assert.ok(toks.some(t => t.type === 'ident' && t.value === 'hi'), 'inner ident still tokenized');
  // offsets still cover the full input despite the error tokens
  assert.equal(toks[0]!.start, 0);
  assert.equal(toks[toks.length - 1]!.end, 'root = text(`hi`)'.length);
});

test('CE-5: empty input yields no tokens', () => {
  assert.deepEqual(tokenize(''), []);
});

test('CE-5: \r\n is one newline token and resets column', () => {
  const toks = tokenize('a\r\nb');
  const nl = toks.find(t => t.type === 'newline');
  assert.ok(nl, 'newline token for CRLF');
  assert.equal(nl!.value, '\r\n', 'CRLF is one token');
  const b = toks.find(t => t.type === 'ident' && t.value === 'b');
  assert.equal(b!.line, 1);
  assert.equal(b!.column, 0, 'column resets after CRLF');
});
