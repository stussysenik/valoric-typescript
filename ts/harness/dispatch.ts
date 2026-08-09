// Intent -> existing verb. The seam only: dispatch maps onto machinery that
// already runs this repo and adds no behavior. verify runs a named gate
// script, status folds tasks/state.json, promote is the factory's own
// closeChange (run the declared gate, record it, tick it). deliver/review
// have no stateless existing path in slice 1 — the pack seam (ts/publish.ts)
// needs a document State and the review-packet CLI is app-specific — so they
// refuse by name; the stage-delivery pack is the sequenced follow-on delta.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { closeChange, resolveTask } from '../../tasks/factory.ts';
import type { Intent } from './intent.ts';
import type { RefusalName } from './log.ts';

export type DispatchRefusal = Readonly<{
  name: RefusalName;
  reason: string;
  question?: string;
}>;

export type DispatchResult =
  | { kind: 'dispatched'; verb: string; summary: string; exitCode: number }
  | { kind: 'refused'; refusal: DispatchRefusal };

function refused(name: RefusalName, reason: string, question?: string): DispatchResult {
  return question === undefined
    ? { kind: 'refused', refusal: { name, reason } }
    : { kind: 'refused', refusal: { name, reason, question } };
}

export function dispatchIntent(root: string, intent: Intent): DispatchResult {
  switch (intent.verb) {
    case 'verify':
      return dispatchVerify(root, intent.args);
    case 'status':
      return dispatchStatus(root);
    case 'help':
      return dispatchHelp();
    case 'promote':
      return dispatchPromote(root, intent.args);
    case 'deliver':
      return dispatchDeliver(root, intent.args);
    case 'review':
      return dispatchReview(root, intent.args);
  }
}

function dispatchVerify(root: string, args: readonly string[]): DispatchResult {
  const script = args[0] ?? '';
  const scriptPath = path.resolve(root, script);
  if (!fs.existsSync(scriptPath)) {
    return refused('intents_unknown', `no gate named '${script}'`, 'which gate?');
  }
  const result = spawnSync('bash', ['-lc', script], { cwd: root, encoding: 'utf8' });
  const exitCode = result.status ?? 1;
  const output = (result.stdout ?? '').trim();
  const proof = output === '' ? '' : `: ${output.slice(0, 200)}`;
  return {
    kind: 'dispatched',
    verb: 'verify',
    summary: `gate ${script} exited ${exitCode}${proof}`,
    exitCode,
  };
}

function dispatchStatus(root: string): DispatchResult {
  const statePath = path.resolve(root, 'tasks/state.json');
  if (!fs.existsSync(statePath)) {
    return refused('intents_unknown', `no state at ${statePath}`);
  }
  // Boundary parse of the repo's own queue file.
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8')) as {
    phase?: string;
    next?: readonly string[];
    parked?: readonly unknown[];
  };
  return {
    kind: 'dispatched',
    verb: 'status',
    summary: `phase: ${state.phase ?? '(none)'}\nnext: ${state.next?.[0] ?? '(empty queue)'}\nparked: ${state.parked?.length ?? 0} entries`,
    exitCode: 0,
  };
}

function dispatchHelp(): DispatchResult {
  return {
    kind: 'dispatched',
    verb: 'help',
    summary: 'verbs: verify <gate>, deliver <target>, review <what>, promote <change> <task>, status, help',
    exitCode: 0,
  };
}

function dispatchPromote(root: string, args: readonly string[]): DispatchResult {
  const change = args[0] ?? '';
  const selector = args[1];
  if (selector === undefined) {
    return refused('intents_ambiguous', `promote ${change}: which task?`, 'name the task selector, e.g. promote <change> 1.1');
  }
  const taskPath = path.resolve(root, 'openspec/changes', change, 'tasks.md');
  if (!fs.existsSync(taskPath)) {
    return refused('intents_unknown', `no change named '${change}'`, 'which change?');
  }
  const markdown = fs.readFileSync(taskPath, 'utf8');
  try {
    resolveTask(markdown, selector);
  } catch (err) {
    return refused('intents_unknown', `no task '${selector}' in ${change}: ${String(err)}`);
  }
  // The promotion act is the factory's own verb: run the task's declared
  // gate, record it, tick it. A failing gate throws — report it as a
  // dispatched failure so the log records a gate outcome, not a refusal.
  try {
    closeChange(root, change, selector);
  } catch (err) {
    return { kind: 'dispatched', verb: 'promote', summary: `gate failed for ${change} task ${selector}: ${String(err)}`, exitCode: 1 };
  }
  return { kind: 'dispatched', verb: 'promote', summary: `promoted ${change} task ${selector} via its declared gate`, exitCode: 0 };
}

function dispatchDeliver(root: string, args: readonly string[]): DispatchResult {
  const target = args[0] ?? '';
  void root;
  return refused(
    'intents_unknown',
    `no deliverable named '${target}'; the stage-delivery pack (assets + gate report) is the follow-on delta, not built in slice 1`,
  );
}

function dispatchReview(root: string, args: readonly string[]): DispatchResult {
  const what = args[0] ?? '';
  void root;
  return refused(
    'intents_unknown',
    `no review seam named '${what}'; the review-packet CLI is app-specific and the generic user-review handoff is a follow-on delta`,
  );
}
