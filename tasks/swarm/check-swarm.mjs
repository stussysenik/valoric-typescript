// The swarm gate. Exits non-zero on: missing manifest/dossiers/budgets, ownership
// overlap, dependency cycles, unclaimed open changes, a budget cap that is not the
// hard 150000, or a dossier that lost its hard rules.
// Usage: node tasks/swarm/check-swarm.mjs   (no dependencies, node >= 20)
// Reads MANIFEST.md with the same parser as gen.mjs — drift is a fail, not a warning.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseManifest } from "./gen.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const swarm = join(root, "tasks", "swarm");
const changesDir = join(root, "openspec", "changes");
const statePath = join(root, "tasks", "state.json");

const HARD_CAP = 150000;
let failures = 0;
const fail = (msg) => { console.error(`FAIL  ${msg}`); failures++; };
const ok = (msg) => console.log(`  ok  ${msg}`);

const rows = parseManifest(readFileSync(join(swarm, "MANIFEST.md"), "utf8"));
if (!rows.length) fail("MANIFEST.md parsed to zero lanes — the board file is empty, missing, or unparseable");

// 1. The board is exactly 12 lanes, ids unique.
const ids = new Set(rows.map((r) => r.id));
if (rows.length !== 12) fail(`manifest has ${rows.length} lanes, expected 12`);
for (let i = 1; i <= 12; i++) {
  const id = String(i).padStart(2, "0");
  if (!ids.has(id)) fail(`lane agent-${id} missing from manifest`);
}
ok(`board: ${rows.length} lanes`);

// 2. Every dossier and budget exists; budget carries the hard cap.
let ledgerTotal = 0;
for (const r of rows) {
  const d = join(swarm, "agents", `agent-${r.id}.md`);
  const b = join(swarm, "budget", `agent-${r.id}.json`);
  if (!existsSync(d)) { fail(`dossier agent-${r.id}.md missing — run node tasks/swarm/gen.mjs`); continue; }
  if (!existsSync(b)) { fail(`budget agent-${r.id}.json missing — run node tasks/swarm/gen.mjs`); continue; }
  const text = readFileSync(d, "utf8").toLowerCase();
  for (const needle of ["one slice", "cap", "never"]) {
    if (!text.includes(needle)) fail(`dossier agent-${r.id} lost rule needle "${needle}"`);
  }
  // A torn or mid-append budget JSON (a parallel session appending its
  // checkpoint while this gate reads) must be a named refusal, never an
  // uncaught throw — the gate is a gate, not a crash reporter.
  let budget;
  try {
    budget = JSON.parse(readFileSync(b, "utf8"));
  } catch (err) {
    fail(`budget agent-${r.id}.json unparseable (${err.message}) — torn or mid-append; re-run after the writer lands`);
    continue;
  }
  if (budget.cap !== HARD_CAP) fail(`budget agent-${r.id} cap is ${budget.cap}, law is ${HARD_CAP}`);
  if (typeof budget.open_slice !== "boolean") fail(`budget agent-${r.id} open_slice must be boolean`);
  if (!Array.isArray(budget.sessions)) fail(`budget agent-${r.id} sessions must be an array`);
  ledgerTotal += budget.sessions.length;
}
ok("dossiers + budgets: 12/12, cap = 150000, rules present");

// 2b. The ledger is the board's audit trail. gen.mjs once wrote `sessions: []`
// unconditionally, silently erasing every lane's checkpoint history (PM-03
// wave-2 finding); gen.mjs preserves it now, but the gate could not tell. If
// the board has ever run (session.log has history) yet no budget carries a
// single checkpoint, either a regeneration wiped the trail or sessions ran
// without checkpoints — both are audit failures, refused by name. PM-02/03
// adjudicate which by reading session.log's own lines.
const sessionLog = join(root, "tasks", "session.log");
if (existsSync(sessionLog) && readFileSync(sessionLog, "utf8").trim()) {
  if (ledgerTotal === 0) {
    fail("ledger wipe suspected: session.log has history but every budget's sessions array is empty — a regeneration erased the audit trail, or sessions ran without checkpoints");
  }
}
ok(`ledger: ${ledgerTotal} checkpoints across ${rows.length} budgets, session.log history present`);

