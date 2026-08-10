//! Daily garden driver (openspec/changes/agentic-loop/, batch 2 — the
//! "tend + research + plan" synthesis the loop was missing).
//!
//! Reads the REAL tree state and the REAL corpus, folds the worst refusal
//! class, and synthesizes a grounded daily plan: a thesis, a falsifier,
//! the day's work order, and a handoff that compounds across days. No web
//! call lives here — research is a separate phase this script PREPARES, so
//! the plan is evidence-grounded before a byte moves.
//!
//! Run: node tasks/garden/daily-driver.mjs
//! Output: tasks/garden/daily/YYYY-MM-DD.md + tasks/garden/handoff.md

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { foldCorpus, readCorpus } from '../corpus/journal.mjs';
import { buildResearchCommands, parseFindings } from './research.mjs';

const ROOT = process.cwd();
const readJSON = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const readJSONIfExists = (p) => (existsSync(join(ROOT, p)) ? readJSON(p) : null);
const today = new Date().toISOString().slice(0, 10);

// --- 1. READ REAL STATE -----------------------------------------------------
const state = readJSON('tasks/state.json');
const corpus = foldCorpus(join(ROOT, 'tasks/corpus'));
const corpusRecords = readCorpus(join(ROOT, 'tasks/corpus')).records;

// --- 2. FOLD WORST REFUSAL CLASS -------------------------------------------
// Count refusal rules across the corpus; the worst class is the loop's
// research target (§15: planning is evidence-driven, not taste).
const ruleCounts = {};
let failCount = 0;
for (const r of corpusRecords) {
  if (r.gateResult !== 'fail' || !Array.isArray(r.refusals)) continue;
  failCount++;
  for (const ref of r.refusals) {
    const rule = typeof ref === 'object' && ref && typeof ref.rule === 'string'
      ? ref.rule
      : (typeof ref === 'string' ? ref : null);
    if (rule) ruleCounts[rule] = (ruleCounts[rule] ?? 0) + 1;
  }
}
const worst = Object.entries(ruleCounts)
  .map(([rule, count]) => ({ rule, count }))
  .sort((a, b) => b.count - a.count || (a.rule < b.rule ? -1 : 1));
const worstClass = worst[0] ?? null;

// --- 3. PENDING VERDICTS (the loop's open loop) -----------------------------
const pending = corpusRecords
  .filter((r) => r.userVerdict === 'pending' || r.userVerdict == null)
  .map((r) => ({
    briefId: r.briefId ?? r.archetype ?? 'unknown',
    archetype: r.archetype ?? 'unknown',
    kind: r.kind,
    gate: r.gateResult,
  }));

// --- 4. PARKED ITEMS NEEDING ATTENTION -------------------------------------
const parked = (state.parked ?? []).map((p) => ({
  sitting: p.sitting,
  item: typeof p.item === 'string' ? p.item : JSON.stringify(p.item).slice(0, 200),
}));
const parkedBySitting = (s) => parked.filter((p) => p.sitting === s).length;

// --- 5. QUEUE TOP -----------------------------------------------------------
const queue = (state.next ?? []).map((n, i) => ({ i, text: n }));
const top = queue[0] ?? null;

// --- 5b. RESEARCH ARTIFACT (optional, from a prior research phase) ----------
// If tasks/garden/daily/research-<today>.json exists, the research phase
// already ran — consume its accepted findings so the plan is grounded in
// real evidence, not just the queue.
const researchArtifact = readJSONIfExists(`tasks/garden/daily/research-${today}.json`);
const priorFindings = researchArtifact?.findings
  ? parseFindings(researchArtifact.findings)
  : { accepted: [], refused: [] };

// --- 6. SYNTHESIZE DAILY PLAN ----------------------------------------------
// The thesis is the claim today's work makes true. The falsifier is the
// gate that disproves it. Both are grounded in the queue + corpus, not
// invented.
const stage = '-1 -> 0'; // §21: current product stage (locked by evidence)
const thesis = top
  ? `Advance queue[0]: ${top.text.slice(0, 120)}`
  : 'No queue head — tend parked/REVIEW items and re-measure the cumulative gate.';
const falsifier = top
  ? `The named Verify gate for queue[0] exits 0; the diff is committed on a settled tree.`
  : 'Cumulative verify.sh exits 0 on a gate-settled tree.';

// Research target: the worst refusal class, or the top queue item's seam.
const researchTarget = worstClass
  ? `Refusal class "${worstClass.rule}" (count ${worstClass.count}) — what DX/tooling trend in this seam would prevent it?`
  : pending.length > 0
    ? `Pending verdicts (${pending.length}) — what shipped-pattern would de-risk the top pending artifact?`
    : 'No refusal signal — research the top queue item\'s competitive seam for a leverage point.';

// The exact research commands the session runs (reproducible, copy-paste).
const researchCommands = buildResearchCommands(researchTarget, { broad: false });

// --- 7. WRITE DAILY PLAN ----------------------------------------------------
mkdirSync(join(ROOT, 'tasks/garden/daily'), { recursive: true });

