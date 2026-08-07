import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { MODE_NAMES, renderModePrompt } from './modes.ts';

export type FactoryTask = { line: number; label: string; checked: boolean };

export function listTasks(markdown: string): FactoryTask[] {
  return [...markdown.matchAll(/^- \[([ xX])\] (.+)$/gm)].map((match) => ({
    line: markdown.slice(0, match.index ?? 0).split('\n').length,
    label: match[2] ?? '',
    checked: (match[1] ?? '').toLowerCase() === 'x',
  }));
}

export function resolveTask(markdown: string, selector: string): FactoryTask {
  const needle = selector.trim().toLowerCase();
  const matches = listTasks(markdown).filter((task) => task.label.toLowerCase().includes(needle));
  if (matches.length !== 1) {
    throw new Error(matches.length === 0 ? `task not found: ${selector}` : `task selector is ambiguous: ${selector}`);
  }
  const task = matches[0];
  if (task === undefined) throw new Error(`task not found: ${selector}`);
  if (task.checked) throw new Error(`task already closed: ${selector}`);
  return task;
}

export function closeTask(markdown: string, task: FactoryTask): string {
  const lines = markdown.split('\n');
  const line = lines[task.line - 1];
  if (line === undefined) throw new Error(`task line missing: ${task.line}`);
  lines[task.line - 1] = line.replace('- [ ]', '- [x]');
  return lines.join('\n');
}

export function declaredGate(markdown: string, task: FactoryTask): string {
  // Spec labels wrap prose at ~70 chars; the gate's Verify line may sit up to
  // ten lines below the task line (label + continuation + blank line).
  const lines = markdown.split('\n').slice(task.line, task.line + 10);
  const verify = lines.find((line) => /^\s*-?\s*Verify:\s+`[^`]+`/.test(line));
  const command = verify?.match(/`([^`]+)`/)?.[1];
  if (command === undefined) throw new Error(`task has no nearby Verify command: ${task.label}`);
  return command;
}

type GateRecord = { date: string; unit: string; exit: number; tests: string[]; ran: string[] };
type FactoryState = { gates: Record<string, GateRecord> };

function recordGate(root: string, change: string, task: FactoryTask, command: string, exit: number): void {
  const path = resolve(root, 'tasks/state.json');
  const state = JSON.parse(readFileSync(path, 'utf8')) as FactoryState;
  state.gates.factory = {
    date: new Date().toISOString().slice(0, 10),
    unit: `${change}: ${task.label}`,
    exit,
    tests: [],
    ran: [command],
  };
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`);
}

export function closeChange(root: string, change: string, selector: string): void {
  const taskPath = resolve(root, 'openspec/changes', change, 'tasks.md');
  const original = readFileSync(taskPath, 'utf8');
  const task = resolveTask(original, selector);
  const command = declaredGate(original, task);
  const result = spawnSync('bash', ['-lc', command], { cwd: root, encoding: 'utf8', stdio: 'inherit' });
  const exit = result.status ?? 1;
  if (exit !== 0) throw new Error(`gate failed: ${command}`);
  recordGate(root, change, task, command, exit);
  writeFileSync(taskPath, closeTask(original, task));
  const event = `${new Date().toISOString()} factory ${change} — closed task: ${task.label}; gate: ${command}\n`;
  appendFileSync(resolve(root, 'tasks/session.log'), event);
  const sessionPath = resolve(root, 'tasks/SESSION.json');
  const session = JSON.parse(readFileSync(sessionPath, 'utf8')) as Array<Record<string, string>>;
  session.push({ timestamp: new Date().toISOString(), intent: `Close ${change} task`, tool: 'factory', rationale: task.label, result_code: String(exit) });
  writeFileSync(sessionPath, `${JSON.stringify(session, null, 2)}\n`);
}

function main(): void {
  const [command, change, selector] = process.argv.slice(2);
  const root = resolve(import.meta.dirname, '..');
  if (command === 'status') {
    for (const task of listTasks(readFileSync(resolve(root, 'openspec/changes', change ?? '', 'tasks.md'), 'utf8'))) {
      if (!task.checked) console.log(`${change} ${task.line}: ${task.label}`);
    }
    return;
  }
  if (command === 'mode') {
    const mode = change;
    if (mode === undefined) throw new Error(`usage: pnpm factory mode <${MODE_NAMES.join('|')}> <request>`);
    console.log(renderModePrompt(mode, selector ?? ''));
    return;
  }
  if (command !== 'close' || change === undefined || selector === undefined) {
    throw new Error(`usage: pnpm factory status <change> | pnpm factory mode <${MODE_NAMES.join('|')}> <request> | pnpm factory close <change> <task selector>`);
  }
  closeChange(root, change, selector);
}

if (process.argv[1]?.endsWith('tasks/factory.ts')) main();
