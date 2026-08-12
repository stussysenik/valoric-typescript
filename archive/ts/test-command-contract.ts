//! The web leg of the haxe-unification 1.4 slice (NOTES.md "1.4 LOCK"): the
//! command and locator contract on the TypeScript seam. The registry data
//! (commands.json) mirrors the pin's Shell.table(BNone) rows; the diffable
//! contract — registry, stable paths, relationship edges — is written where
//! the gate cuts the face leg's sections and diffs them byte-identical. The
//! refusals are this seam's own: unknown command and unknown path, both
//! before anything can dispatch or append.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foldEvents } from './index.ts';
import { projectCounter } from './adapters/haxe/project.ts';
import {
  contractLines, parseApp, resolveCommand, locate, registryLines, type App,
} from './adapters/haxe/commands.ts';

const log = readFileSync(new URL('./adapters/haxe/fixtures/counter-log.ndjson', import.meta.url), 'utf8');
const out = new URL('../scratch/gate/commands-web.out', import.meta.url);
const shared = new URL('../scratch/gate/counter-app.json', import.meta.url);

function app(): App {
  // The same canonical bytes the face leg reads as "shared" — the projection
  // of the folded event stream, byte-identical to the pin's counter.json.
  return parseApp(projectCounter(foldEvents(log)));
}

test('web leg: the registry is the ⌘K doorway and resolves by name', () => {
  const rows = registryLines();
  assert.equal(rows.includes('Commands|k|View'), true, 'the Commands row carries the k chord');
  assert.equal(resolveCommand('Commands').key, 'k');
  assert.equal(resolveCommand('Undo').key, 'z');
  assert.equal(resolveCommand('Publish').menu, 'File');
});

test('web leg: an off-table command refuses by name before dispatch', () => {
  let dispatched = false;
  try {
    resolveCommand('Nonsense');
    dispatched = true;
  } catch (e) {
    assert.match(String(e), /command:unknown/);
  }
  assert.equal(dispatched, false, 'a refused command never reaches dispatch');
});

test('web leg: stable paths resolve and unknown paths refuse by name', () => {
  const a = app();
  const cnt = locate(a, 'cnt');
  assert.equal(cnt.id, 'cnt');
  assert.equal(cnt.k, 'text');
  assert.equal(locate(a, 'col').k, 'stack');
  assert.throws(() => locate(a, 'nope'), /locator:unknown/);
});

test('web leg: the three contract sections are printed for the gate diff', () => {
  const a = app();
  const lines = contractLines(a);
  assert.equal(lines.includes('col|Column'), true);
  assert.equal(lines.includes('cnt|Label'), true);
  assert.equal(lines.includes('{"dst":"cnt","fn":"show-int","slot":"text","src":"count"}'), true);
  mkdirSync(dirname(fileURLToPath(out)), { recursive: true });
  writeFileSync(out, lines.join('\n') + '\n');
  // The face leg reads the same bytes this seam folded — self-contained gate.
  mkdirSync(dirname(fileURLToPath(shared)), { recursive: true });
  writeFileSync(shared, projectCounter(foldEvents(log)));
});
