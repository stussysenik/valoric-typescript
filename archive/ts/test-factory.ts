import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { closeChange, closeTask, declaredGate, listTasks, resolveTask } from '../tasks/factory.ts';

const markdown = '- [ ] first task\n  - Verify: `true`\n- [x] finished task\n';

test('factory lists and resolves one unchecked task', () => {
  assert.deepEqual(listTasks(markdown), [
    { line: 1, label: 'first task', checked: false },
    { line: 3, label: 'finished task', checked: true },
  ]);
  const task = resolveTask(markdown, 'first');
  assert.equal(declaredGate(markdown, task), 'true');
  assert.equal(closeTask(markdown, task), '- [x] first task\n  - Verify: `true`\n- [x] finished task\n');
});

test('factory finds the Verify line below a wrapped multi-line label', () => {
  const wrapped =
    '- [ ] 1.1 The label wraps prose at seventy characters or so and\n' +
    '      continues over several lines like this one does, which used to\n' +
    '      push the Verify line past the old four-line window.\n' +
    '  - Verify: `echo gate-found`\n';
  const task = resolveTask(wrapped, 'wraps prose');
  assert.equal(declaredGate(wrapped, task), 'echo gate-found');
});

test('factory refuses an already closed or ambiguous task', () => {
  assert.throws(() => resolveTask(markdown, 'finished'), /already closed/);
  assert.throws(() => resolveTask('- [ ] task one\n- [ ] task another\n', 'task'), /ambiguous/);
});

test('factory leaves all records unchanged when the declared gate fails', () => {
  const root = mkdtempSync(join(tmpdir(), 'valoric-factory-'));
  mkdirSync(join(root, 'openspec/changes/demo'), { recursive: true });
  mkdirSync(join(root, 'tasks'));
  writeFileSync(join(root, 'openspec/changes/demo/tasks.md'), '- [ ] demo task\n  - Verify: `false`\n');
  writeFileSync(join(root, 'tasks/state.json'), '{"gates":{}}\n');
  writeFileSync(join(root, 'tasks/session.log'), 'before\n');
  writeFileSync(join(root, 'tasks/SESSION.json'), '[]\n');
  const before = ['openspec/changes/demo/tasks.md', 'tasks/state.json', 'tasks/session.log', 'tasks/SESSION.json']
    .map((path) => readFileSync(join(root, path), 'utf8'));

  assert.throws(() => closeChange(root, 'demo', 'demo task'), /gate failed/);
  const after = ['openspec/changes/demo/tasks.md', 'tasks/state.json', 'tasks/session.log', 'tasks/SESSION.json']
    .map((path) => readFileSync(join(root, path), 'utf8'));
  assert.deepEqual(after, before);
});
