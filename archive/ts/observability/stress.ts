import type { LogEngine } from '../canvas/binding.ts';

export interface StressCommand {
  readonly id: string;
  readonly t: number;
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

export interface DeliveryState {
  readonly delivered: readonly string[];
  readonly accepted: boolean;
  readonly refusal: { readonly rule: string; readonly path: string } | null;
}

export function deliverCommand(log: LogEngine, seen: readonly string[], command: StressCommand): DeliveryState {
  if (command.path === '') return { delivered: seen, accepted: false, refusal: { rule: 'command_path', path: 'path' } };
  if (seen.includes(command.id)) return { delivered: seen, accepted: false, refusal: { rule: 'duplicate_command', path: command.id } };
  log.append(command.t, 'human', 'set', command.path, command.fields);
  return { delivered: [...seen, command.id], accepted: true, refusal: null };
}
