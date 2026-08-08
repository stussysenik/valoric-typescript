import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { readMarkup } from './read.ts';

const DUMMY_DIALECT = {
  source: 'svelte' as const,
  brace: 1 as const,
  directives: ['on:', 'bind:'],
  transparent: null,
};

describe('markup/read: text imports', () => {
  it('encodes plain text into content:<node-path>/<escaped>', () => {
    const src = '<div>Hello World</div>';
    const res = readMarkup(src, DUMMY_DIALECT, 'root');
    assert.deepEqual(res.refusals, []);
    assert.ok(res.events.some((e) => e.path === 'content:root/Hello%20World'));
  });

  it('encodes special characters', () => {
    const src = '<div>Café and other things!</div>';
    const res = readMarkup(src, DUMMY_DIALECT, 'root');
    assert.deepEqual(res.refusals, []);
    assert.ok(res.events.some((e) => e.path.startsWith('content:root/Caf%C3%A9')));
  });

  it('refuses text longer than 256 characters', () => {
    const text = 'A'.repeat(257);
    const src = `<div>${text}</div>`;
    const res = readMarkup(src, DUMMY_DIALECT, 'root');
    assert.ok(res.refusals.some((r) => r.construct === 'text' && r.reason === 'text node exceeds 256 characters'));
  });
});
