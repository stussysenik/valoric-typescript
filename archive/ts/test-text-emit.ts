import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { emitReactFiles } from './adapters/react/emit.ts';
import { emitFlutterFiles } from './adapters/flutter/emit.ts';
import { emitSvelteFiles } from './adapters/svelte/emit.ts';
import { emitVueFiles } from './adapters/vue/emit.ts';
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

  it('renders content paths as text in svelte', () => {
    const state: State = {
      'root': { tag: 0 },
      'content:root/Hello%20World': {}
    };
    const files = emitSvelteFiles(state, 'root');
    const rootFile = files.find(f => f.path === 'root.svelte');
    assert.ok(rootFile);
    assert.ok(rootFile.body.includes('Hello World'));
  });

  it('renders content paths as text in vue', () => {
    const state: State = {
      'root': { tag: 0 },
      'content:root/Hello%20World': {}
    };
    const files = emitVueFiles(state, 'root');
    const rootFile = files.find(f => f.path === 'root.vue');
    assert.ok(rootFile);
    assert.ok(rootFile.body.includes('Hello World'));
  });

  it('never crashes on malformed or surrogate escapes in the state', () => {
    // The emit boundary is a pure function over any State: hostile-but-
    // folded bytes must render nothing, never throw (sweep-13 FINDING 2).
    const state: State = {
      'root': { tag: 0 },
      'content:root/100%': {},
      'content:root/%ED%A0%80': {},
    };
    assert.doesNotThrow(() => emitReactFiles(state, 'root'));
    assert.doesNotThrow(() => emitFlutterFiles(state, 'root'));
    assert.doesNotThrow(() => emitSvelteFiles(state, 'root'));
    assert.doesNotThrow(() => emitVueFiles(state, 'root'));
    const files = emitReactFiles(state, 'root');
    const rootFile = files.find(f => f.path === 'root.jsx');
    assert.ok(rootFile);
    assert.ok(!rootFile.body.includes('100%'), 'hostile text is omitted, not rendered');
    assert.ok(!rootFile.body.includes('\uFFFD'), 'surrogate text is omitted, not rendered');
  });
});
