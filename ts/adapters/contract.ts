//! The import contract (openspec/changes/import-any) — the seam that makes
//! "any codebase is a projection" (VISION.md §4) mechanical.
//!
//! A foreign source is projected, not copied: every construct it can hold becomes a
//! document write (a path and integer fields), and everything else is named in a
//! refusal report. The importer never constructs state — it only appends through the
//! same sink a human drag takes, and the sink stamps `w: "import"` on the events.
//! Nothing downstream can tell imported material from authored material.

import type { Kind } from '../index.ts';

/** One document write: a path and integer fields. */
export interface ProjectionEvent {
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

/** Something the document cannot represent, named with the reason. */
export interface Refusal {
  readonly path: string;
  readonly construct: string;
  readonly reason: string;
}

/** The projection of one foreign source into document writes. */
export interface ProjectionPlan {
  readonly events: readonly ProjectionEvent[];
  readonly refusals: readonly Refusal[];
}

/** The append sink every importer writes through — the same path a human drag takes. */
export type Append = (
  kind: Kind,
  path: string,
  fields: Readonly<Record<string, number>>,
) => void;

/**
 * One importer per foreign source (react today; figma, tokens, schema tomorrow).
 * `plan` reads the source's text; `append` writes the plan through the sink.
 */
export interface Importer {
  readonly source: string;
  plan(input: string): ProjectionPlan;
  append(append: Append, plan: ProjectionPlan, rootPath: string): number;
}
