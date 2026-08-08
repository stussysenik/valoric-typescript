//! templates/call-sheet/document.ts — the production call sheet (rung-04).
//!
//! A production management tool proving Valoric as a collaborative 
//! document layer. Includes text nodes to demonstrate the text-in-document
//! grammar. Lineage names rung 4.

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';
import type { Template } from '../model.ts';

/** The call sheet template's root. */
export const SHEET_ROOT = 'sheet';

function buildCallSheet(): string {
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
  gesture('meta/template/call-sheet', { rung: 4 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'type:display': 28 });
  
  // Container (Main)
  gesture(SHEET_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 800 });
  
  // Header
  gesture('sheet/header', { tag: 5, x: 24, y: 24, w: 592, h: 64 });
  gesture('content:sheet/header/' + encodeURIComponent('Production Call Sheet'), {});

  // Schedule Grid (Section)
  gesture('sheet/schedule', { tag: 3, x: 24, y: 112, w: 592, h: 200 });
  gesture('content:sheet/schedule/' + encodeURIComponent('08:00 - Crew Call | 09:00 - Rehearsal'), {});

  // Cast List (Section)
  gesture('sheet/cast', { tag: 3, x: 24, y: 340, w: 284, h: 200 });
  gesture('content:sheet/cast/' + encodeURIComponent('Cast List: LEAD, SUPPORTING, EXTRAS'), {});

  // Departments (Section)
  gesture('sheet/deps', { tag: 3, x: 332, y: 340, w: 284, h: 200 });
  gesture('content:sheet/deps/' + encodeURIComponent('Departments: Art, Camera, Wardrobe, Lighting'), {});

  // Footer / Status
  gesture('sheet/footer', { tag: 6, x: 24, y: 570, w: 592, h: 64 });
  gesture('content:sheet/footer/' + encodeURIComponent('Status: APPROVED - DO NOT EDIT'), {});

  const log = engine.events();
  engine.free();
  return log;
}

/** The call sheet template: the first real domain patient for Valoric. */
export const callSheetTemplate: Template = {
  id: 'call-sheet',
  rung: 4,
  rungName: 'rung-04',
  root: SHEET_ROOT,
  build: buildCallSheet,
};
