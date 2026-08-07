export type CommandPage = 'design' | 'logic' | 'motion';
export type CommandAction = 'Insert' | 'Reset' | 'Preview' | 'Play' | 'Rulers' | 'Publish' | 'Undo' | 'Redo' | 'Zoom In' | 'Zoom Out' | 'Fit' | 'Layers' | 'Palette' | 'Inspector';
export type CommandIntent =
  | { readonly kind: 'page'; readonly page: CommandPage }
  | { readonly kind: 'action'; readonly name: CommandAction };

const common = ['Design', 'Logic', 'Motion', 'Undo', 'Redo', 'Zoom In', 'Zoom Out', 'Fit', 'Rulers', 'Publish'];

export function commandsForPage(page: CommandPage): readonly string[] {
  const pageCommands: Record<CommandPage, readonly string[]> = {
    design: ['Insert', 'Layers', 'Inspector', ...common],
    logic: ['Reset', 'Preview', 'Palette', 'Inspector', ...common],
    motion: ['Play', 'Layers', 'Inspector', ...common],
  };
  return pageCommands[page];
}

export function commandIntent(page: CommandPage, label: string): CommandIntent | null {
  if (label === 'Design' || label === 'Logic' || label === 'Motion') {
    return { kind: 'page', page: label.toLowerCase() as CommandPage };
  }
  if (commandsForPage(page).includes(label) === false) return null;
  const actions: readonly CommandAction[] = ['Insert', 'Reset', 'Preview', 'Play', 'Rulers', 'Publish', 'Undo', 'Redo', 'Zoom In', 'Zoom Out', 'Fit', 'Layers', 'Palette', 'Inspector'];
  return actions.includes(label as CommandAction)
    ? { kind: 'action', name: label as CommandAction }
    : null;
}
