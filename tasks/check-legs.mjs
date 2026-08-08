// Headless leg-coverage gate: every test file and leg script that verify.sh
// invokes must exist on disk (a dangling ref breaks the cumulative gate with
// a confusing not-found), and every tasks.md Verify command that names a TS
// test file must be wired into verify.sh or a leg (the FINDING-2 class — a
// lane's Verify gates that the cumulative gate never runs).
// Usage: node tasks/check-legs.mjs
// Exit 0 unless a verify.sh ref dangles (hard fail — the gate itself would
// break); unwired Verify commands print NOT PROVEN lines, never a fail
// (wiring is PM-01's act; user-review Verify gates are legitimate unwired).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const verify = readFileSync(join(root, 'verify.sh'), 'utf8');

/** Expand bash brace groups (`test-{a,b}.ts` -> `test-a.ts test-b.ts`). */
function expandBrace(ref) {
  const m = ref.match(/^([^{}]*)\{([^{}]+)\}(.*)$/);
  if (!m) return [ref];
  return m[2].split(',').flatMap((alt) => expandBrace(`${m[1]}${alt}${m[3]}`));
}

const exists = (p) => existsSync(join(root, p));

// --- 0. Every test file a WIRED leg runs also counts as covered ------------
// Legs run RELATIVE paths (`--test test.ts` from apps/rung-05/), so each ref
// resolves against the leg's own directory before matching.
const wiredByLeg = new Set();
const legRefsAll = [...verify.matchAll(/run '[^']*'\s+bash\s+([^\s|]+\.sh)/g)].map((m) => m[1]);
for (const leg of legRefsAll) {
  if (!exists(leg)) continue;
  const body = readFileSync(join(root, leg), 'utf8');
  const legDir = join(root, ...leg.split('/').slice(0, -1));
  for (const m of body.matchAll(/--test\s+([^\s|]+\.ts)/g)) {
    for (const expanded of expandBrace(m[1])) {
      const rel = resolve(join(legDir, expanded)).replace(`${root}/`, '');
      wiredByLeg.add(rel);
      wiredByLeg.add(expanded);
    }
  }
}

// --- 1. Every file verify.sh references must exist -------------------------
const testRefs = [...verify.matchAll(/--test\s+([^\s|]+\.ts)/g)].flatMap((m) => expandBrace(m[1]));
const legRefs = legRefsAll;
const dangling = [...testRefs, ...legRefs].filter((p) => !exists(p));
if (dangling.length > 0) {
  console.error(`FAIL dangling verify.sh refs: ${dangling.join(', ')}`);
  process.exit(1);
}
console.log(`PASS leg refs resolve: ${testRefs.length} test file(s) + ${legRefs.length} leg(s), zero dangling`);

// --- 2. tasks.md Verify commands that name TS test files --------------------
const changeDirs = readdirSync(join(root, 'openspec', 'changes'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .toSorted();
const wired = [];
const unwired = [];
for (const change of changeDirs) {
  const tasksPath = join(root, 'openspec', 'changes', change, 'tasks.md');
  if (!existsSync(tasksPath)) continue;
  const tasks = readFileSync(tasksPath, 'utf8');
  for (const match of tasks.matchAll(/^\s*- Verify: `([^`]+)`/gm)) {
    const command = match[1];
    const namedFiles = [...command.matchAll(/(?:node [^`]*--test\s+)([^\s|]+\.ts)/g)].flatMap((m) => expandBrace(m[1]));
    if (namedFiles.length === 0) continue;
    const missing = namedFiles.filter((f) => !verify.includes(f) && !wiredByLeg.has(f) && !wiredByLeg.has(f.replace(/^\.\//, '')));
    if (missing.length === 0) {
      wired.push(`${change}: ${command}`);
    } else {
      unwired.push(`${change}: ${command} (unwired: ${missing.join(', ')})`);
    }
  }
}
for (const line of wired) {
  console.log(`WIRED ${line}`);
}
for (const line of unwired) {
  console.log(`NOT PROVEN (unwired Verify — PM-01's act or a user-review gate): ${line}`);
}
console.log(`wiring report: ${wired.length} wired / ${unwired.length} unwired across ${changeDirs.length} changes`);
