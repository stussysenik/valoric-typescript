//! templates/product.ts — the product-page template, born rung-01 (point
//! verb).
//!
//! A product page: main, header, a hero section carrying the name field the
//! display expression reads, two feature divs, a footer — every node one
//! gesture with integer geometry, plus a `theme:active` node in the closed
//! token set and one display expression (content layer). Lineage names rung 1
//! (CLAUDE.md §12 — the derivation chain is journaled in the log).

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The product template's root — the emit root of its tree. */
export const PRODUCT_ROOT = 'product';

function buildProduct(): string {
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
  gesture('meta/template/product', { rung: 1 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'type:display': 28 });
  gesture(PRODUCT_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('product/1', { tag: 5, x: 24, y: 24, w: 592, h: 48 });
  gesture('content:product/1/Product%20Name', { active: 1 });
  gesture('product/2', { tag: 3, x: 24, y: 88, w: 592, h: 120, stat: 7 });
  gesture('content:product/2/Hero%20line', { active: 1 });
  gesture('product/3', { tag: 0, x: 24, y: 224, w: 280, h: 120 });
  gesture('content:product/3/Feature%20one', { active: 1 });
  gesture('product/4', { tag: 0, x: 336, y: 224, w: 280, h: 120 });
  gesture('content:product/4/Feature%20two', { active: 1 });
  gesture('product/5', { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture('content:product/5/Copyright', { active: 1 });
  gesture('expr/name', { kind: 1, 'target:product/2.stat': 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The product template: point-derived, static, display-read content. */
export const productTemplate: Template = {
  id: 'product',
  rung: 1,
  rungName: 'rung-01',
  root: PRODUCT_ROOT,
  build: buildProduct,
};
