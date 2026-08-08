//! templates/registry.ts — the closed template registry (openspec/changes/
//! templates, spec Requirement 1). The shipped set; the union gate is in
//! gate.ts. A build from an id outside this registry refuses by name.

import type { Template } from './model.ts';
import { landingTemplate } from './landing.ts';
import { toolTemplate } from './tool.ts';
import { heroTemplate } from './hero.ts';
import { productTemplate } from './product.ts';
import { listTemplate } from './list.ts';
import { portfolioTemplate } from './portfolio.ts';
import { marketingTemplate } from './marketing.ts';
import { importDemoTemplate } from './import-demo.ts';
import { motionShowcaseTemplate } from './motion-showcase.ts';
import { dashboardTemplate } from './dashboard.ts';
import { callSheetTemplate } from './call-sheet/document.ts';
import { golemDockTemplate, readDockTemplate } from './dock.ts';

/** The closed registry — the shipped templates, including the loop's own
 * surfaces (the golem and read docks, CLAUDE.md §15). */
export const TEMPLATES: readonly Template[] = [
  landingTemplate,
  toolTemplate,
  heroTemplate,
  productTemplate,
  listTemplate,
  portfolioTemplate,
  marketingTemplate,
  importDemoTemplate,
  motionShowcaseTemplate,
  dashboardTemplate,
  callSheetTemplate,
  golemDockTemplate,
  readDockTemplate,
];

/** Resolve an id against the registry, or return null for `template_not_registered`. */
export function byId(id: string): Template | null {
  return TEMPLATES.find((t) => t.id === id) ?? null;
}
