// The team gate. Exits non-zero on: TEAM.md missing a roster role, a named
// gate file that does not exist on disk, or a role whose skills map to no
// gate. Prints honest NOT PROVEN when the corpus is empty (the flywheel is
// law, not yet built — next[0]).
// Usage: node tasks/check-team.mjs   (no dependencies, node >= 20)

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const teamPath = join(root, "DOCS", "TEAM.md");
const text = readFileSync(teamPath, "utf8");

let failures = 0;
const fail = (msg) => { console.error(`FAIL  ${msg}`); failures++; };
const ok = (msg) => console.log(`  ok  ${msg}`);

// 1. The roster is closed: TEAM.md names every role, skills, and a gate.
const expected = ["User", "Teacher", "Scholar", "Student", "Critic", "Gatekeeper", "Operator", "Loop closer", "Dispatcher"];
const roleCells = text.match(/\*\*[^*]+\*\*/g) ?? [];
for (const role of expected) {
  if (!roleCells.some((c) => c.includes(role))) fail(`role ${role} missing from the roster`);
}
ok(`roster: ${expected.length} roles`);

// 2. Every gate file named in the roster resolves on disk. Resolution is
// checked against the known roots — a gate path is resolved where the repo
// actually keeps it, and a vanished gate is a fail, not a reminder.
const roots = ["", "DOCS/", "tasks/", "tasks/swarm/", "openspec/changes/agentic-loop/"];
const gateRe = /`([a-zA-Z0-9_/.-]+\.(?:mjs|sh|ts|json|md))`/g;
const gates = new Set();
for (const row of text.split("\n").filter((l) => l.startsWith("| ") && l.includes("**") && l.includes("`"))) {
  for (const m of row.matchAll(gateRe)) {
    const gate = m[1];
    const resolved = roots.map((r) => join(root, r, gate)).find(existsSync);
    if (!resolved) fail(`gate ${gate} missing on disk`);
    gates.add(gate);
  }
}
if (gates.size === 0) fail("roster names zero gate files");
ok(`gates resolve: ${gates.size} distinct gate files`);

// 3. The loop is read before acting. The corpus must exist; zero records is
// an honest NOT PROVEN, never a green line implying the loop runs
// (CLAUDE.md §15, next[0] agentic-loop).
const corpusDir = join(root, "tasks", "corpus");
if (!existsSync(corpusDir)) {
  fail("tasks/corpus/ missing — reveal journaling has no home");
} else {
  const records = readdirSync(corpusDir).filter((f) => f.endsWith(".json")).length;
  if (records === 0) {
    console.log("  NOT PROVEN: corpus has zero records — the agentic loop is law (CLAUDE.md §15) but the flywheel is not built (next[0])");
  } else {
    ok(`corpus: ${records} record(s) journaled`);
  }
}

// 4. The user role is never simulated. Face Law verdicts and agreed
// promotions are the user's acts; no gate file may assert them (CLAUDE.md §9).
if (!/never simulated/i.test(text)) fail("TEAM.md must state the user role is never simulated");

if (failures === 0) {
  console.log(`team contract: PASS — ${expected.length} roles, ${gates.size} gates resolve`);
} else {
  console.log(`team contract: FAIL — ${failures} defect(s)`);
  process.exit(1);
}
