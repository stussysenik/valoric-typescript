//! The target registry (product-horizon: "Add adapter registries"). Every
//! target and provider language the workbench may publish to is a registry
//! entry with a fixture and a contract. Implemented entries carry a live
//! emitter; registered entries declare the document they must be able to
//! hold and the obligation a future emitter must meet. Core never spells an
//! entry id — ts/test-registry.ts proves that mechanically.

import type { State } from '../index.ts';
import type { Append, Importer, ProjectionEvent, ProjectionPlan } from './contract.ts';
import { emitFlutterFiles } from './flutter/emit.ts';
import { reactImporter, emitReactFiles } from './react/index.ts';
import { emitSvelteFiles } from './svelte/emit.ts';
import { svelteImport } from './svelte/import.ts';
import { emitVueFiles } from './vue/emit.ts';
import { vueImport } from './vue/import.ts';
import { tokenImporter } from './tokens/import.ts';

/** One emitted source file: a target path and its body. */
export interface TargetFile {
  readonly path: string;
  readonly body: string;
}

/** What an entry is: a live emitter, a data provider, or a research interchange. */
export type RegistryKind = 'emitter' | 'provider' | 'research';

/** One registry entry: the id, the kind, the obligation, and the document it claims. */
export interface RegistryEntry {
  readonly id: string;
  readonly kind: RegistryKind;
  readonly contract: string;
  readonly fixture: readonly ProjectionEvent[];
  readonly emit?: (state: State, rootPath: string) => readonly TargetFile[];
  readonly importer?: Importer;
}

export const registry: readonly RegistryEntry[] = [
  {
    id: 'react',
    kind: 'emitter',
    contract:
      'imports a constrained React subset as document writes and emits deterministic JSX from the folded state; unsupported constructs are named refusals',
    fixture: [
      { path: 'react/root', fields: { tag: 0, x: 10, y: 20, w: 100, h: 60 } },
      { path: 'react/root/0', fields: { tag: 1, x: 14, y: 24, w: 40, h: 20 } },
    ],
    emit: (state, rootPath) => emitReactFiles(state, rootPath),
    importer: reactImporter,
  },
  {
    id: 'flutter',
    kind: 'emitter',
    contract:
      'emits deterministic Dart widgets from the folded state with Stack/Positioned for children; geometry maps to .0 doubles',
    fixture: [
      { path: 'flutter/root', fields: { tag: 0, x: 10, y: 20, w: 100, h: 60 } },
      { path: 'flutter/root/0', fields: { tag: 1, x: 14, y: 24, w: 40, h: 20 } },
    ],
    emit: (state, rootPath) => emitFlutterFiles(state, rootPath),
  },
  {
    id: 'svelte',
    kind: 'emitter',
    contract:
      'imports a .svelte single-file component as document writes with named refusals and emits a .svelte component tree from the folded state with the same per-path determinism as react and flutter',
    fixture: [
      { path: 'svelte/panel', fields: { tag: 0, x: 0, y: 0, w: 240, h: 160 } },
      { path: 'svelte/panel/0', fields: { tag: 1, x: 8, y: 8, w: 96, h: 32 } },
    ],
    emit: (state, rootPath) => emitSvelteFiles(state, rootPath),
    importer: svelteImport,
  },
  {
    id: 'vue',
    kind: 'emitter',
    contract:
      'imports a .vue single-file component as document writes with named refusals and emits a .vue single-file component from the folded state with the same per-path determinism as react and flutter',
    fixture: [
      { path: 'vue/page', fields: { tag: 0, x: 0, y: 0, w: 320, h: 480 } },
      { path: 'vue/page/0', fields: { tag: 1, x: 12, y: 12, w: 120, h: 48 } },
      { path: 'vue/page/1', fields: { tag: 2, x: 12, y: 64, w: 120, h: 32 } },
    ],
    emit: (state, rootPath) => emitVueFiles(state, rootPath),
    importer: vueImport,
  },
  {
    id: 'tokens',
    kind: 'emitter',
    contract:
      'imports a design-token JSON file as theme: document writes with named refusals (packed 0xRRGGBB colors, integer px/ms) and the token seam resolves the folded values; a token the closed set cannot hold refuses by name, zero bytes',
    fixture: [
      { path: 'theme/color/bg', fields: { value: 0x0e0e10 } },
      { path: 'theme/type/body', fields: { value: 13 } },
      { path: 'theme/motion/base', fields: { value: 150 } },
    ],
    importer: tokenImporter,
  },
  {
    id: 'next',
    kind: 'emitter',
    contract:
      'when implemented, emits a Next route from the folded state with the same per-path determinism as react and flutter',
    fixture: [
      { path: 'next/route', fields: { tag: 0, x: 0, y: 0, w: 1024, h: 768 } },
      { path: 'next/route/0', fields: { tag: 3, x: 0, y: 0, w: 1024, h: 64 } },
    ],
  },
  {
    id: 'python',
    kind: 'provider',
    contract:
      'when implemented, serves typed, versioned snapshots through the resource seam — the server is a cache, never the source of truth',
    fixture: [
      { path: 'python/orders', fields: { tag: 0, x: 0, y: 0, w: 400, h: 300 } },
      { path: 'python/orders/0', fields: { tag: 1, x: 16, y: 16, w: 368, h: 48 } },
      { path: 'python/orders/1', fields: { tag: 2, x: 16, y: 80, w: 368, h: 32 } },
    ],
  },
  {
    id: 'haxe',
    kind: 'research',
    contract:
      'when implemented, interchanges canonical log bytes with the Haxe kernel so the research tree and the runtime read the same document',
    fixture: [
      { path: 'haxe/probe', fields: { tag: 0, x: 0, y: 0, w: 640, h: 480 } },
      { path: 'haxe/probe/0', fields: { tag: 1, x: 24, y: 24, w: 200, h: 96 } },
    ],
  },
];

