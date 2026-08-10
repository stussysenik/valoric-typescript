//! The token seam (design-system 3.1): every color and size the surface
//! paints resolves through this file. DESIGN.md is the authority; a hex or
//! px literal anywhere outside this seam is a defect (task 3.2 grep gate).
//! Tokens are integers; colors are packed 0xRRGGBB, sizes are px, durations
//! are ms (constructive modeling — no ranges, no ratios).

export const DARK_COLOR = {
  bg: 0x0e0e10,
  surface: 0x17171c,
  surface2: 0x1f1f26,
  border: 0x2c2c35,
  borderStrong: 0x3a3a45,
  text: 0xededf0,
  textDim: 0x9a9aa6,
  // Faint hint text on the `bg` canvas (#0e0e10). Must clear 4.5:1 for WCAG AA
  // (the old #63636e was 3.26:1 — a real defect the a11y gate caught). #7e7e7e
  // gives ~4.76:1 on #0e0e10 while staying clearly dimmer than textDim (#9a9aa6).
  textFaint: 0x7e7e7e,
  accent: 0x5c7cff,
  accentHover: 0x7192ff,
  accentPressed: 0x4665e0,
  danger: 0xff5c5c,
} as const;

export const LIGHT_COLOR = {
  bg: 0xffffff,
  surface: 0xf7f7f8,
  surface2: 0xe5e5e8,
  border: 0xd4d4d9,
  borderStrong: 0xc2c2cc,
  text: 0x111118,
  textDim: 0x575766,
  textFaint: 0x8e8e99,
  accent: 0x5c7cff,
  accentHover: 0x4665e0,
  accentPressed: 0x2c4299,
  danger: 0xe53935,
} as const;

export type ColorToken = keyof typeof DARK_COLOR;

let currentTheme: 'dark' | 'light' = 'dark';

export function setTheme(theme: 'dark' | 'light'): void {
  currentTheme = theme;
}

export function css(token: ColorToken): string {
  const map = currentTheme === 'light' ? LIGHT_COLOR : DARK_COLOR;
  return `#${map[token].toString(16).padStart(6, '0')}`;
}

export function rgba(token: ColorToken, a: number): string {
  const map = currentTheme === 'light' ? LIGHT_COLOR : DARK_COLOR;
  const c = map[token];
  const r = (c >> 16) & 0xff;
  const g = (c >> 8) & 0xff;
  const b = c & 0xff;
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
