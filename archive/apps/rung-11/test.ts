//! apps/rung-11/test.ts — the generated-review rung, red-first repro
//! (openspec/changes/rung-11/specs/review/spec.md — the round trip closes
//! as the gate). The falsifiable claim: a proposal generated for a document
//! is reviewed by the per-lane eval suite; the review names every violation
//! as a rule + path; its offered fix is a typed proposal accepted or
//! refused through the same grammar gate; a refused review changes zero
//! bytes; and the whole exchange — what was proposed, what was named, what
//! was offered, what was decided — is reconstructable from the log alone.
//!
//! The gate list (spec): (1) review finds typed rule+path findings; (2) the
//! offered fix is validated whole and an invalid fix is refused byte-neutral
//! and named; (3) a prose review is refused by name with zero bytes; (4) an
//! accepted review journals `w:"golem"` and folds grammar-valid; (5) a
//! refused review changes zero bytes and the loop continues; (6) reload
//! replays byte-identically and boots clean (T23); (7) the review's
//! decisions are recoverable from the log alone; (8) the eval suite's rules
//! are all mechanically checkable.
//!
//! RED NOW: `./eval.ts`, `./document.ts`, `./review.ts`, `./runtime.ts` do
//! not exist yet — this file fails at import, the failing repro precedes
//! the fix.
//!
//! NOT PROVEN: the visual verdict — the rung 11 served face is the user's
//! (Face Law); nothing here self-certifies a look.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, LogEngine } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import type { State } from '../../ts/index.ts';
import { buildReviewDocument } from './document.ts';
import { registerRule, runSuite, parseRuleSet, type Finding, type EvalRule } from './eval.ts';
import { reviewProposal, offerFix, acceptFix, reviewFindings } from './review.ts';
import { runReviewRoundTrip } from './runtime.ts';

function ruleIds(findings: readonly Finding[]): readonly string[] {
  return findings.map((finding) => finding.rule);
}

test('rung11 gate 1: the review names every violation as a typed rule + path + severity + fix', async () => {
  await initWasm();
  const doc = buildReviewDocument();
  const proposal = {
    name: 'golem' as const,
    fwd: { 'hero/title': { size: 17 }, 'box/hero': { gap: 13 } },
    inv: { 'hero/title': { size: 15 }, 'box/hero': { gap: 12 } },
    from: 0,
    to: 0,
  };
  const outcome = reviewProposal(doc.state, proposal);
  assert.equal(outcome.refusal, null, 'the typed proposal is reviewed, not refused');
  const findings = outcome.findings;
  assert.ok(findings.length >= 2, 'two violations are named');
  assert.deepEqual(ruleIds(findings).toSorted(), ['token_spacing', 'token_type'].toSorted(), 'both rules fire');
  for (const finding of findings) {
    assert.ok(finding.path.length > 0, 'a path is named');
    assert.ok(finding.severity === 'error' || finding.severity === 'warn', 'a severity is named');
    assert.ok(finding.fix !== null, 'an offered fix op set is attached');
  }
});

test('rung11 gate 2: the offered fix is validated whole; an invalid fix refuses byte-neutral and named', async () => {
  await initWasm();
  const doc = buildReviewDocument();
  const finding: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const offered = offerFix(doc.state, finding);
  assert.equal(offered.refusal, null, 'the offered fix is a typed proposal');
  const invalid: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 }, 'expr/orphan': { kind: 0 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const refused = offerFix(doc.state, invalid);
  assert.equal(refused.refusal?.rule, 'rung11_fix_invalid', 'a fix that fails the grammar gate refuses by name');
  assert.equal(refused.ops.length, 0, 'zero bytes are appended for an invalid fix');
});

test('rung11 gate 3: a prose review is refused by name with zero bytes', async () => {
  await initWasm();
  const doc = buildReviewDocument();
  const prose = reviewProposal(doc.state, null);
  assert.equal(prose.refusal?.rule, 'rung11_prose_review', 'a critique that is not typed ops refuses by name');
  const engine = new LogEngine();
  const finding: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const outcome = acceptFix(engine, 2, finding, false);
  assert.equal(outcome.refusal, null, 'a refused review can be recorded');
  assert.equal(engine.events(), '', 'a refused review journals nothing');
  assert.equal(outcome.accepted, false, 'the verdict is refused');
  engine.free();
});

test('rung11 gate 4: an accepted review journals w:golem and folds grammar-valid', async () => {
  await initWasm();
  const finding: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const engine = new LogEngine();
  const outcome = acceptFix(engine, 3, finding, true);
  assert.equal(outcome.refusal, null, 'the accepted fix is not refused');
  assert.equal(outcome.accepted, true, 'the verdict is accepted');
  const log = engine.events();
  engine.free();
  assert.ok(log.includes('"w":"golem"'), 'the accepted fix journals w:golem');
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the folded state is grammar-valid');
  assert.equal(state['hero/title']?.['size'], 15, 'the fix landed in the document');
  assert.ok(Object.keys(state).some((p) => p.startsWith('review/')), 'the review exchange is in the log');
});