export function entry(id: string): RegistryEntry | undefined {
  return registry.find((e) => e.id === id);
}

/**
 * The registry-level import dispatch: plan the source through the entry's
 * importer and append it through the same sink a human drag takes. The
 * refusal is named by what is missing: a source with no registry entry is
 * `unregistered_source`; a registered entry without an importer is
 * `no_importer`. Nothing is appended either way.
 */
export function importSource(append: Append, source: string, input: string, rootPath: string): ProjectionPlan {
  const planned = planSource(source, input, rootPath);
  // A component-reference refusal is the expected multi-file-emit case: one emitted
  // file cannot contain its sibling components, so refusing them must not block the
  // representable nodes (the root) from appending. Every other refusal means this file
  // cannot carry the construct — bail, byte-neutral. The markup importer's append
  // already bails on any refusal (markup/index.ts), so this guard only changes react.
  if (planned.refusals.some((r) => !r.construct.startsWith('component:'))) return planned;
  const found = entry(source);
  const importer = found?.importer;
  if (importer === undefined) return planned;
  importer.append(append, planned, rootPath);
  return planned;
}

/** Plans a source without touching the append sink. This is the intake preview seam. */
export function planSource(source: string, input: string, rootPath: string): ProjectionPlan {
  const found = entry(source);
  const importer = found?.importer;
  if (importer === undefined) {
    return {
      events: [],
      refusals: [{ path: rootPath, construct: source, reason: found === undefined ? 'unregistered_source' : 'no_importer' }],
    };
  }
  const planned = importer.plan(input);
  return planned;
}

/** The ids the core must never spell; next uses the framework spelling, not Iterator::next. */
export const BLIND_NEEDLES: readonly string[] = [
  'react',
  'flutter',
  'svelte',
  'vue',
  'python',
  'haxe',
  'expo',
  'lua',
  'gsap',
  'origami',
  'widget',
  'jsx',
  'nextjs',
] as const;
