/** The GUI vocabulary is a boundary contract, not a second document model. */
export const GUI_COMMANDS = [
  'Design',
  'Logic',
  'Motion',
  'Publish',
  'Undo',
  'Redo',
] as const;

export type GuiCommand = (typeof GUI_COMMANDS)[number];

export interface GuiCommandFixture {
  readonly command: GuiCommand;
  readonly window: string;
  readonly eventBytes: string;
  readonly foldedFingerprint: string;
}

export const haxeCommandFixture: readonly GuiCommandFixture[] = GUI_COMMANDS.map((command) => ({
  command,
  window: command === 'Publish' ? 'Publish' : command,
  eventBytes: '',
  foldedFingerprint: '',
}));
