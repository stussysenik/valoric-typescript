//! tasks.md §6 — the face. Rendering the scene into a canvas 2D context.
//! Pure projection + drawing; the shell holds no document state.
//! Every paint value resolves through the token seam (ts/design/tokens.ts,
//! design-system 3.1) — no literal color or size reaches a paint call.

import type { Scene, DrawableBox } from './render.ts';
import { css, font, gridLine, SPACING, STROKE } from '../design/tokens.ts';

export interface Selection {
  readonly path: string;
}

const GRID_STEP = SPACING.s16;

/** One render pass: clear, grid, boxes, selection, label. Pure drawing, no state kept. */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  selection: Selection | null,
  width: number,
  height: number,
): void {
  ctx.fillStyle = css('bg');
  ctx.fillRect(0, 0, width, height);

  drawGrid(ctx, width, height);

  for (const box of scene.boxes) {
    drawBox(ctx, box, box.path === selection?.path);
  }

  if (scene.boxes.length === 0) {
    ctx.fillStyle = css('textFaint');
    ctx.font = font('label');
    ctx.textAlign = 'center';
    ctx.fillText('drag on the canvas to place a box', width / 2, height / 2);
    ctx.textAlign = 'left';
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.strokeStyle = gridLine;
  ctx.lineWidth = STROKE.hairline;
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
  ctx.fillStyle = css('surface2');
  ctx.fillRect(box.x, box.y, box.w, box.h);

  ctx.strokeStyle = selected ? css('accent') : css('borderStrong');
  ctx.lineWidth = selected ? STROKE.selected : STROKE.hairline;
  ctx.strokeRect(box.x, box.y, box.w, box.h);

  ctx.fillStyle = css('textDim');
  ctx.font = font('caption');
  ctx.fillText(`${box.path}  ${box.w}×${box.h}`, box.x + 4, box.y + 12);
}
