import type { State } from '../index.ts';

export interface DrawableBox {
  readonly path: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Scene {
  readonly boxes: readonly DrawableBox[];
}

/**
 * Purely projects folded document state into a render scene.
 * Any path carrying all of x, y, w, h is drawable; unknown fields are ignored.
 */
export function renderScene(state: State): Scene {
  const boxes: DrawableBox[] = [];

  for (const [path, fields] of Object.entries(state)) {
    const x = fields['x'];
    const y = fields['y'];
    const w = fields['w'];
    const h = fields['h'];

    if (
      typeof x === 'number' &&
      typeof y === 'number' &&
      typeof w === 'number' &&
      typeof h === 'number'
    ) {
      boxes.push({ path, x, y, w, h });
    }
  }

  return {
    boxes: boxes.toSorted((a, b) => a.path.localeCompare(b.path)),
  };
}

export function hitBox(scene: Scene, x: number, y: number): DrawableBox | null {
  for (let i = scene.boxes.length - 1; i >= 0; i--) {
    const box = scene.boxes[i];
    if (box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      return box;
    }
  }
  return null;
}

export function nextBoxPath(state: State): string {
  let max = 0;
  for (const path of Object.keys(state)) {
    const match = /^box-(\d+)$/.exec(path);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (num > max) max = num;
    }
  }
  return `box-${max + 1}`;
}
