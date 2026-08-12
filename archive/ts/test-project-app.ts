//! IR-5 gate driver (invoked by tests/haxe/project-app.sh). Builds a
//! fixture App — the same shape the adapter emitters and the round-trip
//! fixtures exercise — and runs `projectApp`, which serializes it to the
//! canonical Haxe JSON and shells out to the headless `ProjectApp.hx` runner.
//! Passes when the Haxe face parses the App and `Emit.project` yields at least
//! one Unit with a non-empty body (the canvas rendered >=1 box). A Haxe
//! refusal (rule `projection:haxe_refusal`) fails the gate with the message.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { projectApp } from './adapters/haxe/project.ts';
import type { App, Cell, ChildEntry, Node } from './ir/toApp.ts';

const kid = (id: string, k: Node['k'], pos: string): ChildEntry => ({
  id,
  pos,
  k,
  style: {},
  role: 'none',
});

const textNode = (id: string, content: string): Node => ({
  id,
  style: {},
  role: 'none',
  k: { tag: 'NText', content },
});

// A stack root carrying a text title and a button that binds a counter cell.
const fixture: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 } satisfies Cell],
  edges: [],
  clock: null,
  root: {
    id: 'root',
    style: {},
    role: 'none',
    k: {
      tag: 'NStack',
      dir: 'v',
      gap: 'within',
      kids: [
        kid('root/title', textNode('root/title', 'Hello').k, 'a0'),
        kid(
          'root/btn',
          {
            tag: 'NButton',
            label: '+1',
            act: { tag: 'incr', cell: 'count' },
          },
          'a1',
        ),
      ],
    },
  },
};

test('IR-5: projectApp runs the canonical Haxe Emit and renders >=1 box', () => {
  const units = projectApp(fixture);
  assert.ok(Array.isArray(units), 'projectApp returns an array');
  assert.ok(units.length >= 1, `canvas rendered >=1 box (got ${units.length})`);
  assert.ok(
    units.every((u) => typeof u.path === 'string' && typeof u.body === 'string'),
    'every unit has a string path and body',
  );
  assert.ok(
    units.some((u) => u.body.length > 0),
    'at least one unit has a non-empty body (a box rendered)',
  );
});
