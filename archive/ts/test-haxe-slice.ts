//! The node leg of the haxe-unification 1.3 slice (NOTES.md "1.3 LOCK").
//! Same canonical event bytes the Haxe face consumes, folded by the Rust
//! kernel (WASM), projected to App bytes — byte-identical to the pin's own
//! counter.json — then written where the face leg reads them as "shared".

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foldEvents, canonicalizeLog, validateState, LogEngine, type State } from './index.ts';
import { projectCounter } from './adapters/haxe/project.ts';

const log = readFileSync(new URL('./adapters/haxe/fixtures/counter-log.ndjson', import.meta.url), 'utf8');
const golden = readFileSync(new URL('../sibling/valoric/kernel/tests/golden/counter.json', import.meta.url), 'utf8');
const out = new URL('../scratch/gate/counter-app.json', import.meta.url);

test('node leg: the fixture folds to five stable counter paths', () => {
  const state: State = foldEvents(log);
  assert.deepEqual(state, {
    'counter:count': { init: 0, ty: 1, value: 0 },
    'counter:cnt': { kind: 2, pos: 0 },
    'counter:inc': { act: 1, kind: 4, label: 1, pos: 16 },
    'counter:col': { dir: 1, gap: 1, kids: 2 },
    'counter:edge': { dst: 0, fn: 1, slot: 1, src: 0 },
  });
});

test('node leg: the fixture is canonical and grammar-valid', () => {
  assert.equal(canonicalizeLog(log), log, 'the fixture must already be canonical');
  assert.equal(validateState(foldEvents(log)), null);
});

test('node leg: the projection is byte-identical to the pin counter.json', () => {
  const bytes = projectCounter(foldEvents(log));
  assert.equal(bytes, golden, 'the projection must equal the pin bytes, not merely parse');
  assert.equal(bytes.endsWith('\n'), false, 'the bind is 325 bytes, no trailing newline');
});

test('node leg: the projected bytes are written for the face leg', () => {
  mkdirSync(dirname(fileURLToPath(out)), { recursive: true });
  writeFileSync(out, projectCounter(foldEvents(log)));
});

test('node leg: a typed edit folds to value=1', () => {
  const engine = new LogEngine();
  try {
    engine.append(6, 'human', 'set', 'counter:count', { value: 1 });
    assert.equal(foldEvents(engine.events())['counter:count']?.value, 1);
  } finally {
    engine.free();
  }
});

test('node leg: a float edit is refused before any version appends', () => {
  const engine = new LogEngine();
  try {
    assert.throws(
      () => engine.append(6, 'human', 'set', 'counter:count', { value: 2.5 }),
      /Floats are rejected/,
    );
    assert.equal(engine.len(), 0, 'the refusal must leave the log untouched');
  } finally {
    engine.free();
  }
});

test('node leg: the projection refuses malformed states by name', () => {
  const state = foldEvents(log);
  const withCol = (kids: number) => ({ ...state, 'counter:col': { ...state['counter:col']!, kids } });
  const withEdge = (src: number) => ({ ...state, 'counter:edge': { ...state['counter:edge']!, src } });
  const withKind = (kind: number) => ({ ...state, 'counter:cnt': { ...state['counter:cnt']!, kind } });
  assert.throws(() => projectCounter(withCol(3)), /projection:kids_mismatch/);
  assert.throws(() => projectCounter(withEdge(9)), /projection:missing_node/);
  assert.throws(() => projectCounter(withKind(9)), /projection:unknown_code/);
});
