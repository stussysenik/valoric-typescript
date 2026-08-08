import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { emitReactFiles } from './adapters/react/emit.ts';
import { emitFlutterFiles } from './adapters/flutter/emit.ts';
import type { State } from './index.ts';

describe('emit text', () => {
  it('renders content paths as text in react', () => {
    const state: State = {
      'root': { tag: 0 },
      'content:root/Hello%20World': {}
    };
    const files = emitReactFiles(state, 'root');
    const rootFile = files.find(f => f.path === 'root.jsx');
    assert.ok(rootFile);
    assert.ok(rootFile.body.includes('{"Hello World"}'));
  });

  it('renders content paths as text in flutter', () => {
    const state: State = {
      'root': { tag: 0 },
      'content:root/Hello%20World': {}
    };
    const files = emitFlutterFiles(state, 'root');
    const rootFile = files.find(f => f.path === 'root.dart');
    assert.ok(rootFile);
    assert.ok(rootFile.body.includes('Text("Hello World")'));
  });
});
