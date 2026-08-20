//! IR-3 gate: every TS adapter emitter consumes the canonical `App`, not
//! flat `State`. Each adapter's `emitXApp(app)` entry walks the typed tree and
//! produces one source file per node path. No adapter imports the runtime
//! fold (`binding.ts` `fold_events`) directly — that seam belongs to the
//! importer, not the emitter (SR-2). The document the emitter walks is the
//! canonical IR `toApp` produces, so the two IRs meet at this boundary.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { App, Node, ChildEntry, Cell } from '../../ts/ir/toApp.ts';
import { emitReactApp } from '../../ts/adapters/react/emit.ts';
import { emitFlutterApp } from '../../ts/adapters/flutter/emit.ts';
import { emitSvelteFilesApp } from '../../ts/adapters/svelte/emit.ts';
import { emitVueFilesApp } from '../../ts/adapters/vue/emit.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADAPTER_DIR = path.resolve(__dirname, '../../ts/adapters');

const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const posOf = (i: number): string => `a${POS_DIGITS[i]}`;
const kid = (id: string, k: Node['k'], i: number): ChildEntry => ({ id, pos: posOf(i), k, style: {}, role: 'none' });
const textNode = (id: string, content: string): Node => ({ id, style: {}, role: 'none', k: { tag: 'NText', content } });

// A canonical App: a stack root carrying a text title and a button, with one
// cell the button's action binds. This is the same shape the round-trip
// fixtures exercise — here it is the emitter's input, not the converter's.
const fixtureApp: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 } satisfies Cell],
  edges: [],
  clock: null,
  root: {
    id: 'root',
    style: { x: 0, y: 0, w: 320, h: 480 },
    role: 'none',
    k: {
      tag: 'NStack',
      dir: 'v',
      gap: 'within',
      kids: [
        kid('root/title', { tag: 'NText', content: 'Hello' }, 0),
        kid('root/btn', { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, 1),
      ],
    },
  },
};

// react/flutter layer ephemeral render-time projections (wire/motion/text)
// on top of the canonical App; svelte/vue read only the tree. The IR-3
// contract is "consume App" — projections are an optional second argument,
// so the wrapper supplies empty ones (no wires in a bare fixture).
const emptyProjections = {
  wires: new Map(),
  motions: new Map(),
  clicks: new Set(),
  displays: new Map(),
  texts: new Map(),
  layouts: new Map(),
};

interface AdapterCase {
  readonly id: 'react' | 'flutter' | 'svelte' | 'vue';
  readonly emit: (app: App, rootPath: string) => ReadonlyArray<{ readonly path: string; readonly body: string }>;
  readonly ext: string;
}

const CASES: readonly AdapterCase[] = [
  { id: 'react', emit: (app, root) => emitReactApp(app, emptyProjections, root), ext: 'jsx' },
  { id: 'flutter', emit: (app, root) => emitFlutterApp(app, emptyProjections, root), ext: 'dart' },
  { id: 'svelte', emit: emitSvelteFilesApp, ext: 'svelte' },
  { id: 'vue', emit: emitVueFilesApp, ext: 'vue' },
];

for (const c of CASES) {
  test(`IR-3: ${c.id} emits one file per node from a canonical App`, () => {
    const files = c.emit(fixtureApp, 'root');
    assert.ok(files.length >= 3, `${c.id} emits root + title + button (got ${files.length})`);
    const paths = files.map((f) => f.path).sort();
    assert.deepEqual(paths, [...paths].sort(), `${c.id} paths are unique`);
    assert.ok(files.every((f) => f.body.length > 0), `${c.id} files are non-empty`);
    const root = files.find((f) => f.path === `root.${c.ext}`);
    assert.ok(root, `${c.id} emits the root component`);
    // The button's document identity survives the emit (data-path on react,
    // comment-path on flutter/svelte, the import line on all of them).
    const joined = files.map((f) => f.body).join('\n');
    assert.ok(joined.includes('root/btn'), `${c.id} carries the button node`);
    assert.ok(joined.includes('root/title'), `${c.id} carries the text node`);
  });
}

test('IR-3: no adapter imports the runtime fold (binding.ts fold_events) directly', () => {
  // The emitter's only seam to the canonical IR is `toApp`; reading the
  // runtime fold is the importer's job (SR-2). Grep the adapter sources.
  const adapterFiles = fs
    .readdirSync(ADAPTER_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      fs
        .readdirSync(path.join(ADAPTER_DIR, d.name))
        .filter((f) => f === 'emit.ts')
        .map((f) => path.join(ADAPTER_DIR, d.name, f)),
    );
  assert.ok(adapterFiles.length >= 4, 'found the four adapter emitters');
  for (const file of adapterFiles) {
    const src = fs.readFileSync(file, 'utf8');
    assert.ok(
      !/from\s+['"][^'"]*binding\.ts['"]/.test(src) && !/fold_events/.test(src),
      `${path.basename(path.dirname(file))} must not read the runtime fold directly`,
    );
  }
});

test('IR-3: a single-Node App (text leaf) emits exactly one file per adapter', () => {
  const leaf: App = {
    v: 0, cells: [], edges: [], clock: null,
    root: textNode('page', 'solo'),
  };
  for (const c of CASES) {
    const files = c.emit(leaf, 'page');
    assert.equal(files.length, 1, `${c.id}: a leaf emits exactly one file`);
    assert.equal(files[0]!.path, `page.${c.ext}`, `${c.id}: the leaf is the root component`);
    assert.ok(files[0]!.body.includes('solo'), `${c.id}: the text payload renders`);
  }
});
