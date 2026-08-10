//! Garden research discovery (openspec/changes/agentic-loop/, batch 2).
//!
//! Turns a research target into shell-runnable web-search commands and a
//! parser that converts raw findings into MECHANISM or REFUSAL. The actual
//! web fetch happens in the research session (web_search / shell); this
//! module is the COMMAND FACTORY + the EVIDENCE GATE — it never touches
//! the web itself, so it is deterministic and unit-testable.
//!
//! Why a separate module: the §15 loop closes only when a finding names a
//! mechanism (spec-requirement / gate / refusal-rule / prompt / brief) AND
//! a path it lands on. A finding that names neither is refused as
//! `loop_unmechanized` with zero bytes — no prose learning, ever.
//!
//! Run:
//!   node tasks/garden/research.mjs command "refusal class X"
//!       -> prints the shell commands a research session runs (copy-paste
//!          or pipe to sh).
//!   node tasks/garden/research.mjs parse < raw-findings.json
//!       -> reads raw findings on stdin, prints the validated plan or the
//!          named refusal.
//!   node tasks/garden/research.mjs summary < corpus-like-array.json
//!       -> prints ranked mechanisms by refusal class (evidence brief).

import { readFileSync } from 'node:fs';

export const MECHANISMS = ['spec-requirement', 'gate', 'refusal-rule', 'prompt', 'brief'];
export const REFUSAL_CLASSES = [
  'loop_unmechanized',   // names no mechanism + no path
  'loop_unevidenced',    // names a mechanism but no source/link
  'loop_untested',       // mechanism named but no gate to verify it
  'loop_parked',         // valid but depends on an unmet gate / user act
];

// --- 1. COMMAND FACTORY -----------------------------------------------------
// Build the shell commands a research session runs for a given target.
// The session executes these with web_search / WebFetch; this function only
// emits the prompts so the research brief is reproducible.
export function buildResearchCommands(target, opts = {}) {
  const breadth = opts.broad ? 'broad' : 'focused';
  const cmds = [];
  cmds.push({
    kind: 'web_search',
    query: `${target} — shipped patterns, tools, DX conventions (2025–2026)`,
    note: `${breadth} discovery: what do production projects actually ship here?`,
  });
  cmds.push({
    kind: 'web_search',
    query: `${target} — refusal modes, footguns, anti-patterns engineers hit`,
    note: 'stress test: where does this seam break in practice?',
  });
  if (opts.broad) {
    cmds.push({
      kind: 'web_search',
      query: `${target} — baseline adoption, framework support, MDN/caniuse status`,
      note: 'adoption lens: is this web-wide or niche?',
    });
  }
  return { target, breadth, commands: cmds };
}

// --- 2. EVIDENCE GATE -------------------------------------------------------
// A raw finding is an object the research session produces. Validate it:
// it must name a claim, a mechanism from MECHANISMS, and a path it lands
// on. Everything else is a named refusal with zero bytes.
export function validateFinding(f) {
  if (typeof f !== 'object' || f === null) return { refusal: 'loop_unreadable' };
  if (typeof f.claim !== 'string' || f.claim.trim() === '') return { refusal: 'loop_unmechanized', reason: 'no claim' };
  if (!MECHANISMS.includes(f.mechanism)) return { refusal: 'loop_unmechanized', reason: `mechanism must be one of ${MECHANISMS.join('|')}` };
  if (typeof f.path !== 'string' || f.path.trim() === '') return { refusal: 'loop_unmechanized', reason: 'no path named for the diff' };
  if (typeof f.evidence !== 'string' || f.evidence.trim() === '') return { refusal: 'loop_unevidenced', reason: 'no source/link for the claim' };
  return null;
}

// Parse many raw findings: split into accepted (mechanism) and refused.
export function parseFindings(rawList) {
  const accepted = [];
  const refused = [];
  for (const raw of rawList) {
    const refusal = validateFinding(raw);
    if (refusal) {
      refused.push({ raw, ...refusal });
    } else {
      accepted.push({
        claim: raw.claim.trim(),
        mechanism: raw.mechanism,
        path: raw.path.trim(),
        evidence: raw.evidence.trim(),
        gate: typeof raw.gate === 'string' ? raw.gate.trim() : null,
        dependsOn: Array.isArray(raw.dependsOn) ? raw.dependsOn : [],
      });
    }
  }
  return { accepted, refused };
}

// --- 3. EVIDENCE BRIEF ------------------------------------------------------
// Given a corpus-like array of findings, rank accepted mechanisms by the
// refusal class they would prevent (most-leverage first).
export function summarize(rawList) {
  const { accepted, refused } = parseFindings(rawList);
  const byMechanism = {};
  for (const a of accepted) {
    (byMechanism[a.mechanism] ??= []).push(a);
  }
  const ranked = Object.entries(byMechanism)
    .map(([mechanism, items]) => ({ mechanism, count: items.length, items }))
    .sort((a, b) => b.count - a.count);
  return { accepted: accepted.length, refused: refused.length, refusedByReason: _countRefusals(refused), ranked };
}

function _countRefusals(refused) {
  const counts = {};
  for (const r of refused) counts[r.refusal] = (counts[r.refusal] ?? 0) + 1;
  return counts;
}

// --- 4. CLI -----------------------------------------------------------------
function main() {
  const [,, mode, ...rest] = process.argv;
  if (mode === 'command') {
    const target = rest.join(' ') || process.env.RESEARCH_TARGET || 'DX tooling trends for local-first document pipelines';
    const broad = process.env.RESEARCH_BROAD === '1';
    const out = buildResearchCommands(target, { broad });
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  if (mode === 'parse' || mode === 'summary') {
    // Read JSON array from stdin.
    let text = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { text += c; });
    process.stdin.on('end', () => {
      let raw = [];
      try { raw = JSON.parse(text); if (!Array.isArray(raw)) raw = [raw]; } catch { raw = []; }
      if (mode === 'parse') {
        console.log(JSON.stringify(parseFindings(raw), null, 2));
      } else {
        console.log(JSON.stringify(summarize(raw), null, 2));
      }
    });
    return;
  }
  if (mode === 'refusals') {
    console.log(JSON.stringify({ REFUSAL_CLASSES, MECHANISMS }, null, 2));
    return;
  }
  console.log('usage: node tasks/garden/research.mjs <command|parse|summary|refusals> [target]');
  console.log('  command "target"  -> shell commands for the research session');
  console.log('  parse  < findings.json');
  console.log('  summary < findings.json');
  console.log('  refusals          -> list refusal classes + mechanisms');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
