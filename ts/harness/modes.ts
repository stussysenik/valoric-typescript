// The mode contract: re-exports the task-side profiles (tasks/modes.ts) so the
// seam and the law share one vocabulary; opens a session by rendering the
// contract into the log's opening entry; an undeclared mode refuses by name.

import { MODE_NAMES, modeProfile, renderModePrompt } from '../../tasks/modes.ts';
import { appendEntry, nextSeq, type ProcessLog, type ProcessLogEntry } from './log.ts';

export { MODE_NAMES, modeProfile, renderModePrompt, type ModeName, type ModeProfile } from '../../tasks/modes.ts';

const MODE_SET = new Set<string>(MODE_NAMES);

export type SessionOpen =
  | { kind: 'opened'; entry: ProcessLogEntry; log: ProcessLog }
  | { kind: 'refused'; refusal: Readonly<{ name: 'mode_unknown'; reason: string; question: string }> };

export function openSession(log: ProcessLog, mode: string, request: string): SessionOpen {
  if (!MODE_SET.has(mode)) {
    return {
      kind: 'refused',
      refusal: {
        name: 'mode_unknown',
        reason: `'${mode}' is not a declared mode`,
        question: `choose one of: ${MODE_NAMES.join(', ')}`,
      },
    };
  }
  const profile = modeProfile(mode);
  const entry: ProcessLogEntry = {
    seq: nextSeq(log),
    mode,
    intent: 'session-open',
    inputs: [request],
    outputs: [renderModePrompt(mode, request)],
    outcome: { kind: 'note', text: `session opened in ${mode}: ${profile.purpose}` },
  };
  const result = appendEntry(log, entry);
  // seq was nextSeq(log), so appendEntry cannot refuse here; the branch
  // exists only for the union, not for a reachable state.
  if (result.kind === 'refused') {
    throw new Error(`unreachable: session-open refused (${result.refusal.reason})`);
  }
  return { kind: 'opened', entry, log: result.log };
}

export function appendLoss(log: ProcessLog, mode: string, loss: string): { log: ProcessLog; entry: ProcessLogEntry } {
  const entry: ProcessLogEntry = {
    seq: nextSeq(log),
    mode,
    intent: 'loss',
    inputs: [loss],
    outputs: [],
    outcome: { kind: 'note', text: `loss discovered: ${loss}` },
  };
  const result = appendEntry(log, entry);
  if (result.kind === 'refused') {
    throw new Error(`unreachable: loss append refused (${result.refusal.reason})`);
  }
  return { log: result.log, entry };
}
