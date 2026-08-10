//! The shell's persist seam law (sweep 7 FINDING 1, the io-persistence
//! class the rung-07 journal path already refuses): a rejected save at the
//! shell's settle points must be named `persist_failed` at the seam — the
//! in-memory log stays authoritative, the store keeps its last settled
//! snapshot, the next settle point retries, and the surface's status line
//! restates the name. The bare fire-and-forget (`void saveDocument`) is the
//! defect class: a rejection became an unhandled promise rejection and the
//! disk silently held an older log.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('shell: no bare fire-and-forget save remains — every save settles through the named seam', () => {
  const src = readFileSync('ts/workspace/shell.ts', 'utf8');
  const bare = src.indexOf('void saveDocument(');
  assert.equal(bare, -1, 'the bare fire-and-forget save is a defect');
});

test('shell: the persist seam names a rejected save persist_failed', () => {
  const src = readFileSync('ts/workspace/shell.ts', 'utf8');
  const seam = src.indexOf('function persist(): void');
  assert.ok(seam >= 0, 'the persist seam exists');
  assert.ok(src.indexOf('rule: "persist_failed"') >= 0, 'the seam names persist_failed');
  const routed = src.indexOf('settlePersist(saveDocument(io, log.events()))');
  assert.ok(routed > seam, 'persist() settles the save through the named seam');
});

test('shell: the project-switch save settles through the same named seam', () => {
  const src = readFileSync('ts/workspace/shell.ts', 'utf8');
  const openProject = src.indexOf('function openProject(');
  assert.ok(openProject >= 0, 'openProject exists');
  const switchSave = src.indexOf('settlePersist(saveDocument(previous, log.events()))');
  assert.ok(switchSave > openProject, 'the switch path saves the previous project through the named seam');
});
