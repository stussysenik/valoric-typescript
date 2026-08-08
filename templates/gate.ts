//! templates/gate.ts — the depth gate (openspec/changes/templates, spec
//! Requirement 2–5).
//!
//! Every refusal names its rule; nothing below the boundary is guessed. The
//! gate measures the folded state itself: lineage, version, component count,
//! ladder coverage, determinism. A template that self-reports nothing — the
//! ladder record is derived here, so a template cannot lie about its depth.
//! The report prints what it did not prove: the visual verdict is the user's.

import type { State, Refusal } from '../ts/index.ts';
import { validateState } from '../ts/index.ts';
import { emitReactFiles } from '../ts/adapters/react/emit.ts';
import {
  LINEAGE_PATH,
  MIN_COMPONENTS,
  THEME_PATH,
  VERSION_PATH,
  emptyLadder,
  type Template,
  type TemplateLadder,
  type TemplateLayer,
} from './model.ts';

/** A named gate refusal — rule and the path that failed. */
export interface GateRefusal {
  readonly rule: string;
  readonly path: string;
}

export type GateResult =
  | {
      readonly ok: true;
      readonly id: string;
      readonly nodes: number;
      readonly components: number;
      readonly bytes: number;
      readonly ladder: TemplateLadder;
      readonly refusal: null;
    }
  | {
      readonly ok: false;
      readonly id: string;
      readonly nodes: number;
      readonly components: number;
      readonly bytes: number;
      readonly refusal: GateRefusal;
    };

const GEOMETRY_KEYS = ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const;

/** The mutable builder shape — `emptyLadder()` returns it, callers see readonly. */
type MutableLadder = { -readonly [K in TemplateLayer]: boolean };

function isStructureNode(path: string): boolean {
  return !path.startsWith('meta/') && !path.startsWith('expr/') && !path.startsWith('wire:') && !path.startsWith('motion:');
}

/** Measure the five ladder layers from the folded state — the gate's own
 * measurement, never the template's claim. */
export function measureLadder(state: State, components: number): TemplateLadder {
  const ladder = emptyLadder() as MutableLadder;
  ladder.structure = components >= MIN_COMPONENTS;
  for (const path of Object.keys(state)) {
    const fields = state[path]!;
    if (path.startsWith('expr/')) {
      const lastSeg = path.slice(path.lastIndexOf('/') + 1);
      if (fields['kind'] === 1 && /^\d+$/.test(lastSeg) === false) {
        ladder.content = true;
      }
      if (fields['kind'] === 3) ladder.motion = true;
      continue;
    }
    if (path === THEME_PATH && typeof fields['active'] === 'number') {
      ladder.design = true;
      continue;
    }
    if (path.startsWith('motion:') && fields['active'] === 1) {
      ladder.motion = true;
      continue;
    }
    if (isStructureNode(path) && GEOMETRY_KEYS.some((k) => typeof fields[k] === 'number')) {
      ladder.style = true;
    }
  }
  return ladder;
}

function emittedBytes(files: readonly { path: string; body: string }[]): number {
  return files.reduce((acc, f) => acc + f.path.length + f.body.length, 0);
}

/** The one gate: fold, validate, derive, version, emit, count, measure,
 * re-emit — every step named, the first failure refused. */
export function gateTemplate(t: Template, fold: (log: string) => State): GateResult {
  const state = fold(t.build());

  const inner = validateState(state);
  if (inner !== null) {
    return refusal(t, state, inner, 'template_folds_invalid');
  }

  const lineage = state[`${LINEAGE_PATH}/${t.id}`];
  if (lineage === undefined || typeof lineage['rung'] !== 'number') {
    return refusal(t, state, { rule: 'lineage_absent', path: `${LINEAGE_PATH}/${t.id}` }, 'template_not_derived');
  }

  const version = state[VERSION_PATH];
  if (version === undefined || typeof version['major'] !== 'number') {
    return refusal(t, state, { rule: 'version_absent', path: VERSION_PATH }, 'template_missing_version');
  }

  const files = emitReactFiles(state, t.root);
  const components = files.length;
  if (components < MIN_COMPONENTS) {
    return refusal(t, state, { rule: `${components} < ${MIN_COMPONENTS}`, path: t.root }, 'template_below_depth');
  }

  const bytes = emittedBytes(files);
  const ladder = measureLadder(state, components);

  const again = fold(t.build());
  const filesAgain = emitReactFiles(again, t.root);
  if (emittedBytes(filesAgain) !== bytes || filesAgain.length !== files.length) {
    return refusal(t, state, { rule: 'bytes_drifted', path: t.root }, 'template_deterministic_drift');
  }

  return { ok: true, id: t.id, nodes: Object.keys(state).length, components, bytes, ladder, refusal: null };
}

function refusal(t: Template, state: State, inner: Refusal, rule: string): GateResult {
  return {
    ok: false,
    id: t.id,
    nodes: Object.keys(state).length,
    components: 0,
    bytes: 0,
    refusal: { rule, path: inner.path },
  };
}

/** The registry gate: every template gated, and the union of the measured
 * ladders covers all five layers (spec Requirement 4). */
export function gateRegistry(
  templates: readonly Template[],
  fold: (log: string) => State,
): {
  readonly ok: boolean;
  readonly results: readonly GateResult[];
  readonly union: TemplateLadder;
  readonly missing: readonly TemplateLayer[];
} {
  const results = templates.map((t) => gateTemplate(t, fold));
  const union = emptyLadder() as MutableLadder;
  for (const r of results) {
    if (!r.ok) continue;
    for (const layer of Object.keys(union) as TemplateLayer[]) {
      if (r.ladder[layer]) union[layer] = true;
    }
  }
  const missing = (Object.keys(union) as TemplateLayer[]).filter((l) => !union[l]);
  return { ok: missing.length === 0 && results.every((r) => r.ok), results, union, missing };
}
