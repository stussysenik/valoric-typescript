// The process log: append-only entries, a deterministic fold, a named rewrite
// refusal. The factory's own transcript (§15) — every utterance lands here as
// a value that can be named, inspected, and pulled in as past context.

export type RefusalName =
  | 'intents_unknown'
  | 'intents_ambiguous'
  | 'log_readonly'
  | 'mode_unknown';

// Every entry carries exactly one outcome. `gate` and `refusal` are the
// spec's gateResult|refusal; `note` covers the process's own entries
// (session open, loss discovered), which are neither a gate run nor a refusal.
export type LogOutcome =
  | { kind: 'gate'; exitCode: number; proof: string }
  | { kind: 'refusal'; name: RefusalName; reason: string }
  | { kind: 'note'; text: string };

export type ProcessLogEntry = Readonly<{
  seq: number;
  mode: string;
  intent: string;
  inputs: readonly string[];
  outputs: readonly string[];
  outcome: LogOutcome;
}>;

export type ProcessLog = readonly ProcessLogEntry[];

export type AppendResult =
  | { kind: 'appended'; log: ProcessLog }
  | { kind: 'refused'; refusal: Readonly<{ name: 'log_readonly'; reason: string }> };

export function nextSeq(log: ProcessLog): number {
  const last = log[log.length - 1];
  return last === undefined ? 1 : last.seq + 1;
}

// The only write: append after the last seq. Any seq that is not after the
// last one is a rewrite of history and refuses by name — going back is a
// fork, never an edit.
export function appendEntry(log: ProcessLog, entry: ProcessLogEntry): AppendResult {
  const last = log[log.length - 1];
  if (last !== undefined && entry.seq <= last.seq) {
    return {
      kind: 'refused',
      refusal: {
        name: 'log_readonly',
        reason: `seq ${entry.seq} is not after the last appended seq ${last.seq}; the process log is append-only`,
      },
    };
  }
  return { kind: 'appended', log: [...log, entry] };
}

export type FoldState = Readonly<{
  entries: number;
  gates: Readonly<{ exitZero: number; nonZero: number }>;
  refusals: Readonly<Record<RefusalName, number>>;
  lastIntent: string | null;
}>;

// state = fold(log): a pure, deterministic projection. Same log, same state.
export function foldLog(log: ProcessLog): FoldState {
  const refusals: Record<RefusalName, number> = {
    intents_unknown: 0,
    intents_ambiguous: 0,
    log_readonly: 0,
    mode_unknown: 0,
  };
  let exitZero = 0;
  let nonZero = 0;
  for (const entry of log) {
    if (entry.outcome.kind === 'refusal') {
      refusals[entry.outcome.name] = (refusals[entry.outcome.name] ?? 0) + 1;
    } else if (entry.outcome.kind === 'gate') {
      if (entry.outcome.exitCode === 0) exitZero += 1;
      else nonZero += 1;
    }
  }
  const last = log[log.length - 1];
  return {
    entries: log.length,
    gates: { exitZero, nonZero },
    refusals,
    lastIntent: last === undefined ? null : last.intent,
  };
}
