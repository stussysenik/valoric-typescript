//! templates/portfolio.ts — the portfolio template, born rung-01 (point
//! verb).
//!
//! A portfolio grid: main, header, three project cards (one content gesture
//! each), a footer, and a display expression over the header's count field —
//! the same static, display-read vocabulary as the landing template, shaped
//! as a grid instead of a single hero. Lineage names rung 1.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The portfolio template's root — the emit root of its tree. */
export const PORTFOLIO_ROOT = 'portfolio';

function buildPortfolio(): string {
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
  gesture('meta/template/portfolio', { rung: 1 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff });
  gesture(PORTFOLIO_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('portfolio/1', { tag: 5, x: 24, y: 24, w: 592, h: 48, stat: 3 });
  gesture('content:portfolio/1/Projects', { active: 1 });
  gesture('portfolio/2', { tag: 0, x: 24, y: 88, w: 176, h: 200 });
  gesture('content:portfolio/2/Project%20one', { active: 1 });
  gesture('portfolio/3', { tag: 0, x: 232, y: 88, w: 176, h: 200 });
  gesture('content:portfolio/3/Project%20two', { active: 1 });
  gesture('portfolio/4', { tag: 0, x: 440, y: 88, w: 176, h: 200 });
  gesture('content:portfolio/4/Project%20three', { active: 1 });
  gesture('portfolio/5', { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture('content:portfolio/5/Copyright', { active: 1 });
  gesture('expr/count', { kind: 1, 'target:portfolio/1.stat': 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The portfolio template: point-derived grid, display-read count. */
export const portfolioTemplate: Template = {
  id: 'portfolio',
  rung: 1,
  rungName: 'rung-01',
  root: PORTFOLIO_ROOT,
  build: buildPortfolio,
};
