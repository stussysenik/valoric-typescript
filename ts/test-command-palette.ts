import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { commandIntent, commandsForPage } from './workspace/commands.ts';

test('command palette exposes only commands for the active page', () => {
  assert.ok(commandsForPage('design').includes('Insert'));
  assert.ok(commandsForPage('logic').includes('Reset'));
  assert.ok(commandsForPage('motion').includes('Play'));
  assert.equal(commandIntent('design', 'Play'), null);
});

test('command palette resolves page and action intents', () => {
  assert.deepEqual(commandIntent('design', 'Logic'), { kind: 'page', page: 'logic' });
  assert.deepEqual(commandIntent('motion', 'Play'), { kind: 'action', name: 'Play' });
  assert.deepEqual(commandIntent('logic', 'Palette'), { kind: 'action', name: 'Palette' });
});
