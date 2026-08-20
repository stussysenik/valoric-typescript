import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { directCreateStoryboard, validateStoryboard } from './storyboard.ts';

test('storyboard: direct-create names every window, typed action, precondition, outcome, and evidence path', () => {
  assert.equal(validateStoryboard(directCreateStoryboard), null);
  assert.deepEqual(
    directCreateStoryboard.actions.map((step) => step.action),
    ['open_document', 'create_component', 'connect_component', 'edit_layout', 'undo', 'reload', 'publish_offline'],
  );
  for (const step of directCreateStoryboard.actions) {
    assert.notEqual(step.window, '', `${step.action} names its visible window`);
    assert.notEqual(step.before, '', `${step.action} names its precondition`);
    assert.notEqual(step.expected, '', `${step.action} names its expected outcome`);
    assert.ok(step.evidence.length > 0, `${step.action} names evidence paths`);
  }
});

test('storyboard: invalid action is refused with its path', () => {
  const invalid = {
    ...directCreateStoryboard,
    actions: directCreateStoryboard.actions.map((step, index) =>
      index === 1 ? Object.assign({}, step, { action: 'raw_dom_click' }) : step,
    ),
  };
  assert.deepEqual(validateStoryboard(invalid), { rule: 'storyboard_action', path: 'actions/1/action' });
});
