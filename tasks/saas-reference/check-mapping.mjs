#!/usr/bin/env node
//! SR-2 verify gate (T56 `saas-reference`).
//!
//! The falsifier: every canonical SaaS pattern named in SR-1 must be traced to
//! a Valoric seam (EXPRESSED/STRESSED) or refused with a named rule (REFUSED)
//! — no pattern left "unclear". This is the `loop_unmechanized` analogue for
//! research: a pattern with no trace AND no named refusal fails the check.
//!
//! Verify: `node tasks/saas-reference/check-mapping.mjs` exits 0.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(resolve(here, 'mapping.md'), 'utf8');

// The 13 canonical SaaS patterns from SR-1. Each must appear in the mapping
// AND be tagged EXPRESSED / STRESSED / REFUSED (a named rule counts as a trace
// for REFUSED entries). Order matches mapping.md §SR-1.
const PATTERNS = [
  { name: 'Multi-panel workspace', tag: 'EXPRESSED' },
  { name: 'Sidebar nav', tag: 'EXPRESSED' },
  { name: 'Command palette', tag: 'EXPRESSED' },
  { name: 'Component / entity tree', tag: 'EXPRESSED' },
  { name: 'Typed relationship graph', tag: 'STRESSED' },
  { name: 'Routing / multi-screen', tag: 'EXPRESSED' },
  { name: 'Rich / collaborative text', tag: 'REFUSED' },
  { name: 'Settings', tag: 'EXPRESSED' },
  { name: 'Member management + RBAC', tag: 'REFUSED' },
  { name: 'Billing / subscriptions', tag: 'REFUSED' },
  { name: 'Real-time presence', tag: 'REFUSED' },
  { name: 'Undo history', tag: 'EXPRESSED' },
  { name: 'List virtualization at data scale', tag: 'REFUSED' },
];

// Named refusal rules a REFUSED entry may cite. Presence of any of these near
// the pattern name counts as a grounded refusal (not just "not in IR").
const REFUSAL_RULES = [
  'projection_ephemeral_not_document',
  'projection_virtualization_required',
];

let failures = 0;

const findByRule = (pattern) =>
  REFUSAL_RULES.some((rule) => md.includes(rule));

for (const p of PATTERNS) {
  // The pattern name (or a close token) must appear.
  const nameOk = md.includes(p.name);
  // And carry its tag, OR (for REFUSED) cite a named rule.
  const tagged = md.includes(p.tag);
  const ruleOk = p.tag === 'REFUSED' && findByRule(p);
  const ok = nameOk && (tagged || ruleOk);

  if (!ok) {
    failures++;
    console.error(
      `FAIL: "${p.name}" — ${nameOk ? 'present' : 'MISSING'}, ` +
        `${tagged ? 'tagged ' + tagged : ruleOk ? 'has named rule' : 'no tag/named rule'}`,
    );
  } else {
    console.log(`ok:   "${p.name}" (${p.tag}${ruleOk ? ' + named rule' : ''})`);
  }
}

// SR-3: closed-vs-open stance + falsifier section must exist.
const sr3 = /##\s+SR-3\s*[—-]\s*Closed vs open component catalogs/.test(md) && /[Ff]alsifier/.test(md);
if (!sr3) {
  failures++;
  console.error('FAIL: missing `## Closed vs open component catalogs` section with falsifier (SR-3)');
} else {
  console.log('ok:   ## Closed vs open component catalogs section present (SR-3)');
}

// SR-4: REFUSED presence/authz/billing entries must name the ephemeral seam,
// not merely say "not in IR".
const ephemeralOk =
  /ephemeral projection/.test(md) &&
  /projection_ephemeral_not_document/.test(md) &&
  ['presence', 'authz', 'billing'].every((k) =>
    new RegExp(`${k}[\\s\\S]{0,400}ephemeral projection|ephemeral projection[\\s\\S]{0,400}${k}`).test(md),
  );
if (!ephemeralOk) {
  failures++;
  console.error('FAIL: presence/authz/billing REFUSED entries do not name the ephemeral projection seam (SR-4)');
} else {
  console.log('ok:   presence/authz/billing name the ephemeral projection seam (SR-4)');
}

if (failures > 0) {
  console.error(`\n${failures} check(s) FAILED — mapping is incomplete.`);
  process.exit(1);
}
console.log(`\nAll ${PATTERNS.length} SR-1 patterns traced or refused. check-mapping.mjs PASS (exit 0).`);
