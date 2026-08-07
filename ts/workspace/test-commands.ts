//! The shell command registry (workspace task 10.1, D38): one table of
//! `{id, label}` rows per page, ids hierarchical (`page.*`, `panel.*`),
//! dispatch by id or by title through one seam, and a panel or a device
//! added to its source arrives dispatched — nothing to keep in step.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { registryForPage, resolveCommand, panelIdsForPage, pageIdFor, type CommandPage, type CommandId } from './commands.ts';

const COMMON = ['page.design', 'page.logic', 'page.motion', 'undo', 'redo', 'zoom.in', 'zoom.out', 'fit', 'rulers', 'publish'];

test('registry: every page carries the page rows, its own verbs, its panels, and the common rows', () => {
  const design = registryForPage('design').map((c) => c.id);
  assert.deepEqual(design, ['insert', 'panel.layers', 'panel.inspector', ...COMMON], 'Design rows');
  const logic = registryForPage('logic').map((c) => c.id);
  assert.deepEqual(logic, ['reset', 'preview', 'panel.palette', 'panel.inspector', ...COMMON], 'Logic rows');
  const motion = registryForPage('motion').map((c) => c.id);
  assert.deepEqual(motion, ['play', 'panel.layers', 'panel.inspector', ...COMMON], 'Motion rows');
});

test('registry: ids are unique, dotted, and lowercase — bare words and capitals refuse', () => {
  for (const page of ['design', 'logic', 'motion'] as const) {
    const ids = registryForPage(page).map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, `${page}: ids are unique`);
    for (const id of ids) {
      assert.ok(/^[a-z]+(\.[a-z]+)?$/.test(id), `${page}: "${id}" is dotted lowercase`);
    }
  }
});

test('registry: a row has a title that resolves back to its own id', () => {
  for (const page of ['design', 'logic', 'motion'] as const) {
    for (const row of registryForPage(page)) {
      const resolved = resolveCommand(page, row.label);
      assert.ok(resolved !== null, `${page}: "${row.label}" resolves`);
      assert.equal(resolved.id, row.id, `${page}: "${row.label}" resolves to ${row.id}`);
    }
  }
});

test('registry: resolveCommand refuses a command the page does not carry', () => {
  assert.equal(resolveCommand('design', 'play'), null, 'Play is not a Design command');
  assert.equal(resolveCommand('logic', 'insert'), null, 'Insert is not a Logic command');
  assert.equal(resolveCommand('design', 'panel.palette'), null, 'Palette is a Logic panel, not a Design one');
  assert.equal(resolveCommand('motion', 'reset'), null, 'Reset is not a Motion command');
});

test('panel ids are one per side, derived from the page — a panel added to a page arrives dispatched', () => {
  assert.deepEqual(panelIdsForPage('design'), { left: 'panel.layers', right: 'panel.inspector' });
  assert.deepEqual(panelIdsForPage('logic'), { left: 'panel.palette', right: 'panel.inspector' });
  assert.deepEqual(panelIdsForPage('motion'), { left: 'panel.layers', right: 'panel.inspector' });
  assert.equal(pageIdFor('design'), 'page.design');
  assert.equal(pageIdFor('logic'), 'page.logic');
  assert.equal(pageIdFor('motion'), 'page.motion');
});

test('registry: every page verb id is dispatched exactly by that page (one implementation)', () => {
  const verbs: Record<CommandPage, CommandId> = { design: 'insert', logic: 'reset', motion: 'play' };
  for (const page of ['design', 'logic', 'motion'] as const) {
    const ids = registryForPage(page).map((c) => c.id);
    const own = verbs[page];
    assert.ok(ids.includes(own), `${page} carries its own verb ${own}`);
    for (const other of ['design', 'logic', 'motion'] as const) {
      if (other === page) continue;
      assert.ok(!registryForPage(other).map((c) => c.id).includes(own), `${own} leaks into ${other}`);
    }
  }
});
