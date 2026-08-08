//! templates/landing.ts — the landing template, born rung-01 (point verb).
//!
//! A static page: main, header section, two content divs, footer — every node
//! one gesture with integer geometry, plus a `theme:active` node carrying the
//! closed token set (design system) and one display expression rendering a
//! data field (content). The lineage node names the source rung (CLAUDE.md
//! §12 — the derivation chain is journaled in the log).

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The landing template's root — the emit root of its tree. */
export const LANDING_ROOT = 'landing';

function buildLanding(): string {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture('meta/template/landing', { rung: 1 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'type:display': 28 });
  gesture(LANDING_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('landing/1', { tag: 3, x: 24, y: 24, w: 592, h: 120, stat: 7 });
  gesture('landing/2', { tag: 0, x: 24, y: 168, w: 280, h: 200 });
  gesture('landing/3', { tag: 0, x: 336, y: 168, w: 280, h: 200 });
  gesture('landing/4', { tag: 6, x: 24, y: 392, w: 592, h: 64 });
  gesture('expr/stat', { kind: 1, 'target:landing/1.stat': 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The landing template: point-derived, static, token-carried design system. */
export const landingTemplate: Template = {
  id: 'landing',
  rung: 1,
  rungName: 'rung-01',
  root: LANDING_ROOT,
  build: buildLanding,
};
