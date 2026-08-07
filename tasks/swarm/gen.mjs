// Regenerates tasks/swarm/agents/agent-NN.md and tasks/swarm/budget/agent-NN.json
// from tasks/swarm/MANIFEST.md. Deterministic: same manifest, same bytes.
// Usage: node tasks/swarm/gen.mjs   (no dependencies, node >= 18)

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const swarm = join(root, "tasks", "swarm");
const manifestPath = join(swarm, "MANIFEST.md");
const agentsDir = join(swarm, "agents");
const budgetDir = join(swarm, "budget");

export function parseManifest(text) {
  return text
    .split("\n")
    .filter((l) => /^\| \d{2} \|/.test(l))
    .map((l) => {
      const c = l.split("|").map((s) => s.trim());
      return {
        id: c[1],
        lane: c[2],
        mission: c[3],
        owned: c[4] === "—" ? [] : c[4].split(";").map((s) => s.trim()).filter(Boolean),
        deps: c[5] === "—" ? [] : c[5].split(",").map((s) => s.trim()).filter(Boolean),
        status: c[6],
        first: c[7],
      };
    });
}

const rows = parseManifest(readFileSync(manifestPath, "utf8"));

export function generate() {
  mkdirSync(agentsDir, { recursive: true });
  mkdirSync(budgetDir, { recursive: true });
  for (const r of rows) {
  const owned =
    r.owned.length === 0
      ? "- None — read-only lane; your budget checkpoint is your only write."
      : r.owned.map((p) => `- ${p}`).join("\n");
  const deps = r.deps.length === 0 ? "- Nothing" : r.deps.map((d) => `- agent ${d}`).join("\n");
  const block = r.status === "BLOCKED"
    ? "BLOCKED — a user gate stands between you and the build (your dossier says which)."
    : `READY — your first slice: ${r.first}`;
  const dossier = `# Agent ${r.id} — lane: ${r.lane}

You own ONE lane. The launch phrase was "continue working on the product, you're agent
${r.id}". ` +
    `Read tasks/swarm/PROTOCOL.md once, then this dossier, then tasks/swarm/budget/agent-${r.id}.json. ` +
    `Nothing else. The 150k-token cap is enforced by that shape.

## Mission
${r.mission}

## Owned paths (your write rights; everything else is read-only)
${owned}

## Depends on
${deps}

## Status
${block}

## Per-session shape (the hard cap)
- One slice per session: one unchecked task from your change's tasks.md, or one <=100
  LOC unit where the lane has no tasks yet. Red-first: failing repro, smallest fix.
- Run only your own gate. Never run verify.sh (agent 09, PM-01 owns it) and never browse
  paths you do not own.
- Close a task with: pnpm factory close <change> "<exact task text>".
- End every session by appending a checkpoint to tasks/swarm/budget/agent-${r.id}.json,
  printing the report block (PROTOCOL §8), and stopping.

## Never
A second slice in one session. Files you do not own. Commits or staging (the commit is
the user's act). Promoting decisions. The user's verdicts.
`;
  writeFileSync(join(agentsDir, `agent-${r.id}.md`), dossier);

  // Preserve the session ledger: a regeneration must never erase checkpoints.
  // The board's audit trail (collision yields, open_slice flags, 150k cap
  // evidence) is the record PM-02 folds and PM-03 routes on — a wipe would be
  // silent data loss, and check-swarm cannot catch it (it only checks cap).
  const priorPath = join(budgetDir, `agent-${r.id}.json`);
  const prior = existsSync(priorPath) ? JSON.parse(readFileSync(priorPath, "utf8")) : null;
  const budget = {
    lane: `agent-${r.id}`,
    mission: r.mission,
    cap: 150000,
    sessions: prior?.sessions ?? [],
    open_slice: prior?.open_slice ?? false,
  };
  writeFileSync(join(budgetDir, `agent-${r.id}.json`), JSON.stringify(budget, null, 2) + "\n");
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  generate();
  console.log(`gen: ${rows.length} lanes -> dossiers + budgets (agents/ and budget/ under tasks/swarm/)`);
  if (!existsSync(join(swarm, "check-swarm.mjs"))) {
    console.error("gen: check-swarm.mjs missing — run the gate after generating.");
  }
}
