//! apps/rung-06/test.ts — the rung's red-first repro (openspec/changes/rung-06,
//! task 1.1). The falsifiable claim, asserted before the rung code lands:
//! one document folds once, emits to react + svelte + vue deterministically,
//! and a leaf node's emit re-imports to the same document events — no bridge,
//! sync, or export anywhere in the loop.
//!
//! RED NOW: the rung's app files (emit.ts, host pages) do not exist yet; the
//! first run fails to import them. The emitters and importers it dispatches
//! through are closed and unchanged — the rung adds no grammar and no target
//! logic; it only proves the registry's loop on one document.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, type Kind, type State } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { importSource, registry } from '../../ts/adapters/registry.ts';
import { ROOT, LEAVES, buildMultiSurfaceLog } from './document.ts';

/** The append sink the rung test drives — the same shape a human drag takes. */
interface EventRecord {
  readonly kind: Kind;
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

function collector(): { readonly records: EventRecord[]; append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void } {
  const records: EventRecord[] = [];
  return {
    records,
    append: (kind, path, fields) => records.push({ kind, path, fields }),
  };
}

function setEvents(records: readonly EventRecord[]): ReadonlyArray<{ readonly path: string; readonly fields: Readonly<Record<string, number>> }> {
  return records.filter((r) => r.kind === 'set').map((r) => ({ path: r.path, fields: r.fields }));
}

const TARGETS = ['react', 'svelte', 'vue'] as const;

function extOf(id: (typeof TARGETS)[number]): string {
  return id === 'react' ? 'jsx' : id;
}

function entryOf(id: (typeof TARGETS)[number]): (typeof registry)[number] {
  const entry = registry.find((e) => e.id === id);
  assert.ok(entry !== undefined, `${id} is a registered target`);
  assert.ok(entry.emit !== undefined, `${id} is an implemented emitter`);
  assert.ok(entry.importer !== undefined, `${id} carries a registered importer`);
  return entry;
}

test('rung-06 one document: the pointed document folds grammar-valid with exactly the pointed nodes', async () => {
  await initWasm();
  const log = buildMultiSurfaceLog();
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the one document folds grammar-valid');
  assert.deepEqual(
    Object.keys(state).toSorted(),
    [ROOT, ...LEAVES.map((l) => l.path)],
    'the folded state carries exactly root + the two leaves — rung06_one_document',
  );
  assert.equal(state[ROOT]?.['tag'], 0, 'the root carries its tag');
  for (const leaf of LEAVES) {
    assert.deepEqual(
      state[leaf.path],
      { tag: leaf.tag, x: leaf.x, y: leaf.y, w: leaf.w, h: leaf.h },
      `${leaf.path} carries exactly its pointed geometry`,
    );
  }
});

for (const id of TARGETS) {
  test(`rung-06 emit ${id}: identical state emits identical bytes, one file per node, data-path survives`, async () => {
    await initWasm();
    const state = foldEvents(buildMultiSurfaceLog());
    const emit = entryOf(id).emit!;
    const first = emit(state, ROOT);
    const second = emit(state, ROOT);
    assert.deepEqual(second, first, `${id} emit is deterministic (byte-identical on repeat)`);

    const paths = first.map((f) => f.path).toSorted();
    assert.deepEqual(
      paths,
      [ROOT, ...LEAVES.map((l) => l.path)].map((p) => `${p}.${extOf(id)}`),
      `${id} emits exactly one file per node path`,
    );
    for (const file of first) {
      assert.ok(file.body.length > 0, `${file.path} is non-empty`);
      if (id === 'react') {
        assert.ok(file.body.includes(`data-path="${file.path.slice(0, -extOf(id).length - 1)}"`), 'react keeps document identity in data-path');
      }
    }
  });
}

for (const id of TARGETS) {
  test(`rung-06 leaf round trip ${id}: an emitted leaf re-imports to the same document events`, async () => {
    await initWasm();
    const state = foldEvents(buildMultiSurfaceLog());
    const emit = entryOf(id).emit!;
    const files = emit(state, ROOT);

    for (const leaf of LEAVES) {
      const file = files.find((f) => f.path === `${leaf.path}.${extOf(id)}`);
      assert.ok(file !== undefined, `${leaf.path} emits a leaf file`);

      const rec = collector();
      const plan = importSource(rec.append, id, file.body, leaf.path);
      assert.deepEqual(plan.refusals, [], `${id} emitted leaf re-imports with zero refusals`);
      assert.deepEqual(
        setEvents(rec.records),
        [{ path: leaf.path, fields: { tag: leaf.tag, x: leaf.x, y: leaf.y, w: leaf.w, h: leaf.h } }],
        `${id} re-import appends exactly the original leaf's document events`,
      );
    }
  });
}

test('rung-06 refusal: an unregistered source refuses by name and appends zero bytes', async () => {
  await initWasm();
  const rec = collector();
  const plan = importSource(rec.append, 'origami', '<div></div>', ROOT);
  assert.deepEqual(plan.events, [], 'nothing is planned');
  assert.equal(plan.refusals.length, 1, 'the refusal is named');
  assert.equal(plan.refusals[0]?.reason, 'unregistered_source', 'the refusal names the registry law');
  assert.deepEqual(rec.records, [], 'a refused source appends zero bytes');
});

test('rung-06 refusal: a registered entry without an importer refuses no_importer, zero bytes', async () => {
  await initWasm();
  const rec = collector();
  const plan = importSource(rec.append, 'next', '<div></div>', ROOT);
  assert.deepEqual(plan.events, [], 'nothing is planned');
  assert.equal(plan.refusals.length, 1, 'the refusal is named');
  assert.equal(plan.refusals[0]?.reason, 'no_importer', 'the refusal distinguishes registered-but-importerless');
  assert.deepEqual(rec.records, [], 'a refused source appends zero bytes');
});

test('rung-06 refusal: a full-tree re-import refuses its component references by name, the root re-imports identically', async () => {
  await initWasm();
  const state = foldEvents(buildMultiSurfaceLog());
  const emit = entryOf('react').emit!;
  const files = emit(state, ROOT);
  const rootFile = files.find((f) => f.path === `${ROOT}.jsx`);
  assert.ok(rootFile !== undefined, 'the root emits');

  const rec = collector();
  const plan = importSource(rec.append, 'react', rootFile.body, ROOT);
  const componentRefusals = plan.refusals.filter((r) => r.construct.startsWith('component:'));
  assert.ok(componentRefusals.length > 0, 'component references refuse by name — the full-tree round trip is NOT claimed');
  assert.deepEqual(
    setEvents(rec.records).find((e) => e.path === ROOT),
    { path: ROOT, fields: { tag: 0, x: 0, y: 0, w: 320, h: 240 } },
    'the representable root re-imports identically — the refused construct changes zero bytes of its own',
  );
});

/** The emitted tree is a pure projection of the folded state — the rung's
 * emitted apps hold no second model of the document. */
test('rung-06 projection: the emitted bodies derive from the state alone, no log or fold terms', async () => {
  await initWasm();
  const state: State = foldEvents(buildMultiSurfaceLog());
  for (const id of TARGETS) {
    const files = entryOf(id).emit!(state, ROOT);
    const body = files.map((f) => f.body).join('\n');
    assert.ok(!body.includes('foldEvents'), `${id} emitted source never folds`);
    assert.ok(!body.includes('parse_log'), `${id} emitted source never parses a log`);
  }
});
