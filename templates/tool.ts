//! templates/tool.ts — the interactive-tool template, born rung-02 (wire
//! verb).
//!
//! A counter card: one button wired to one count node (`wire:<hit>-><count>`),
//! a display expression over the count, the click's arithmetic as one typed
//! expr Call, the clock driving the wire (rung-02's whole vocabulary), and a
//! `theme:active` node. The runtime journals `count + 1` through the core's
//! evaluation — this template carries the wire verb's depth, not a TS-side
//! claim. Lineage names rung 2.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The tool template's root. */
export const TOOL_ROOT = 'tool';

function buildTool(): string {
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
  gesture('meta/template/tool', { rung: 2 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff });
  gesture(TOOL_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 360 });
  gesture('tool/1', { tag: 2, x: 16, y: 16, w: 160, h: 48, hit: 0 });
  gesture('tool/2', { tag: 1, x: 16, y: 80, w: 160, h: 48, count: 0 });
  gesture('tool/3', { tag: 1, x: 16, y: 144, w: 280, h: 24 });
  gesture('tool/4', { tag: 6, x: 16, y: 288, w: 608, h: 48 });
  gesture('expr/display', { kind: 1, 'target:tool/2.count': 1 });
  append('mark_open', 'expr/click', {});
  append('set', 'expr/click', { kind: 2, op: 0 });
  append('set', 'expr/click/0', { kind: 0, value: 1 });
  append('set', 'expr/click/1', { kind: 1, 'target:tool/2.count': 1 });
  append('mark_close', 'expr/click', {});
  gesture('expr/clock', { kind: 3, value: 0 });
  gesture('wire:tool/1.hit->tool/2.count', { active: 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The tool template: wire-derived, interactive, display-read content. */
export const toolTemplate: Template = {
  id: 'tool',
  rung: 2,
  rungName: 'rung-02',
  root: TOOL_ROOT,
  build: buildTool,
};