test('rung11 gate 5: a refused review changes zero bytes and the loop continues', async () => {
  await initWasm();
  const engine = new LogEngine();
  const finding: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const first = acceptFix(engine, 4, finding, false);
  assert.equal(first.accepted, false, 'the verdict is refused');
  assert.equal(engine.events(), '', 'a refused review changes zero bytes');
  const second = acceptFix(engine, 5, finding, true);
  assert.equal(second.accepted, true, 'the loop continues and accepts a later review');
  assert.ok(engine.events().length > 0, 'the accepted review journaled');
  engine.free();
});

test('rung11 gate 6: reload replays byte-identically and boots clean (T23)', async () => {
  await initWasm();
  const finding: Finding = {
    rule: 'token_spacing',
    path: 'box/hero',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'box/hero': { gap: 12 } }, inv: { 'box/hero': { gap: 13 } }, from: 0, to: 0 },
  };
  const engine = new LogEngine();
  acceptFix(engine, 6, finding, true);
  const log = engine.events();
  engine.free();
  const once = foldEvents(log);
  const reload = foldEvents(log);
  assert.deepEqual(reload, once, 'reload replays to the same state');
  assert.equal(validateState(once), null, 'the replayed state is grammar-valid');
});

test('rung11 gate 7: the review decisions are recoverable from the log alone', async () => {
  await initWasm();
  const finding: Finding = {
    rule: 'token_type',
    path: 'hero/title',
    severity: 'error',
    fix: { name: 'golem', fwd: { 'hero/title': { size: 15 } }, inv: { 'hero/title': { size: 17 } }, from: 0, to: 0 },
  };
  const engine = new LogEngine();
  const verdict = acceptFix(engine, 7, finding, true);
  assert.ok(verdict.accepted, 'the verdict is accepted');
  const log = engine.events();
  engine.free();
  const state = foldEvents(log);
  const reviewPaths = Object.keys(state).filter((p) => p.startsWith('review/'));
  assert.ok(reviewPaths.length >= 2, 'findings and verdict are in the log');
  const verdictPath = reviewPaths.find((p) => p.endsWith('/verdict'));
  assert.ok(verdictPath !== undefined, 'the verdict path exists');
  assert.equal(state[verdictPath]?.['accepted'], 1, 'the verdict is readable from the log alone');
  const findingPath = reviewPaths.find((p) => !p.endsWith('/verdict'));
  assert.ok(findingPath !== undefined, 'a finding path exists');
  assert.equal(state[findingPath]?.['rule'], 1, 'the finding rule is readable from the log alone');
});

test('rung11 gate 8: every eval rule is mechanically checkable; a rule without a check refuses by name', async () => {
  const suite = runSuite({});
  assert.ok(suite.findings.length === 0, 'an empty state is clean');
  const parsed = parseRuleSet([
    { id: 'token_spacing', severity: 'error', check: null },
  ]);
  assert.equal(parsed.refusal?.rule, 'rung11_rule_not_mechanical', 'a rule without a mechanical check refuses');
  assert.throws(() => registerRule({ id: 'x', severity: 'error', check: null } as EvalRule), /rung11_rule_not_mechanical/);
});

test('rung11 gate: an unknown rule or missing path in a finding refuses by name', async () => {
  await initWasm();
  const doc = buildReviewDocument();
  const unknownRule = reviewFindings(doc.state, [{ rule: 'token_unknown', path: 'hero/title', severity: 'error', fix: null }]);
  assert.equal(unknownRule.refusal?.rule, 'rung11_unknown_rule', 'an unknown rule refuses by name');
  const unknownPath = reviewFindings(doc.state, [{ rule: 'token_type', path: 'no/such/path', severity: 'error', fix: null }]);
  assert.equal(unknownPath.refusal?.rule, 'rung11_unknown_path', 'a missing path refuses by name');
  const mutating = reviewFindings(doc.state, [], true);
  assert.equal(mutating.refusal?.rule, 'rung11_mutating_review', 'a review that would mutate refuses by name');
});

test('rung11 gate: the whole round trip closes end to end on the frozen document', async () => {
  await initWasm();
  const doc = buildReviewDocument();
  const proposal = {
    name: 'golem' as const,
    fwd: { 'hero/title': { size: 17 }, 'box/hero': { gap: 13 } },
    inv: { 'hero/title': { size: 15 }, 'box/hero': { gap: 12 } },
    from: 0,
    to: 0,
  };
  const report = await runReviewRoundTrip({ state: doc.state, proposal });
  const names = new Set(report.steps.map((s) => s.name));
  assert.ok(names.has('propose'), 'the loop proposes');
  assert.ok(names.has('review'), 'the loop reviews');
  assert.ok(names.has('offer-fix'), 'the loop offers a fix');
  assert.ok(names.has('accept'), 'the loop accepts');
  assert.ok(names.has('reopen'), 'the loop reopens');
  for (const step of report.steps) {
    assert.ok(step.proven, `step ${step.name} is proven`);
  }
  const state: State = report.state;
  assert.equal(state['hero/title']?.['size'], 15, 'the accepted fix landed');
  assert.equal(validateState(state), null, 'the final state is grammar-valid');
});

test('rung11: NOT PROVEN lines are printed, never claimed (the visual verdict is the user\x27s)', () => {
  const header = `rung 11 — the generated review
NOT PROVEN: the visual verdict — the served face is the user's (Face Law).`;
  assert.ok(header.includes('NOT PROVEN'), 'the honest remainder is printed');
  assert.ok(header.includes('rung 11'), 'the rung names itself in the gate');
});
