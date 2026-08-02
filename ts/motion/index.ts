import type { Kind } from '../index.ts';

export interface MotionSpec {
  readonly path: string;
  readonly target: string;
  readonly start: number;
  readonly end: number;
  readonly duration: number;
  readonly active: number;
}

export function createMotionPath(target: string): string {
  return `motion:${target}`;
}

export function parseMotion(path: string, fields: Readonly<Record<string, number>>): MotionSpec | null {
  if (!path.startsWith('motion:') || fields['active'] !== 1) {
    return null;
  }
  const target = path.slice(7);
  const start = fields['start'];
  const end = fields['end'];
  const duration = fields['duration'];

  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    typeof duration !== 'number'
  ) {
    return null;
  }

  return {
    path,
    target,
    start,
    end,
    duration,
    active: fields['active'] ?? 1,
  };
}

export function renderMotion(state: Readonly<Record<string, Readonly<Record<string, number>>>>): readonly MotionSpec[] {
  const motions: MotionSpec[] = [];
  for (const [path, fields] of Object.entries(state)) {
    const motion = parseMotion(path, fields);
    if (motion !== null) {
      motions.push(motion);
    }
  }
  motions.sort((a, b) => a.path.localeCompare(b.path));
  return motions;
}

export function emitMotionEvent(
  append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void,
  target: string,
  start: number,
  end: number,
  duration: number,
  active: number = 1
): string {
  const path = createMotionPath(target);
  append('mark_open', path, {});
  append('set', path, { start, end, duration, active });
  append('mark_close', path, {});
  return path;
}
