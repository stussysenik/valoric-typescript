//! templates/dashboard.ts — the dashboard template, born rung-08 (the decent
//! state: prompt → document → shipped app).
//!
//! A weather dashboard in the numeric IR: header, three reading cards (temp,
//! wind, humidity), a refresh button wired to the temp field, one display
//! readback, the clock, and one entry motion on the temp card — the first
//! template to exercise all five ladder layers in one document. Lineage names
//! rung 8.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import { journalOp } from '../ts/journal.ts';
import { createMotionOp } from '../ts/motion/index.ts';
import type { Template } from './model.ts';

/** The dashboard template's root. */
export const DASH_ROOT = 'dash';

function buildDashboard(): string {
  const engine = new LogEngine();
  const t = 2000;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture('meta/template/dash', { rung: 8 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'type:display': 28 });
  gesture(DASH_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('dash/1', { tag: 5, x: 24, y: 24, w: 592, h: 64 });
  gesture('dash/2', { tag: 0, x: 24, y: 112, w: 184, h: 144, temp: 22 });
  gesture('dash/3', { tag: 0, x: 228, y: 112, w: 184, h: 144, wind: 5 });
  gesture('dash/4', { tag: 0, x: 432, y: 112, w: 184, h: 144, humid: 60 });
  gesture('dash/5', { tag: 2, x: 24, y: 280, w: 184, h: 48, click: 0 });
  gesture('dash/6', { tag: 6, x: 24, y: 392, w: 592, h: 64 });
  gesture('expr/display', { kind: 1, 'target:dash/2.temp': 1 });
  gesture('expr/clock', { kind: 3, value: 0 });
  gesture('wire:dash/5.click->dash/2.temp', { active: 1 });
  journalOp(engine, 'human', createMotionOp('dash/2.y', 0, 24, 600, 100, 3));

  const log = engine.events();
  engine.free();
  return log;
}

/** The dashboard template: the full ladder in one document — structure,
 * content, design system, style, and motion. */
export const dashboardTemplate: Template = {
  id: 'dash',
  rung: 8,
  rungName: 'rung-08',
  root: DASH_ROOT,
  build: buildDashboard,
};
