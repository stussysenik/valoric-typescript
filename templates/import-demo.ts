//! templates/import-demo.ts — the import-demo template, born rung-02 (wire
//! verb).
//!
//! A runnable import demo: one button wired to one status node
//! (`wire:<hit>-><status>`), a display expression over the status, the click's
//! arithmetic as one typed expr Call, the clock driving the wire (rung-02's
//! whole vocabulary), a rows section and a footer. The runtime journals the
//! status change through the core's evaluation — this template carries the
//! wire verb's depth, not a TS-side claim. Lineage names rung 2.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The import-demo template's root. */
export const IMPORT_DEMO_ROOT = 'import-demo';

function buildImportDemo(): string {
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
  gesture('meta/template/import-demo', { rung: 2 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff });
  gesture(IMPORT_DEMO_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('import-demo/1', { tag: 2, x: 24, y: 24, w: 160, h: 48, hit: 0 });
  gesture('content:import-demo/1/Import', { active: 1 });
  gesture('import-demo/2', { tag: 1, x: 24, y: 88, w: 160, h: 48, status: 0 });
  gesture('import-demo/3', { tag: 1, x: 24, y: 152, w: 280, h: 24 });
  gesture('import-demo/4', { tag: 3, x: 24, y: 192, w: 592, h: 144, stat: 0 });
  gesture('content:import-demo/4/Imported%20rows', { active: 1 });
  gesture('import-demo/5', { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture('content:import-demo/5/Journaled%2C%20never%20guessed', { active: 1 });
  gesture('expr/display', { kind: 1, 'target:import-demo/2.status': 1 });
  append('mark_open', 'expr/click', {});
  append('set', 'expr/click', { kind: 2, op: 0 });
  append('set', 'expr/click/0', { kind: 0, value: 1 });
  append('set', 'expr/click/1', { kind: 1, 'target:import-demo/2.status': 1 });
  append('mark_close', 'expr/click', {});
  gesture('expr/clock', { kind: 3, value: 0 });
  gesture('wire:import-demo/1.hit->import-demo/2.status', { active: 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The import-demo template: wire-derived, interactive, display-read status. */
export const importDemoTemplate: Template = {
  id: 'import-demo',
  rung: 2,
  rungName: 'rung-02',
  root: IMPORT_DEMO_ROOT,
  build: buildImportDemo,
};
