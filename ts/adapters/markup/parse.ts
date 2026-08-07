//! ts/adapters/markup/parse.ts — the markup plan seam: `planMarkup` reads a
//! single-file component (svelte bare, vue under a transparent `<template>`)
//! into document events and named refusals, canonical x/y/w/h geometry. The
//! reader lives in read.ts; this file owns the kind-to-dialect mapping so the
//! emitter gate (ts/test-svelte-vue.ts) and the registry share one seam.

import type { ProjectionPlan } from '../contract.ts';
import { readMarkup, type MarkupDialect } from './read.ts';

export type MarkupKind = 'svelte' | 'vue';

const DIALECTS: Readonly<Record<MarkupKind, MarkupDialect>> = {
  svelte: {
    source: 'svelte',
    brace: 1,
    directives: ['on:', 'bind:', 'in:', 'out:', 'use:', 'transition:', 'animate:', 'class:'],
    transparent: null,
  },
  vue: {
    source: 'vue',
    brace: 2,
    directives: ['v-', ':', '@', '#'],
    transparent: 'template',
  },
};

/** Plans one markup source as document writes; `kind` is the dialect, `rootPath` the document root. */
export function planMarkup(input: string, kind: MarkupKind, rootPath: string): ProjectionPlan {
  return readMarkup(input, DIALECTS[kind], rootPath);
}
