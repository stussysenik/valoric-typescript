//! The text-import materialization law (openspec/changes/text, spec scenario
//! "plain text folds as one content node"): markup text imports as a
//! `content:` path, and the FOLD must hold it as a node. The core's fold law
//! (core/src/fold.rs) materializes nothing from an empty `{}` set — so an
//! importer that pushes empty fields silently drops every imported text and
//! the fold/coalesce pair disagree (the lane-24 property). This gate pins the
//! importer's materializer field and the full import -> fold -> emit chain.

import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { foldEvents, type Kind } from './index.ts';
import { importSource } from './adapters/registry.ts';
import { emitReactFiles } from './adapters/react/emit.ts';

interface EventRecord {
  readonly kind: Kind;
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

function importText(source: string, input: string, root: string): { records: readonly EventRecord[]; log: string } {
  const records: EventRecord[] = [];
  importSource(
    (kind, path, fields) => records.push({ kind, path, fields }),
    source,
    input,
    root,
  );
  const log = records
    .map((a, i) => JSON.stringify({ seq: i, t: 1000 + i, w: 'import', kind: a.kind, payload: { path: a.path, fields: a.fields } }))
    .join('\n');
  return { records, log };
}

describe('text import materialization', () => {
  it('the importer sets a materializer field so the fold holds the text node', () => {
    const { records } = importText('svelte', '<div>Hello World</div>', 'root');
    const content = records.find((r) => r.path.startsWith('content:'));
    assert.ok(content, 'the importer emits a content path');
    assert.ok(
      Object.keys(content!.fields).length > 0,
      'the content node carries a real field — an empty {} set folds to nothing (core fold law)',
    );
  });

  it('import -> fold holds the text as a node (spec scenario)', () => {
    const { log } = importText('svelte', '<div>Hello World</div>', 'root');
    const state = foldEvents(log);
    const texts = Object.keys(state).filter((p) => p.startsWith('content:'));
    assert.equal(texts.length, 1, 'the folded state holds the text as a node');
    assert.match(texts[0]!, /^content:.*Hello%20World$/);
  });

  it('import -> fold -> emit renders the imported text', () => {
    const { log } = importText('svelte', '<div>Hello World</div>', 'svelte/root');
    const state = foldEvents(log);
    const files = emitReactFiles(state, 'svelte/root');
    const rootFile = files.find((f) => f.path === 'svelte/root.jsx');
    assert.ok(rootFile, 'the root emits');
    assert.ok(rootFile!.body.includes('Hello World'), 'the imported text renders after a fold');
  });
});
