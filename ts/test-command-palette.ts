import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { resolveCommand, registryForPage } from './workspace/commands.ts';

test('command palette exposes only commands for the active page', () => {
  assert.ok(registryForPage('design').some((c) => c.id === 'insert'));
  assert.ok(registryForPage('logic').some((c) => c.id === 'reset'));
  assert.ok(registryForPage('motion').some((c) => c.id === 'play'));
  assert.equal(resolveCommand('design', 'play'), null);
});

test('command palette resolves by id and by title through the one seam', () => {
  assert.deepEqual(resolveCommand('design', 'page.logic'), { id: 'page.logic', label: 'Logic' });
  assert.deepEqual(resolveCommand('motion', 'play'), { id: 'play', label: 'Play' });
  assert.deepEqual(resolveCommand('logic', 'Palette'), { id: 'panel.palette', label: 'Palette' });
});
