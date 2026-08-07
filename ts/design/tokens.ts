//! The token seam (design-system 3.1): every color and size the surface
//! paints resolves through this file. DESIGN.md is the authority; a hex or
//! px literal anywhere outside this seam is a defect (task 3.2 grep gate).
//! Tokens are integers; colors are packed 0xRRGGBB, sizes are px, durations
//! are ms (constructive modeling — no ranges, no ratios).

export const COLOR = {
  bg: 0x0e0e10,
  surface: 0x17171c,
  surface2: 0x1f1f26,
  border: 0x2c2c35,
  borderStrong: 0x3a3a45,
  text: 0xededf0,
  textDim: 0x9a9aa6,
  textFaint: 0x63636e,
  accent: 0x5c7cff,
  accentHover: 0x7192ff,
  accentPressed: 0x4665e0,
  danger: 0xff5c5c,
} as const;

export type ColorToken = keyof typeof COLOR;

/** Pack a color token to a canvas `#rrggbb` literal. */
export function css(token: ColorToken): string {
  return `#${COLOR[token].toString(16).padStart(6, '0')}`;
}

/** Blend a color token at an alpha; `a` is a unitless surface constant. */
export function rgba(token: ColorToken, a: number): string {
  const r = (COLOR[token] >> 16) & 0xff;
  const g = (COLOR[token] >> 8) & 0xff;
  const b = COLOR[token] & 0xff;
  return `rgba(${r},${g},${b},${a})`;
}

/** The grid hairline: the text token at 4.5% alpha (derived, DESIGN.md §Color). */
export const gridLine = rgba('text', 0.045);

export const TYPE = {
  display: 28,
  title: 20,
  heading: 15,
  body: 13,
  label: 12,
  caption: 11,
} as const;

export type TypeToken = keyof typeof TYPE;

const FONT_STACK = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/** A canvas font string for a type token. */
export function font(role: TypeToken): string {
  return `${TYPE[role]}px ${FONT_STACK}`;
}

export const SPACING = {
  s2: 2,
  s4: 4,
  s8: 8,
  s12: 12,
  s16: 16,
  s24: 24,
  s32: 32,
  s48: 48,
  s64: 64,
} as const;

export type SpacingToken = keyof typeof SPACING;

export const RADIUS = {
  control: 2,
  card: 4,
  panel: 6,
  dialog: 8,
  pill: 999,
} as const;

export type RadiusToken = keyof typeof RADIUS;

export const MOTION = {
  instant: 0,
  fast: 90,
  base: 150,
  slow: 240,
  deliberate: 360,
} as const;

export type MotionToken = keyof typeof MOTION;

/** Stroke widths are surface constants, not document tokens: a new stroke
 * is not a document decision — the closed token set stays theme data
 * (task 2.1). */
export const STROKE = {
  hairline: 1,
  selected: 2,
} as const;

export type StrokeToken = keyof typeof STROKE;
