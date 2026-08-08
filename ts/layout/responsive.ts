import type { State } from '../index.ts';
import { renderScene, type DrawableBox, type Scene } from '../canvas/render.ts';

export interface LayoutRefusal {
  readonly rule: 'layout_constraint_unsatisfiable' | 'layout_constraint_malformed';
  readonly path: string;
}

export type ResponsiveResult =
  | { readonly kind: 'ok'; readonly scene: Scene }
  | { readonly kind: 'refusal'; readonly refusal: LayoutRefusal };

interface Constraint {
  readonly path: string;
  readonly minW: number;
  readonly maxW: number;
  readonly insetL: number;
  readonly insetR: number;
}

const CONSTRAINT_FIELDS = new Set(['min_w', 'max_w', 'inset_l', 'inset_r']);

function integer(fields: Readonly<Record<string, number>>, name: string, fallback: number): number | null {
  const value = fields[name] ?? fallback;
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function constraints(state: State): readonly Constraint[] | LayoutRefusal {
  const result: Constraint[] = [];
  for (const [path, fields] of Object.entries(state)) {
    if (!path.startsWith('layout:')) continue;
    const target = path.slice(7);
    if (target === '') return { rule: 'layout_constraint_malformed', path };
    if (Object.keys(fields).some((field) => !CONSTRAINT_FIELDS.has(field))) {
      return { rule: 'layout_constraint_malformed', path };
    }
    const minW = integer(fields, 'min_w', 1);
    const maxW = integer(fields, 'max_w', Number.MAX_SAFE_INTEGER);
    const insetL = integer(fields, 'inset_l', 0);
    const insetR = integer(fields, 'inset_r', 0);
    if (minW === null || maxW === null || insetL === null || insetR === null || minW > maxW) {
      return { rule: 'layout_constraint_malformed', path };
    }
    result.push({ path: target, minW, maxW, insetL, insetR });
  }
  return result;
}

function fit(box: DrawableBox, constraint: Constraint, width: number): DrawableBox | LayoutRefusal {
  const available = width - constraint.insetL - constraint.insetR;
  if (available < constraint.minW) {
    return { rule: 'layout_constraint_unsatisfiable', path: `layout:${constraint.path}` };
  }
  const w = Math.min(Math.max(box.w, constraint.minW), constraint.maxW, available);
  const x = Math.max(constraint.insetL, Math.min(box.x, width - constraint.insetR - w));
  return { ...box, x, w };
}

export function resolveResponsiveScene(scene: Scene, state: State, width: number): ResponsiveResult {
  if (!Number.isInteger(width) || width <= 0) {
    return { kind: 'refusal', refusal: { rule: 'layout_constraint_malformed', path: 'container' } };
  }
  const parsed = constraints(state);
  if ('rule' in parsed) return { kind: 'refusal', refusal: parsed };
  const byPath = new Map(parsed.map((constraint) => [constraint.path, constraint]));
  const scenePaths = new Set(scene.boxes.map((box) => box.path));
  for (const constraint of parsed) {
    if (!scenePaths.has(constraint.path)) {
      return {
        kind: 'refusal',
        refusal: { rule: 'layout_constraint_malformed', path: `layout:${constraint.path}` },
      };
    }
  }
  const boxes: DrawableBox[] = [];
  for (const box of scene.boxes) {
    const constraint = byPath.get(box.path);
    if (!constraint) {
      boxes.push(box);
      continue;
    }
    const fitted = fit(box, constraint, width);
    if ('rule' in fitted) return { kind: 'refusal', refusal: fitted };
    boxes.push(fitted);
  }
  return { kind: 'ok', scene: { boxes } };
}

export function renderResponsiveScene(state: State, width: number): ResponsiveResult {
  return resolveResponsiveScene(renderScene(state), state, width);
}
