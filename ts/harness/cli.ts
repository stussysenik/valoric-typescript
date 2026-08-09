// The NLPCLI entry (design.md): one utterance in, a process-log line out.
// Dispatched intents print their summary and exit with the gate's exit code;
// refusals name themselves on stderr and exit non-zero. The log is
// in-memory — durability across process restarts is the follow-on delta.

import { appendEntry, foldLog, nextSeq, type LogOutcome, type ProcessLog, type ProcessLogEntry, type RefusalName } from './log.ts';
import { parseUtterance } from './intent.ts';
import { dispatchIntent } from './dispatch.ts';
import { openSession } from './modes.ts';

const ROOT = process.cwd();

function parseArgs(argv: readonly string[]): { mode: string; utterance: string } {
  let mode = 'build';
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--mode') {
      mode = argv[i + 1] ?? '';
      i += 1;
    } else {
      rest.push(argv[i] ?? '');
    }
  }
  return { mode, utterance: rest.join(' ') };
}

function refuse(name: RefusalName, reason: string, question?: string): number {
  console.error(`REFUSED ${name} — ${reason}${question === undefined ? '' : `; ${question}`}`);
  return 1;
}

function append(log: ProcessLog, entry: ProcessLogEntry): ProcessLog {
  const result = appendEntry(log, entry);
  // seq was nextSeq(log), so the refusal branch is unreachable.
  if (result.kind === 'refused') throw new Error(`unreachable: append refused (${result.refusal.reason})`);
  return result.log;
}

function printLog(log: ProcessLog): void {
  for (const entry of log) {
    const outcome =
      entry.outcome.kind === 'gate' ? `gate exit ${entry.outcome.exitCode}` : entry.outcome.kind === 'refusal' ? `refused ${entry.outcome.name}` : entry.outcome.text;
    console.log(`[${entry.seq}] ${entry.mode} ${entry.intent} — ${outcome}`);
  }
  const folded = foldLog(log);
  console.log(`log: ${folded.entries} entries, ${folded.refusals.intents_unknown + folded.refusals.intents_ambiguous + folded.refusals.log_readonly + folded.refusals.mode_unknown} refusals, gates ${folded.gates.exitZero} ok / ${folded.gates.nonZero} failing`);
}

function main(argv: readonly string[]): number {
  const { mode, utterance } = parseArgs(argv);
  const opened = openSession([], mode, utterance);
  if (opened.kind === 'refused') {
    return refuse(opened.refusal.name, opened.refusal.reason, opened.refusal.question);
  }
  const parsed = parseUtterance(utterance);
  let log = opened.log;
  if (parsed.kind === 'refusal') {
    const entry: ProcessLogEntry = {
      seq: nextSeq(log),
      mode,
      intent: utterance,
      inputs: [utterance],
      outputs: [],
      outcome: { kind: 'refusal', name: parsed.refusal.name, reason: parsed.refusal.reason },
    };
    log = append(log, entry);
    const exit = refuse(parsed.refusal.name, parsed.refusal.reason, parsed.refusal.question);
    printLog(log);
    return exit;
  }
  const result = dispatchIntent(ROOT, parsed.intent);
  let outcome: LogOutcome;
  let summary: string;
  let exitCode: number;
  if (result.kind === 'refused') {
    outcome = { kind: 'refusal', name: result.refusal.name, reason: result.refusal.reason };
    summary = `REFUSED ${result.refusal.name} — ${result.refusal.reason}${result.refusal.question === undefined ? '' : `; ${result.refusal.question}`}`;
    exitCode = 1;
  } else {
    outcome = { kind: 'gate', exitCode: result.exitCode, proof: result.summary };
    summary = result.summary;
    exitCode = result.exitCode;
  }
  const entry: ProcessLogEntry = {
    seq: nextSeq(log),
    mode,
    intent: parsed.intent.verb,
    inputs: [utterance],
    outputs: [summary],
    outcome,
  };
  log = append(log, entry);
  if (result.kind === 'refused') console.error(summary);
  else console.log(summary);
  printLog(log);
  return exitCode;
}

process.exit(main(process.argv.slice(2)));
