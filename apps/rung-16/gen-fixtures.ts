//! apps/rung-16/gen-fixtures.ts — the freeze corpus provenance (venues spec,
//! hardware/spec.md §2 "a named fixture set, not a promise"). Every fixture
//! is a canonical v0.1.0 log produced by the tree's OWN engines (LogEngine
//! append, the same writer the faces use) — the corpus is real document
//! bytes, never hand-written JSON. `rung12-scene.ndjson` is the literal log
//! the rung-12 build shipped to its dist (provenance: apps/rung-12/dist/
//! data.json); the rest are generated here once, deterministically, and
//! frozen on disk. The suite asserts canonicality on every run.

import { LogEngine, initWasm } from '../../ts/canvas/binding.ts';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

await initWasm();

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
mkdirSync(OUT, { recursive: true });

/** One writer's gesture through the standard verbs — the canonical shape. */
function gesture(engine: LogEngine, t: number, w: 'human' | 'golem' | 'import', path: string, fields: Readonly<Record<string, number>>): void {
  engine.append(t, w, 'mark_open', path, {});
  engine.append(t, w, 'set', path, fields);
  engine.append(t, w, 'mark_close', path, {});
}

/** The launch-style document: a root, two boxes, a wire between them, a
 * motion token on box/1.x, and an expr clock — the face's constructs. */
function launchDoc(): string {
  const engine = new LogEngine();
  engine.append(1000, 'human', 'mark_open', 'doc', {});
  engine.append(1000, 'human', 'set', 'doc', { tag: 0, x: 0, y: 0, w: 640, h: 480 });
  engine.append(1000, 'human', 'set', 'doc/box/1', { tag: 1, x: 40, y: 40, w: 120, h: 80 });
  engine.append(1000, 'human', 'set', 'doc/box/2', { tag: 2, x: 40, y: 200, w: 120, h: 80 });
  engine.append(1000, 'human', 'mark_close', 'doc', {});
  gesture(engine, 2000, 'human', 'wire:doc/box/1.x->doc/box/2.x', { active: 1 });
  gesture(engine, 3000, 'human', 'motion:doc/box/1.x', { active: 1, start: 40, end: 320, duration: 1000, curve: 0 });
  gesture(engine, 4000, 'golem', 'expr/clock', { kind: 3, value: 0 });
  const log = engine.events();
  engine.free();
  return log;
}

/** The cross-verb document: boxes, wires, motions, and an expr tree, every
 * (path, field) pair written once — field-disjoint by construction, the
 * shuffle law's domain (test-convergence precedent). */
function crossVerbDoc(): string {
  const engine = new LogEngine();
  const push = (t: number, w: 'human' | 'golem' | 'import', path: string, fields: Readonly<Record<string, number>>): void => {
    gesture(engine, t, w, path, fields);
  };
  push(1000, 'human', 'box/0', { tag: 0, x: 10, y: 20, w: 100, h: 60 });
  push(1100, 'human', 'box/1', { tag: 1, x: 130, y: 20, w: 100, h: 60 });
  push(1200, 'human', 'box/2', { tag: 2, x: 250, y: 20, w: 100, h: 60 });
  push(2000, 'human', 'wire:box/0.x->box/1.x', { active: 1 });
  push(2100, 'human', 'wire:box/1.x->box/2.x', { active: 1 });
  push(3000, 'golem', 'motion:box/0.x', { active: 1, start: 10, end: 300, duration: 800, curve: 1 });
  push(4000, 'golem', 'expr/e0', { kind: 2, op: 0 });
  push(4001, 'golem', 'expr/e0/0', { kind: 0, value: 5 });
  push(4002, 'golem', 'expr/e0/1', { kind: 1, 'target:box/0.x': 1 });
  const log = engine.events();
  engine.free();
  return log;
}

/** The offline-collision document: two devices, same field, LWW decided —
 * the real document a relay serves (merge law's domain). */
function collisionDoc(): string {
  const engine = new LogEngine();
  gesture(engine, 1000, 'human', 'doc/box/1', { x: 10, y: 20 });
  gesture(engine, 2000, 'golem', 'doc/box/1', { x: 15 });
  gesture(engine, 3000, 'import', 'doc/box/2', { y: 7 });
  const log = engine.events();
  engine.free();
  return log;
}

/** The rung-12 scene, verbatim — the literal log from apps/rung-12/dist/
 * data.json, provenance pinned by this file's header. */
function rung12Scene(): string {
  const data = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'rung-12', 'dist', 'data.json'), 'utf8')) as { log: string };
  return data.log;
}

const fixtures: Readonly<Record<string, string>> = {
  'blank.ndjson': '',
  'launch-doc.ndjson': launchDoc(),
  'cross-verb.ndjson': crossVerbDoc(),
  'collision.ndjson': collisionDoc(),
  'rung12-scene.ndjson': rung12Scene(),
};

for (const [name, log] of Object.entries(fixtures)) {
  writeFileSync(join(OUT, name), log);
  console.log(`fixture ${name}: ${log.length} bytes, ${log.length === 0 ? 0 : log.trimEnd().split('\n').length} events`);
}
