//! ts/layout/solver.ts — the rung-09 cold solver (openspec/changes/rung-09,
//! specs/roundtrip/spec.md §2). GIVEN a folded state carrying constraints,
//! WHEN a projection asks for the layout at a size, THEN the solver reads the
//! state through the typed seam and returns solved integer geometry for every
//! box — deterministically: the same document at the same projection size
//! solves to the same geometry twice, byte-identical; different projection
//! sizes solve to different geometry from the same document (T14); the log
//! carries constraint events only, solved geometry is derived, never stored
//! (T30). The solver is cold: it reads and returns, never journals, never
//! mutates, and holds no parallel document. Everything is i64-only integers —
//! no floats in the document model (constructive modeling).
//!
//! The closed constraint set: `eq` (equal to the target box's solved width),
//! `prop` (a proportional share of the projection), `min`/`max` (bounds on a
//! box's width). Anything outside the set is refused by name
//! (`rung09_constraint_kind`; `rung09_physics` for an animated constraint —
//! motion stays the closed easing set). A system with no solution is refused
//! (`rung09_layout_unsolvable`), as is an under-determined one
//! (`rung09_underdetermined`), an orphan target (`rung09_orphan_constraint`),
//! a constraint chain with no geometric anchor
//! (`rung09_constraint_on_constraint`), and declared geometry beside a
//! constraint (`rung09_solved_geometry`). A refused projection changes zero
//! bytes; the document stays valid and replayable.

import type { State } from '../index.ts';
import { RUNG09 } from '../../apps/rung-09/document.ts';
import { layoutRules, readLayoutRule } from './rules.ts';

export { RUNG09 };

export interface LayoutRefusal {
  readonly rule: string;
  readonly path: string;
}

