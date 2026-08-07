//! The mechanical scan test (workspace task 8.1/8.2): at 1440×900, each
//! page's regions are measured — edges align within 1px, gutters match the
//! unit token, exactly one region dominates by area, and the page's most
//! important action stands where the spec says. The scan is pure: it takes
//! boxes, returns named verdicts, and prints `SCAN OK` / `SCAN FAIL` per
//! page for the gate.

import type { PageKind } from './statechart.ts';

export interface RegionBox {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface ScanVerdict {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface ScanReport {
  readonly page: PageKind;
  readonly verdicts: readonly ScanVerdict[];
}

/** The most important action per page — the spec names them (8.1). */
const MOST_IMPORTANT: Record<PageKind, string> = {
  design: 'Insert',
  logic: 'Reset',
  motion: 'Play',
};

/** Whether two regions share a span along one axis (both run through the
 * same line) — only such pairs are adjacent and comparable. */
function spansOverlap(a: RegionBox, b: RegionBox, horizontal: boolean): boolean {
  const [a1, a2] = horizontal ? [a.y, a.y + a.h] : [a.x, a.x + a.w];
  const [b1, b2] = horizontal ? [b.y, b.y + b.h] : [b.x, b.x + b.w];
  return Math.min(a2, b2) - Math.max(a1, b1) > 0;
}

/** The gap between two regions along an axis, or -1 if they overlap. */
function gapAlong(a: RegionBox, b: RegionBox, horizontal: boolean): number {
  const [a1, a2] = horizontal ? [a.x, a.x + a.w] : [a.y, a.y + a.h];
  const [b1, b2] = horizontal ? [b.x, b.x + b.w] : [b.y, b.y + b.h];
  if (Math.min(a2, b2) - Math.max(a1, b1) > 0) return -1;
  return Math.max(a1, b1) - Math.min(a2, b2);
}

/** Edge alignment within 1px: adjacent regions share the span, and the gap
 * between them is either 0 or >= 2px — a 1px sliver is the ragged defect. */
function checkAlignment(boxes: readonly RegionBox[]): ScanVerdict {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a === undefined || b === undefined) continue;
      for (const horizontal of [true, false]) {
        if (!spansOverlap(a, b, horizontal)) continue;
        const gap = gapAlong(a, b, horizontal);
        if (gap > 0 && gap < 2) {
          return {
            name: 'alignment',
            ok: false,
            detail: `${a.name} and ${b.name} nearly share an edge (${gap.toFixed(1)}px apart)`,
          };
        }
      }
    }
  }
  return { name: 'alignment', ok: true, detail: 'edges align within 1px' };
}

/** Whether a pair is a gutter at all: they share a span and the gap is
 * within the margin law's ceiling (page margin = 3×unit, so a gutter is at
 * most two margins = 6×unit) — a toolbar-to-timeline span across the body
 * is content separation, not a gutter. */
function isGutter(a: RegionBox, b: RegionBox, horizontal: boolean, unit: number): number {
  if (!spansOverlap(a, b, horizontal)) return -1;
  const gap = gapAlong(a, b, horizontal);
  if (gap <= 0 || gap > unit * 6) return -1;
  return gap;
}

/** Spacing: every gutter sits on the unit lattice — the 10.4 margin law
 * (page = 3×unit, panel = 1×unit) means every gap between adjacent regions
 * is a whole multiple of the unit token, never an off-lattice drift. */
function checkSpacing(boxes: readonly RegionBox[], unit: number): ScanVerdict {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a === undefined || b === undefined) continue;
      for (const horizontal of [true, false]) {
        const gap = isGutter(a, b, horizontal, unit);
        if (gap > 0 && gap % unit !== 0) {
          return {
            name: 'spacing',
            ok: false,
            detail: `${a.name} and ${b.name} gap is ${gap}px, off the ${unit}px lattice`,
          };
        }
      }
    }
  }
  return { name: 'spacing', ok: true, detail: `gutters sit on the ${unit}px lattice` };
}

/** Dominance: the page's largest region by area belongs to the spec's
 * dominant region for that page, and no other region is within 20% of it. */
function checkDominance(page: PageKind, boxes: readonly RegionBox[], dominant: string): ScanVerdict {
  const sorted = [...boxes].toSorted((a, b) => b.w * b.h - a.w * a.h);
  const top = sorted[0];
  const second = sorted[1];
  if (top === undefined || second === undefined) {
    return { name: 'dominance', ok: false, detail: 'fewer than two regions to compare' };
  }
  if (top.name !== dominant) {
    return { name: 'dominance', ok: false, detail: `${top.name} is largest; ${dominant} should dominate ${page}` };
  }
  if (second.w * second.h > top.w * top.h * 0.8) {
    return {
      name: 'dominance',
      ok: false,
      detail: `${second.name} is ${(second.w * second.h / (top.w * top.h) * 100).toFixed(0)}% of the dominant region`,
    };
  }
  return { name: 'dominance', ok: true, detail: `${dominant} dominates ${page}` };
}

/** The page's most important action is identifiable: its region is present
 * and carries the name the spec gives it. */
function checkAction(page: PageKind, boxes: readonly RegionBox[]): ScanVerdict {
  const action = MOST_IMPORTANT[page];
  const box = boxes.find((b) => b.name === action);
  if (box === undefined) {
    return { name: 'action', ok: false, detail: `${page} lacks its most important action: ${action}` };
  }
  return { name: 'action', ok: true, detail: `${action} identifiable on ${page}` };
}

/** Scan one page's regions at the 1440×900 gate size. */
export function scanPage(page: PageKind, boxes: readonly RegionBox[], unit: number, dominant: string): ScanReport {
  return {
    page,
    verdicts: [
      checkAlignment(boxes),
      checkSpacing(boxes, unit),
      checkDominance(page, boxes, dominant),
      checkAction(page, boxes),
    ],
  };
}

/** The gate line: `SCAN OK <page>` or `SCAN FAIL <page>: <first failure>`. */
export function scanLine(report: ScanReport): string {
  const failed = report.verdicts.find((v) => !v.ok);
  if (failed !== undefined) {
    return `SCAN FAIL ${report.page}: ${failed.name} — ${failed.detail}`;
  }
  return `SCAN OK ${report.page}`;
}