const plan = `# GARDEN PLAN — ${today}

CURRENT STAGE: ${stage} (§21 — earned by a named user completing the value event, not by LOC)

## THESIS
${thesis}

## FALSIFIER
${falsifier}

## EVIDENCE (folded from the live tree)
- corpus: ${corpus.ok?.total ?? 0} records (${corpus.ok?.perKind?.generation ?? 0} generation, ${corpus.ok?.perKind?.reveal ?? 0} reveal)
- gate failures in corpus: ${failCount}
- worst refusal class: ${worstClass ? `${worstClass.rule} (${worstClass.count})` : 'none'}
- pending verdicts: ${pending.length} (${pending.slice(0, 5).map((p) => p.briefId).join(', ')}${pending.length > 5 ? ', …' : ''})
- parked: ${parked.length} total — ${parkedBySitting('ROUTED')} ROUTED, ${parkedBySitting('REVIEW')} REVIEW, ${parkedBySitting('CLOSED')} CLOSED
- queue head: ${top ? `queue[0]` : 'EMPTY'}

## RESEARCH TARGET (prepare before building)
${researchTarget}

## RESEARCH FINDINGS ${priorFindings.accepted.length > 0 ? `(${priorFindings.accepted.length} accepted, ${priorFindings.refused.length} refused)` : '(none yet — run the commands below)'}
${priorFindings.accepted.length > 0
  ? priorFindings.accepted.map((f, i) => `${i + 1}. [${f.mechanism}] ${f.claim} → \`${f.path}\` (${f.evidence.slice(0, 80)})`).join('\n')
  : priorFindings.refused.length > 0
    ? `All findings refused: ${priorFindings.refused.map((r) => r.refusal).join(', ')}`
    : 'No research artifact for today yet.'}

## RESEARCH COMMANDS (run first if no findings above)
${researchCommands.commands.map((c) => `- **${c.kind}**: \`${c.query}\`\n  _${c.note}_`).join('\n')}

## TODAY'S WORK ORDER
1. **GRILL** — confirm or reject the thesis + falsifier above. A rejected thesis is a refusal with zero bytes; do not build.
2. **RESEARCH** — web-search the research target; every finding must name a mechanism (spec / gate / refusal-rule / prompt / test) or be refused as \`loop_unmechanized\`.
3. **TEND** — execute the approved work order through the factory (openspec → impl → tdd → review → gate). One phase, one commit, one bounded slice.
4. **JOURNAL** — corpus record (generation or reveal) + lessons delta + this handoff updated.

## DEPENDENCIES
- Consumes: tasks/state.json, tasks/corpus/, the factory pipeline.
- Must not touch: another lane's owned paths; visual verdicts (Face Law 9 — NOT PROVEN, hand the packet).

## NOT PROVEN
- Visual quality of any served face (Face Law 9).
- User verdicts on pending artifacts (require a named user act).
- Stage promotion (requires a named user completing the value event, §21).

## NEXT FALSIFIER
The smallest act that flips today's verdict: run the named Verify gate for queue[0] on a gate-settled tree. Red before green.
`;

writeFileSync(join(ROOT, `tasks/garden/daily/${today}.md`), plan, 'utf8');

// --- 8. WRITE HANDOFF (compounds across days) ------------------------------
const handoff = `# GARDEN HANDOFF — ${today}

## WHERE THE GARDEN STANDS
- Last plan: tasks/garden/daily/${today}.md
- Queue head: ${top ? top.text.slice(0, 160) : 'EMPTY'}
- Worst refusal: ${worstClass ? `${worstClass.rule} (${worstClass.count})` : 'none'}
- Pending verdicts: ${pending.length}
- Stage: ${stage}

## WHAT THE NEXT SESSION MUST DO
1. Read this handoff + the daily plan.
2. Re-fold the corpus (new records may have landed).
3. Re-run the daily driver: \`node tasks/garden/daily-driver.mjs\`.
4. GRILL the user on the new thesis before building.

## OPEN LOOPS
${pending.map((p) => `- pending verdict: ${p.briefId} (${p.kind}, gate ${p.gate})`).join('\n') || '- none'}
${worstClass ? `- refusal class to attack: ${worstClass.rule}` : ''}
`;

writeFileSync(join(ROOT, 'tasks/garden/handoff.md'), handoff, 'utf8');

// --- 9. PRINT SUMMARY -------------------------------------------------------
console.log(`\n🌱  GARDEN PLAN — ${today}`);
console.log(`    stage:       ${stage}`);
console.log(`    thesis:      ${thesis.slice(0, 90)}`);
console.log(`    falsifier:   ${falsifier.slice(0, 90)}`);
console.log(`    evidence:    ${corpus.ok?.total ?? 0} corpus records, ${failCount} gate fails, ${pending.length} pending verdicts`);
console.log(`    worst class: ${worstClass ? `${worstClass.rule} (${worstClass.count})` : 'none'}`);
console.log(`    research:    ${researchTarget.slice(0, 90)}`);
console.log(`\n    wrote: tasks/garden/daily/${today}.md`);
console.log(`    wrote: tasks/garden/handoff.md`);
console.log(`\n    NEXT: read the plan, GRILL the thesis, then research → tend → journal.`);
