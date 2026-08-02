//! tasks.md §6 — the face. Rendering the scene into a canvas 2D context.
//! Pure projection + drawing; the shell holds no document state.

import type { Scene, DrawableBox } from './render.ts';

export interface Selection {
  readonly path: string;
}

export interface Palette {
  readonly grid: string;
  readonly box: string;
  readonly boxLine: string;
  readonly selected: string;
  readonly label: string;
  readonly hint: string;
}

export const PALETTE: Palette = {
  grid: 'rgba(255,255,255,0.045)',
  box: '#1E1F26',
  boxLine: '#3A3C47',
  selected: '#4D8DFF',
  label: '#A6A9B4',
  hint: '#5A5D68',
};

const GRID_STEP = 16;

/** One render pass: clear, grid, boxes, selection, label. Pure drawing, no state kept. */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  selection: Selection | null,
  width: number,
  height: number,
): void {
  ctx.clearRect(0, 0, width, height);

  drawGrid(ctx, width, height);

  for (const box of scene.boxes) {
    drawBox(ctx, box, box.path === selection?.path);
  }

  if (scene.boxes.length === 0) {
    ctx.fillStyle = PALETTE.hint;
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('drag on the canvas to place a box', width / 2, height / 2);
    ctx.textAlign = 'left';
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0.5; x <= width; x += GRID_STEP) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0.5; y <= height; y += GRID_STEP) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
}

function drawBox(ctx: CanvasRenderingContext2D, box: DrawableBox, selected: boolean): void {
  ctx.fillStyle = PALETTE.box;
  ctx.fillRect(box.x, box.y, box.w, box.h);

  ctx.strokeStyle = selected ? PALETTE.selected : PALETTE.boxLine;
  ctx.lineWidth = selected ? 2 : 1;
  ctx.strokeRect(box.x, box.y, box.w, box.h);

  ctx.fillStyle = PALETTE.label;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${box.path}  ${box.w}×${box.h}`, box.x + 4, box.y + 12);
}
