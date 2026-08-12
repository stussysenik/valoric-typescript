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

export interface SceneOptions {
  /** Draw the document grid (editor chrome). The app-face preview omits it. */
  readonly grid?: boolean;
  /** Empty-state hint text; null suppresses it (a blank preview is honest). */
  readonly hint?: string | null;
}

/** One render pass: clear, grid, boxes, selection, label. Pure drawing, no state kept. */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  selection: Selection | null,
  width: number,
  height: number,
  opts: SceneOptions = {},
): void {
  ctx.fillStyle = css('bg');
  ctx.fillRect(0, 0, width, height);

  if (opts.grid !== false) {
    drawGrid(ctx, width, height);
  }

  for (const box of scene.boxes) {
    drawBox(ctx, box, box.path === selection?.path);
  }

  if (scene.boxes.length === 0 && opts.hint !== null) {
    ctx.fillStyle = css('textFaint');
    ctx.font = font('label');
    ctx.textAlign = 'center';
    ctx.fillText(opts.hint ?? 'drag on the canvas to place a box', width / 2, height / 2);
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

export interface FrameTransform {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/** Tick steps ladder (document units): the smallest step whose major ticks
 * stay at least 64 screen px apart, so labels never crowd at any zoom. */
const RULER_STEPS = [8, 16, 40, 80, 200, 400, 800, 1600, 3200, 6400];
const RULER_SIZE = SPACING.s24;

/** Screen-space rulers: fixed 24px strips at the canvas edges, independent of
 * document scale. Ticks label document coordinates under the current frame
 * transform; the live pointer draws crosshair markers in both strips.
 * Drawn after ctx.restore() — the one element that never scales. */
export function drawRulers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: FrameTransform,
  pointer: { x: number; y: number } | null,
): void {
  const s = t.scale;
  const step = RULER_STEPS.find((c) => c * s >= 64) ?? RULER_STEPS[RULER_STEPS.length - 1]!;
  const minor = step / 4;
  const minorStep = minor * s >= 5 ? minor : step;
  const size = RULER_SIZE;

  // Strips + corner
  ctx.fillStyle = css('surface');
  ctx.fillRect(0, 0, width, size);
  ctx.fillRect(0, 0, size, height);
  ctx.fillStyle = css('surface2');
  ctx.fillRect(0, 0, size, size);

  // Ruler frame hairlines
  ctx.strokeStyle = css('borderStrong');
  ctx.lineWidth = STROKE.hairline;
  ctx.beginPath();
  ctx.moveTo(0, size + 0.5);
  ctx.lineTo(width, size + 0.5);
  ctx.moveTo(size + 0.5, 0);
  ctx.lineTo(size + 0.5, height);
  ctx.stroke();

  // Tick/label drawing in a shared pass
  const docX0 = (0 - t.offsetX) / s;
  const docY0 = (0 - t.offsetY) / s;
  ctx.fillStyle = css('textDim');
  ctx.font = font('label');
  ctx.textBaseline = 'middle';

  const drawTicks = (
    span: number,
    vertical: boolean,
    doc0: number,
  ) => {
    const docEnd = doc0 + span / s;
    const first = Math.floor(doc0 / minorStep) * minorStep;
    ctx.beginPath();
    for (let d = first; d <= docEnd; d += minorStep) {
      if (d === 0) continue;
      const pos = (d - doc0) * s;
      const isMajor = Math.round(d / step) === d / step;
      const len = isMajor ? size - 8 : size - 4;
      if (vertical) {
        ctx.moveTo(size, pos);
        ctx.lineTo(len, pos);
      } else {
        ctx.moveTo(pos, size);
        ctx.lineTo(pos, len);
      }
    }
    ctx.stroke();
    // Labels at major ticks
    for (let d = Math.ceil(doc0 / step) * step; d <= docEnd; d += step) {
      const pos = (d - doc0) * s;
      if (vertical) {
        ctx.save();
        ctx.translate(size / 2, pos);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText(String(d), 0, 0);
        ctx.restore();
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(String(d), pos, size / 2);
      }
    }
  };

  drawTicks(width, false, docX0);
  drawTicks(height, true, docY0);

  // Live cursor crosshair markers
  if (pointer && pointer.x >= 0 && pointer.y >= 0 && pointer.x <= width && pointer.y <= height) {
    ctx.fillStyle = css('accent');
    if (pointer.y <= size) {
      ctx.fillRect(pointer.x - 0.5, 0, 1, size);
    }
    if (pointer.x <= size) {
      ctx.fillRect(0, pointer.y - 0.5, size, 1);
    }
    if (pointer.x >= size && pointer.y >= size) {
      ctx.fillRect(pointer.x - 0.5, size - 4, 1, 4);
      ctx.fillRect(size - 4, pointer.y - 0.5, 4, 1);
    }
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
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
