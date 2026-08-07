// Headless contract gate for implementation-ready OpenSpec changes.
// Usage: node tasks/check-spec-contract.mjs <change-id>

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const change = process.argv[2];
if (change === undefined || !/^[a-z0-9-]+$/.test(change)) {
  console.error('usage: node tasks/check-spec-contract.mjs <change-id>');
  process.exit(1);
}

const base = join(root, 'openspec', 'changes', change);
const proposalPath = join(base, 'proposal.md');
const tasksPath = join(base, 'tasks.md');
const specsPath = join(base, 'specs');
const fail = (message) => {
  console.error(`FAIL ${message}`);
  process.exitCode = 1;
};

for (const path of [proposalPath, tasksPath, specsPath]) {
  if (!existsSync(path)) fail(`missing ${path}`);
}
if (!existsSync(proposalPath) || !existsSync(tasksPath) || !existsSync(specsPath)) process.exit(1);

const proposal = readFileSync(proposalPath, 'utf8');
const tasks = readFileSync(tasksPath, 'utf8');
const specText = [];
const visit = (directory) => {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) visit(path);
    else if (entry === 'spec.md') specText.push(readFileSync(path, 'utf8'));
  }
};
visit(specsPath);
if (specText.length === 0) fail('no spec.md found under specs/<capability>/');

if (!/strongest objection|strongest objection/i.test(proposal)) fail('proposal must state the strongest objection');
if (!/NOT PROVEN|not proven/i.test(proposal)) fail('proposal must state NOT PROVEN claims');
if (!/## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements/.test(specText.join('\n'))) fail('spec must contain a delta section');
const requirements = specText.join('\n').match(/^### Requirement:/gm)?.length ?? 0;
const scenarios = specText.join('\n').match(/^#### Scenario:/gm)?.length ?? 0;
if (requirements === 0) fail('spec must contain at least one requirement');
if (scenarios < requirements) fail(`every requirement needs a scenario (${scenarios}/${requirements})`);
const taskCount = tasks.match(/^\s*- \[[ xX]\] /gm)?.length ?? 0;
const verifyCount = tasks.match(/^\s*- Verify: `[^`]+`/gm)?.length ?? 0;
if (taskCount === 0) fail('tasks.md must contain checklist tasks');
if (verifyCount < taskCount) fail(`every task needs a Verify command (${verifyCount}/${taskCount})`);
// Word-boundaried: a path like `server/` must not trip `serve`, and
// `screenshot` in a filename must not trip `screenshot`'s neighbors — the
// gate flags tool invocations (chrome, browser, mcp, screenshot, vite
// preview, serve), not words that merely contain them.
if (/Verify: `[^`]*\b(chrome|browser|mcp|screenshot|vite preview|serve)\b[^`]*`/i.test(tasks)) {
  fail('Verify commands must be headless; visual/browser review is user-requested only');
}

if (process.exitCode !== 1) console.log(`spec contract: PASS — ${change}, ${requirements} requirements, ${taskCount} tasks, headless gates`);
