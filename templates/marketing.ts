//! templates/marketing.ts — the marketing template, born rung-01 (point
//! verb).
//!
//! A marketing page: main, header, one hero section carrying the stat the
//! display expression reads, two content rows, a footer — a static page with
//! the same vocabulary as the landing template, more rows for a longer
//! surface. Lineage names rung 1.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The marketing template's root — the emit root of its tree. */
export const MARKETING_ROOT = 'marketing';

function buildMarketing(): string {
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
  gesture('meta/template/marketing', { rung: 1 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff });
  gesture(MARKETING_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('marketing/1', { tag: 5, x: 24, y: 24, w: 592, h: 48 });
  gesture('content:marketing/1/Brand', { active: 1 });
  gesture('marketing/2', { tag: 3, x: 24, y: 88, w: 592, h: 120, stat: 7 });
  gesture('content:marketing/2/Hero%20line', { active: 1 });
  gesture('marketing/3', { tag: 0, x: 24, y: 224, w: 592, h: 64 });
  gesture('content:marketing/3/Row%20one', { active: 1 });
  gesture('marketing/4', { tag: 0, x: 24, y: 312, w: 592, h: 64 });
  gesture('content:marketing/4/Row%20two', { active: 1 });
  gesture('marketing/5', { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture('content:marketing/5/Copyright', { active: 1 });
  gesture('expr/stat', { kind: 1, 'target:marketing/2.stat': 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The marketing template: point-derived, static, display-read content. */
export const marketingTemplate: Template = {
  id: 'marketing',
  rung: 1,
  rungName: 'rung-01',
  root: MARKETING_ROOT,
  build: buildMarketing,
};
