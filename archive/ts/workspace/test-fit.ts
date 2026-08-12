//! ts/workspace/test-fit.ts — the frame-fit law (VISION §11 "the device frame
//! is the running app"): a device frame scales to its stage proportionally,
//! capped at 1:1, floored at the readable minimum. Numbers, not adjectives —
//! the shell's fitFrames DOM loop now reads this law instead of owning it.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { fitFrame, MIN_FRAME_W, MIN_FRAME_H } from './fit.ts';

const DESKTOP = { frameW: 1440 + 2 * 2, frameH: 900 + 2 * 2 };
const PHONE = { frameW: 375 + 2 * 2, frameH: 812 + 2 * 2 };

test('fit: a stage larger than the frame holds it at 1:1 (no upscale)', () => {
  const fit = fitFrame(1600, 1200, DESKTOP.frameW, DESKTOP.frameH);
  assert.equal(fit.scale, 1, 'scale caps at 1');
  assert.equal(fit.w, DESKTOP.frameW, 'token width held');
  assert.equal(fit.h, DESKTOP.frameH, 'token height held');
});

test('fit: a smaller stage shrinks proportionally to the tighter axis', () => {
  const fit = fitFrame(800, 600, DESKTOP.frameW, DESKTOP.frameH);
  assert.ok(fit.w <= 800, `fits the width: ${fit.w} <= 800`);
  assert.ok(fit.h <= 600, `fits the height: ${fit.h} <= 600`);
  const aspect = fit.w / fit.h;
  const token = DESKTOP.frameW / DESKTOP.frameH;
  assert.ok(Math.abs(aspect - token) <= 0.01, `aspect preserved: ${aspect} vs ${token}`);
  assert.equal(fit.scale, 800 / DESKTOP.frameW, 'the width axis is the tighter one');
});

test('fit: the phone token fits a 320px-wide stage (the falsifier width)', () => {
  const fit = fitFrame(320, 640, PHONE.frameW, PHONE.frameH);
  assert.ok(fit.w <= 320, `phone frame fits 320px: ${fit.w}`);
  assert.ok(fit.h <= 640, `phone frame fits the height: ${fit.h}`);
  assert.ok(fit.w >= MIN_FRAME_W && fit.h >= MIN_FRAME_H, 'never below the floor');
});

test('fit: a tiny stage keeps the readable floor, never a degenerate frame', () => {
  const fit = fitFrame(100, 100, DESKTOP.frameW, DESKTOP.frameH);
  assert.equal(fit.w, MIN_FRAME_W, 'floor width');
  assert.equal(fit.h, MIN_FRAME_H, 'floor height');
});

test('fit: a non-positive stage is total — the floor, never NaN', () => {
  const fit = fitFrame(0, 0, DESKTOP.frameW, DESKTOP.frameH);
  assert.equal(fit.w, MIN_FRAME_W);
  assert.equal(fit.h, MIN_FRAME_H);
  assert.ok(Number.isFinite(fit.scale), 'scale stays a number');
});
