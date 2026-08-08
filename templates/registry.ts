//! templates/registry.ts — the closed template registry (openspec/changes/
//! templates, spec Requirement 1). The shipped set; the union gate is in
//! gate.ts. A build from an id outside this registry refuses by name.

import type { Template } from './model.ts';
import { landingTemplate } from './landing.ts';
import { toolTemplate } from './tool.ts';
import { heroTemplate } from './hero.ts';
import { dashboardTemplate } from './dashboard.ts';
import { callSheetTemplate } from './call-sheet/document.ts';

/** The closed registry — the shipped templates. */
export const TEMPLATES: readonly Template[] = [landingTemplate, toolTemplate, heroTemplate, dashboardTemplate, callSheetTemplate];

/** Resolve an id against the registry, or return null for `template_not_registered`. */
export function byId(id: string): Template | null {
  return TEMPLATES.find((t) => t.id === id) ?? null;
}
