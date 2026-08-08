//! ts/workspace/fit.ts — the frame-fit law (the shell's fitFrames, VISION §11
//! "the frame is the projection"): a device frame scales to its stage
//! proportionally, capped at 1:1 (never upscaled past its token size), never
//! below the readable floor. Extracted from ts/workspace/shell.ts so the law
//! is a gated number, not a line in a DOM loop. Total: a non-positive stage
//! yields the floor, never NaN.

export interface FrameFit {
  /** The shrink factor — 1 means the frame holds its token size. */
  readonly scale: number;
  /** The fitted frame width in CSS pixels. */
  readonly w: number;
  /** The fitted frame height in CSS pixels. */
  readonly h: number;
}

/** The readable floor: a stage too small to hold the frame keeps these. */
export const MIN_FRAME_W = 160;
export const MIN_FRAME_H = 240;

/** The scale law: min(1, availW / frameW, availH / frameH) — the frame
 * shrinks to the tighter axis and never upscales. `frameW`/`frameH` are the
 * FULL frame dims (token size plus bezel band, the shell's call shape). */
export function fitFrame(availW: number, availH: number, frameW: number, frameH: number): FrameFit {
  const scale = Math.min(1, availW / frameW, availH / frameH);
  return {
    scale,
    w: Math.max(MIN_FRAME_W, Math.round(frameW * scale)),
    h: Math.max(MIN_FRAME_H, Math.round(frameH * scale)),
  };
}