// 3. Ownership disjointness. "dir/**" = prefix; anything else = exact path.
const entries = rows.flatMap((r) =>
  r.owned.map((p) => ({ id: r.id, raw: p, prefix: p.endsWith("/**"), path: p.endsWith("/**") ? p.slice(0, -3) : p }))
);
const conflicts = [];
const hits = (x, y) => (x.prefix && y.path.startsWith(x.path)) || (x.path === y.path) || (!x.prefix && !y.prefix && x.path === y.path);
for (let i = 0; i < entries.length; i++) {
  for (let j = i + 1; j < entries.length; j++) {
    const a = entries[i], b = entries[j];
    if (hits(a, b) || hits(b, a)) conflicts.push(`agent-${a.id} "${a.raw}" <-> agent-${b.id} "${b.raw}"`);
  }
}
if (conflicts.length) conflicts.forEach((c) => fail(`ownership overlap: ${c}`));
else ok(`ownership: ${entries.length} paths, zero overlaps`);

// 4. Deps resolve and the graph is acyclic.
const byId = new Map(rows.map((r) => [r.id, r]));
const visiting = new Set(), done = new Set();
const visit = (id, stack) => {
  if (done.has(id)) return;
  if (visiting.has(id)) { fail(`dependency cycle: ${[...stack, id].join(" -> ")}`); return; }
  visiting.add(id);
  for (const d of byId.get(id).deps) {
    if (!byId.has(d)) { fail(`agent-${id} depends on unknown agent ${d}`); continue; }
    visit(d, [...stack, id]);
  }
  visiting.delete(id);
  done.add(id);
};
rows.forEach((r) => visit(r.id, []));
ok("dependencies: all resolve, no cycles");

// 5. Every openspec change dir is claimed by a lane — unless fully checked and not
// parked on a user DECIDE. A dir with open work and no owner is a hole in the board.
// The parked list is parsed from state.json's parked[] array only — a raw substring
// match over the whole file also hits gates/not_proven records that merely name the
// dir, a false positive (deploy 2026-08-07).
const claimedDirs = new Set(
  entries
    .filter((e) => e.path.startsWith("openspec/changes/"))
    .map((e) => e.path.replace("openspec/changes/", "").split("/")[0]),
);
const claimsAllChanges = entries.some((e) => e.path === "openspec/changes");
let state;
try {
  state = JSON.parse(readFileSync(statePath, "utf8"));
} catch (err) {
  fail(`state.json unparseable (${err.message}) — torn or mid-write; re-run after PM-02 lands its fold`);
  state = { parked: [] };
}
const parked = (state.parked ?? [])
  .map((p) => (typeof p === "string" ? p : p?.item ?? ""))
  .filter((p) => p.includes("openspec/changes/"));
for (const dir of readdirSync(changesDir).toSorted()) {
  const full = join(changesDir, dir);
  if (!statSync(full).isDirectory()) continue;
  if (claimsAllChanges || claimedDirs.has(dir)) continue;
  const tasks = join(full, "tasks.md");
  let open = false;
  if (existsSync(tasks)) {
    const lines = readFileSync(tasks, "utf8").split("\n");
    open = lines.some((l) => /^\s*- \[ \]/.test(l));
  }
  const parkedHere = parked.some((p) => p.includes(`openspec/changes/${dir}`));
  if (open) fail(`change ${dir} has unchecked tasks and no owning lane — assign it in MANIFEST.md`);
  else if (parkedHere) fail(`change ${dir} sits in a parked DECIDE and has no custodian lane`);
}
ok("openspec coverage: every open or parked change has a custodian");

