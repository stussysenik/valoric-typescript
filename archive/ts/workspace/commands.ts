//! The shell command registry (workspace 10.1, D38): one table of
//! `{id, label}` rows per page, ids hierarchical (`page.*`, `panel.*`),
//! dispatch by id or by title through one seam, and a panel or a device
//! added to its source arrives dispatched — nothing to keep in step.

export type CommandPage = 'design' | 'logic' | 'motion';

export type CommandId =
  | 'page.design'
  | 'page.logic'
  | 'page.motion'
  | 'panel.layers'
  | 'panel.palette'
  | 'panel.inspector'
  | 'insert'
  | 'layout'
  | 'reset'
  | 'preview'
  | 'play'
  | 'rulers'
  | 'publish'
  | 'edit.undo'
  | 'edit.redo'
  | 'zoom.in'
  | 'zoom.out'
  | 'fit';

export interface CommandRow {
  readonly id: CommandId;
  readonly label: string;
}

const PAGE_IDS: Record<CommandPage, CommandId> = {
  design: 'page.design',
  logic: 'page.logic',
  motion: 'page.motion',
};

const PAGE_LABELS: Record<CommandPage, string> = {
  design: 'Design',
  logic: 'Logic',
  motion: 'Motion',
};

const PANEL_IDS: Record<string, CommandId> = {
  Layers: 'panel.layers',
  Palette: 'panel.palette',
  Inspector: 'panel.inspector',
};

export function pageIdFor(page: CommandPage): CommandId {
  return PAGE_IDS[page];
}

/** The panel toggle rows a page carries, one per side — derived from the
 * page's own panel words, never a second list. */
export function panelIdsForPage(page: CommandPage): { left: CommandId; right: CommandId } {
  const pairs: Record<CommandPage, { left: CommandId; right: CommandId }> = {
    design: { left: 'panel.layers', right: 'panel.inspector' },
    logic: { left: 'panel.palette', right: 'panel.inspector' },
    motion: { left: 'panel.layers', right: 'panel.inspector' },
  };
  return pairs[page];
}

export const COMMON: readonly CommandId[] = ['page.design', 'page.logic', 'page.motion', 'edit.undo', 'edit.redo', 'zoom.in', 'zoom.out', 'fit', 'rulers', 'publish'];

const PAGE_VERBS: Record<CommandPage, CommandId[]> = {
  design: ['insert', 'layout'],
  logic: ['reset', 'preview'],
  motion: ['play'],
};

/** The one table: page verbs first, then panel toggles, then the common
 * rows — a panel or a verb added to its page arrives dispatched. */
export function registryForPage(page: CommandPage): readonly CommandRow[] {
  const verbs = PAGE_VERBS[page] as readonly CommandId[];
  const panels = panelIdsForPage(page);
  const ids: CommandId[] = [...verbs, panels.left, panels.right, ...COMMON];
  return ids.map((id) => ({ id, label: labelFor(id) }));
}

const VERB_LABELS: Record<string, string> = {
  insert: 'Insert',
  layout: 'Auto Layout',
  reset: 'Reset',
  preview: 'Preview',
  play: 'Play',
  rulers: 'Rulers',
  publish: 'Publish',
  'edit.undo': 'Undo',
  'edit.redo': 'Redo',
  'zoom.in': 'Zoom In',
  'zoom.out': 'Zoom Out',
  fit: 'Fit',
};

function labelFor(id: CommandId): string {
  if (id.startsWith('page.')) {
    const page = id.slice('page.'.length) as CommandPage;
    return PAGE_LABELS[page];
  }
  for (const [label, pid] of Object.entries(PANEL_IDS)) {
    if (pid === id) return label;
  }
  return VERB_LABELS[id] ?? id;
}

/** One seam: an id or a title (the palette and the older call sites name
 * commands the way a person reads them); anything the page's registry does
  * not carry resolves to null. */
export function resolveCommand(page: CommandPage, idOrLabel: string): CommandRow | null {
  const rows = registryForPage(page);
  const byId = rows.find((row) => row.id === idOrLabel);
  if (byId !== undefined) return byId;
  const byLabel = rows.find((row) => row.label === idOrLabel);
  return byLabel ?? null;
}
