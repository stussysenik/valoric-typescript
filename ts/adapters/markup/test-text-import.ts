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
    assert.ok(res.refusals.some((r) => r.construct === 'text' && r.reason === 'text exceeds the 256-byte encoded cap'));
  });

  it('measures the cap on the encoded segment — one definition with core', () => {
    // 85 accented chars are 85 UTF-16 units but 510 encoded bytes; the core
    // cap counts the encoded segment (grammar.rs text.len()), so the importer
    // must refuse at the same boundary or the import folds into a refusal
    // (sweep-13 FINDING 1).
    const text = 'é'.repeat(85);
    const src = `<div>${text}</div>`;
    const res = readMarkup(src, DUMMY_DIALECT, 'root');
    assert.ok(
      res.refusals.some((r) => r.construct === 'text' && r.reason === 'text exceeds the 256-byte encoded cap'),
      'importer refuses before core does',
    );
  });
});