// 6. The resume contract (PROTOCOL §4). A checkpoint that ends PARTIAL must
// carry entry-level open_slice: true so the next session resumes exactly there
// (PROTOCOL §2). A budget whose LAST entry is PARTIAL without the marker is a
// stranded mid-slice session the register can no longer resume — refused by
// name. Historical non-last PARTIALs without the marker are superseded records
// (the lane recovered and closed later); they are printed, never failed — the
// ledger stays auditable without breaking a green board on old churn.
for (const r of rows) {
  const b = join(swarm, "budget", `agent-${r.id}.json`);
  let budget;
  try {
    budget = JSON.parse(readFileSync(b, "utf8"));
  } catch (err) {
    fail(`budget agent-${r.id}.json unparseable (${err.message}) — torn or mid-append; re-run after the writer lands`);
    continue;
  }
  const sessions = budget.sessions ?? [];
  const last = sessions[sessions.length - 1];
  if (last && last.result === "PARTIAL" && last.open_slice !== true) {
    fail(`agent-${r.id}: last checkpoint is PARTIAL without open_slice:true — a killed mid-slice session the register cannot resume (PROTOCOL §4)`);
  }
  for (const s of sessions) {
    if (s.result === "PARTIAL" && s.open_slice !== true && s !== last) {
      ok(`agent-${r.id}: historical PARTIAL without open_slice (${s.slice}) — superseded by later checkpoints, not stranded`);
    }
  }
  // The top-level open_slice is a summary mirror of the last checkpoint's
  // entry-level flag. A mirror that contradicts its entry (true entry, false
  // summary) hides an open resume from a glance at the file; entry-level stays
  // authoritative for the next session (PROTOCOL §2), so this is a PM-02
  // reconciliation item, printed, never a board fail.
  if (last && last.open_slice === true && budget.open_slice !== true) {
    ok(`agent-${r.id}: entry-level open_slice:true but top-level summary false — resume signal alive in the entry, mirror stale (PM-02 reconciliation)`);
  }
  if (last && last.open_slice !== true && budget.open_slice === true) {
    ok(`agent-${r.id}: top-level open_slice:true but last checkpoint closed — summary claims an open resume that no entry backs (PM-02 reconciliation)`);
  }
}
ok("ledger resume contract: no stranded PARTIAL checkpoint — every killed mid-slice session stays resumable");

// 6b. The checkpoint shape (PROTOCOL §4). Every non-ownership entry carries
// date/slice/result/gate/est_tokens/open_slice/note; result is one of the
// closed set, est_tokens one of LOW/MED/HIGH, entry-level open_slice boolean.
// Ownership entries (PROTOCOL §3) carry type/path/why instead. A malformed
// checkpoint is a ledger that cannot be folded or routed — refused by name.
for (const r of rows) {
  const b = join(swarm, "budget", `agent-${r.id}.json`);
  let budget;
  try {
    budget = JSON.parse(readFileSync(b, "utf8"));
  } catch { continue; }
  const sessions = budget.sessions ?? [];
  for (const [i, s] of sessions.entries()) {
    if (s.type === "ownership") {
      if (!s.path || !s.why) fail(`agent-${r.id} #${i}: ownership entry missing path/why`);
      continue;
    }
    for (const field of ["date", "slice", "result", "gate", "est_tokens", "open_slice", "note"]) {
      if (!(field in s)) fail(`agent-${r.id} #${i}: checkpoint missing ${field} (PROTOCOL §4)`);
    }
    if (!["PASS", "REFUSED", "PARTIAL"].includes(s.result)) fail(`agent-${r.id} #${i}: result "${s.result}" outside the closed set (PROTOCOL §4)`);
    if (!["LOW", "MED", "HIGH"].includes(s.est_tokens)) fail(`agent-${r.id} #${i}: est_tokens "${s.est_tokens}" outside LOW/MED/HIGH`);
    if (typeof s.open_slice !== "boolean") fail(`agent-${r.id} #${i}: open_slice must be boolean`);
  }
}
ok("checkpoint shape: every entry carries the PROTOCOL §4 fields and closed-set enums");

if (failures > 0) {
  console.error(`\nswarm gate: ${failures} failure(s). The board is not safe to launch.`);
  process.exit(1);
}
console.log("\nswarm gate: PASS — 12 lanes, disjoint ownership, acyclic deps, cap 150000, board safe.");