export interface SolvedBox {
  readonly path: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export type LayoutResult =
  | { readonly kind: 'ok'; readonly boxes: readonly SolvedBox[] }
  | { readonly kind: 'refusal'; readonly refusal: LayoutRefusal };

const BOX_PREFIX = `${RUNG09}/box/`;
const GEOMETRY_FIELDS = new Set(['tag', 'x', 'y', 'w', 'h']);
const CONSTRAINT_FIELDS = new Set(['eq', 'prop', 'min', 'max']);
const PHYSICS_FIELDS = new Set(['tween', 'curve']);
/** The box law's default height when a box carries no `h` field. */
export const DEFAULT_HEIGHT = 48;

interface BoxSpec {
  readonly index: number;
  readonly path: string;
  readonly x: number;
  readonly h: number | null;
  readonly w: number | null;
  readonly eq: number | null;
  readonly prop: number | null;
  readonly min: number;
  readonly max: number;
}

/** One box's parse result, discriminated on `ok` so the caller can narrow. */
type BoxParse =
  | { readonly ok: true; readonly spec: BoxSpec }
  | { readonly ok: false; readonly refusal: LayoutRefusal };

function refusal(rule: string, path: string): LayoutResult {
  return { kind: 'refusal', refusal: { rule, path } };
}

/** Parses one box and runs the per-box refusal checks. */
function parseBox(path: string, fields: Readonly<Record<string, number>>): BoxParse {
  for (const field of Object.keys(fields)) {
    if (GEOMETRY_FIELDS.has(field) || CONSTRAINT_FIELDS.has(field)) continue;
    if (PHYSICS_FIELDS.has(field)) return { ok: false, refusal: { rule: 'rung09_physics', path } };
    return { ok: false, refusal: { rule: 'rung09_constraint_kind', path } };
  }
  const eq = fields['eq'] ?? null;
  const prop = fields['prop'] ?? null;
  const min = fields['min'] ?? 0;
  const max = fields['max'] ?? Number.MAX_SAFE_INTEGER;
  if (fields['w'] !== undefined && (eq !== null || prop !== null)) {
    return { ok: false, refusal: { rule: 'rung09_solved_geometry', path } };
  }
  if (prop !== null && prop <= 0) {
    return { ok: false, refusal: { rule: 'rung09_underdetermined', path } };
  }
  if (min > max) return { ok: false, refusal: { rule: 'rung09_layout_unsolvable', path } };
  const rawIndex = path.slice(BOX_PREFIX.length);
  if (!/^\d+$/.test(rawIndex) || String(Number.parseInt(rawIndex, 10)) !== rawIndex) {
    return { ok: false, refusal: { rule: 'rung09_constraint_kind', path } };
  }
  const index = Number.parseInt(rawIndex, 10);
  return {
    ok: true,
    spec: {
      index,
      path,
      x: fields['x'] ?? 0,
      h: fields['h'] ?? null,
      w: fields['w'] ?? null,
      eq,
      prop,
      min,
      max,
    },
  };
}

/** Depth-first walk over `eq` edges: a back edge is a constraint chain with
 * no geometric anchor. */
function findEqCycle(specs: readonly BoxSpec[], byIndex: ReadonlyMap<number, BoxSpec>): BoxSpec | null {
  const visiting = new Set<number>();
  const visited = new Set<number>();
  const walk = (spec: BoxSpec): BoxSpec | null => {
    if (spec.eq === null) return null;
    const target = byIndex.get(spec.eq);
    if (target === undefined) return null;
    if (visiting.has(target.index)) return spec;
    if (visited.has(target.index)) return null;
    visiting.add(target.index);
    const found = walk(target);
    visiting.delete(target.index);
    visited.add(target.index);
    return found;
  };
  for (const spec of specs) {
    if (spec.eq !== null && !visited.has(spec.index)) {
      visiting.add(spec.index);
      const found = walk(spec);
      visiting.delete(spec.index);
      visited.add(spec.index);
      if (found !== null) return found;
    }
  }
  return null;
}

/** The cold solve: folded state + one projection width -> solved integer
 *  geometry for every box, or a named refusal. Reads only; never journals.
 *  The integration lane's rule read (rules 4.1): a layout rule is document
 *  data — an expr/layout/* tree the core evaluates; the solver reads it
 *  through the lane's typed seam (never re-derived), and a rule the seam
 *  cannot read refuses by name instead of being guessed. */
export function solveLayout(state: State, width: number): LayoutResult {
  if (!Number.isInteger(width) || width <= 0) {
    return refusal('rung09_underdetermined', 'projection');
  }

  // The rule read (rules 4.1): every expr/layout/* rule in the document, in
  // path order, evaluated through the core seam. The solver and the rules
  // lane share ONE reader — nothing here re-implements the evaluator. A
  // rule the seam cannot read refuses the projection by name instead of
  // being guessed; readable rules are read, never dropped (the integration
  // lane's contract — rule-driven geometry lands when the rules lane's own
  // root enumeration settles).
  const rules = layoutRules(state);
  for (const rule of rules) {
    const read = readLayoutRule(state, rule.path, 0);
    if (read.kind === 'refusal') {
      return { kind: 'refusal', refusal: read.refusal };
    }
  }

  const paths = Object.keys(state).filter((p) => p.startsWith(BOX_PREFIX)).toSorted();
  const specs: BoxSpec[] = [];
  const byIndex = new Map<number, BoxSpec>();
  for (const path of paths) {
    const parsed = parseBox(path, state[path] ?? {});
    if (!parsed.ok) return { kind: 'refusal', refusal: parsed.refusal };
    specs.push(parsed.spec);
    byIndex.set(parsed.spec.index, parsed.spec);
  }

  for (const spec of specs) {
    if (spec.eq !== null && !byIndex.has(spec.eq)) {
      return refusal('rung09_orphan_constraint', spec.path);
    }
  }
  const cycle = findEqCycle(specs, byIndex);
  if (cycle !== null) return refusal('rung09_constraint_on_constraint', cycle.path);

  const totalShares = specs.reduce((sum, s) => sum + (s.prop ?? 0), 0);

  const resolved = new Map<number, number>();
  const resolve = (index: number, stack: ReadonlySet<number>): number => {
    const cached = resolved.get(index);
    if (cached !== undefined) return cached;
    const spec = byIndex.get(index)!;
    let w: number;
    if (spec.eq !== null) {
      if (stack.has(index)) return Number.NaN;
      const target = byIndex.get(spec.eq)!;
      w = resolve(target.index, new Set(stack).add(index));
      if (w < spec.min || w > spec.max) return Number.NaN;
    } else if (spec.prop !== null) {
      w = totalShares === 0 ? 0 : Math.floor((width * spec.prop) / totalShares);
      w = Math.min(spec.max, Math.max(spec.min, w));
    } else if (spec.w !== null) {
      w = spec.w;
      if (w < spec.min || w > spec.max) return Number.NaN;
    } else {
      w = Math.min(spec.max, Math.max(spec.min, width));
    }
    resolved.set(index, w);
    return w;
  };

  for (const spec of specs) {
    if (Number.isNaN(resolve(spec.index, new Set()))) {
      return refusal('rung09_layout_unsolvable', spec.path);
    }
  }

  const boxes: SolvedBox[] = [];
  let y = 0;
  for (const spec of specs) {
    const h = spec.h ?? DEFAULT_HEIGHT;
    boxes.push({ path: spec.path, x: spec.x, y, w: resolved.get(spec.index)!, h });
    y += h;
  }
  return { kind: 'ok', boxes };
}
