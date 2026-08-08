//! ts/adapters/markup/index.ts — the svelte and vue importers, behind the
//! registry entry points (product-horizon adapter registries). The dialects
//! live in parse.ts: svelte spells `{#...}` blocks, `on:`-style directives
//! and single braces; vue spells `v-`/`:`/`@` directives, double braces and a
//! transparent `<template>` wrapper. Everything else is a named refusal —
//! nothing is dropped and nothing is guessed.

import type { Append, Importer, ProjectionPlan } from '../contract.ts';
import { planMarkup } from './parse.ts';
import type { MarkupKind } from './parse.ts';

function importerFor(kind: MarkupKind): Importer {
  const root = `${kind}/root`;
  return {
    source: kind,
    plan: (input: string): ProjectionPlan => planMarkup(input, kind, root),
    append: (append: Append, plan: ProjectionPlan, rootPath: string): number => {
      if (plan.events.length === 0 || plan.refusals.length > 0) return 0;
      append('mark_open', rootPath, {});
      for (const event of plan.events) {
        const mapped = event.path.startsWith(root) ? rootPath + event.path.slice(root.length) : event.path;
        append('set', mapped, event.fields);
      }
      append('mark_close', rootPath, {});
      return plan.events.length + 2;
    },
  };
}

export const svelteImporter: Importer = importerFor('svelte');
export const vueImporter: Importer = importerFor('vue');
