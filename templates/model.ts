//! templates/model.ts — the typed template record (openspec/changes/templates,
//! spec Requirement 1).
//!
//! A template IS a document: canonical log events built through the typed
//! surface, integer fields only. The record carries its identity (id, root,
//! derivation rung) and its builder; the folded state and the ladder-coverage
//! record are MEASURED by the gate, never self-reported — a template that
//! claims a layer it does not exercise is a lie the gate refuses. The lineage
//! node (`meta/template/<id>`, field `rung`) rides in the log like every other
//! fact (CLAUDE.md §12): the derivation chain is document data.

import type { State } from '../ts/index.ts';

/** The five ladder layers (LAUNCH-01 "The depth guarantee"). */
export const LADDER_LAYERS = ['structure', 'content', 'design', 'style', 'motion'] as const;
export type TemplateLayer = (typeof LADDER_LAYERS)[number];

/** The ladder-coverage record — the gate's measurement, not the template's. */
export type TemplateLadder = Readonly<Record<TemplateLayer, boolean>>;

export function emptyLadder(): TemplateLadder {
  return { structure: false, content: false, design: false, style: false, motion: false };
}

/** The lineage node's path prefix — `meta/template/<id>`. */
export const LINEAGE_PATH = 'meta/template';

/** The version node (rung-10 law: version is document data, never caller). */
export const VERSION_PATH = 'meta/version';

/** The design-system node (design-system 2.1: `theme:active` in the closed set). */
export const THEME_PATH = 'theme:active';

/** The depth floor: a template emits at least this many components. */
export const MIN_COMPONENTS = 4;

/** A typed template: identity, derivation, builder. No coverage claims —
 * the gate measures the folded state. */
export interface Template {
  /** The registry id — also the lineage node's last path segment. */
  readonly id: string;
  /** The closed rung the template derives from (CLAUDE.md §12). */
  readonly rung: number;
  /** The rung's name, for the gate's report. */
  readonly rungName: string;
  /** The emit root — the node the emitted tree is rooted at. */
  readonly root: string;
  /** The canonical log events — the template IS this document. */
  readonly build: () => string;
}

/** The registry: the closed set of shipped templates. */
export function registry(templates: readonly Template[]): ReadonlyMap<string, Template> {
  return new Map(templates.map((t) => [t.id, t]));
}

/** Fold a template's log. Callers must `initWasm()` first. */
export function foldTemplate(t: Template, fold: (log: string) => State): State {
  return fold(t.build());
}
