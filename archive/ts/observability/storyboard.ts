export const STORYBOARD_ACTIONS = [
  'open_document',
  'create_component',
  'connect_component',
  'edit_layout',
  'undo',
  'reload',
  'publish_offline',
] as const;

export type StoryboardAction = (typeof STORYBOARD_ACTIONS)[number];

export interface StoryboardStep {
  readonly window: string;
  readonly action: StoryboardAction;
  readonly command: string;
  readonly before: string;
  readonly expected: string;
  readonly expectedEvents: number;
  readonly evidence: readonly string[];
  readonly onRefusal: { readonly rule: string; readonly path: string; readonly visible: string };
}

export interface Storyboard {
  readonly id: string;
  readonly document: string;
  readonly actions: readonly StoryboardStep[];
}

export interface StoryboardRefusal {
  readonly rule: string;
  readonly path: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function validStep(value: unknown, path: string): StoryboardRefusal | null {
  if (!isRecord(value)) return { rule: 'storyboard_step', path };
  if (typeof value.window !== 'string' || value.window === '') return { rule: 'storyboard_window', path: `${path}/window` };
  if (typeof value.action !== 'string' || !STORYBOARD_ACTIONS.includes(value.action as StoryboardAction)) {
    return { rule: 'storyboard_action', path: `${path}/action` };
  }
  for (const field of ['command', 'before', 'expected'] as const) {
    if (typeof value[field] !== 'string' || value[field] === '') return { rule: `storyboard_${field}`, path: `${path}/${field}` };
  }
  if (typeof value.expectedEvents !== 'number' || !Number.isInteger(value.expectedEvents) || value.expectedEvents < 0) {
    return { rule: 'storyboard_events', path: `${path}/expectedEvents` };
  }
  if (!Array.isArray(value.evidence) || value.evidence.length === 0 || !value.evidence.every((item) => typeof item === 'string' && item !== '')) {
    return { rule: 'storyboard_evidence', path: `${path}/evidence` };
  }
  if (!isRecord(value.onRefusal) || typeof value.onRefusal.rule !== 'string' || typeof value.onRefusal.path !== 'string' || typeof value.onRefusal.visible !== 'string') {
    return { rule: 'storyboard_refusal', path: `${path}/onRefusal` };
  }
  return null;
}

export function validateStoryboard(value: unknown): StoryboardRefusal | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.document !== 'string' || !Array.isArray(value.actions)) {
    return { rule: 'storyboard_shape', path: '' };
  }
  for (const [index, action] of value.actions.entries()) {
    const refusal = validStep(action, `actions/${index}`);
    if (refusal !== null) return refusal;
  }
  return null;
}

const step = (window: string, action: StoryboardAction, command: string, before: string, expected: string, expectedEvents: number, evidence: readonly string[]): StoryboardStep => ({
  window,
  action,
  command,
  before,
  expected,
  expectedEvents,
  evidence,
  onRefusal: { rule: 'command_rejected', path: 'command', visible: 'command refusal is visible in the active window' },
});

export const directCreateStoryboard: Storyboard = {
  id: 'direct-create-v1',
  document: 'empty valid document',
  actions: [
    step('Workspace', 'open_document', 'document.open', 'no document is loaded', 'empty document is visible', 0, ['trace/open-document']),
    step('Design', 'create_component', 'component.create', 'Design is visible and the document is empty', 'one component is visible', 3, ['trace/create-component']),
    step('Logic', 'connect_component', 'component.connect', 'two components are visible', 'the connection is visible', 3, ['trace/connect-component']),
    step('Design', 'edit_layout', 'component.layout', 'the created component is selected', 'the component has its new layout', 1, ['trace/edit-layout']),
    step('Design', 'undo', 'history.undo', 'the layout edit is visible', 'the previous layout is visible', 0, ['trace/undo']),
    step('Workspace', 'reload', 'document.reload', 'the event log is persisted', 'reloaded state matches the prior state', 0, ['trace/reload']),
    step('Publish', 'publish_offline', 'publish.offline', 'the reloaded state is valid', 'a deterministic offline artifact is produced', 0, ['trace/publish']),
  ],
};
