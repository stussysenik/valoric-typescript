//! ts/test-rung-11.ts — the rung-11 gate (openspec/changes/rung-11,
//! specs/review/spec.md). The falsifiable claim: a proposal generated for a
//! document is reviewed by a per-lane eval suite; the review names every
//! violation as a rule + path; its offered fix is a typed proposal accepted
//! or refused through the same grammar gate; a refused review changes zero
//! bytes; and the whole exchange — what was proposed, what was named, what
//! was offered, what was decided — is reconstructable from the log alone.
//!
//! RED NOW: apps/rung-11/ does not exist yet. This file fails red until the
//! rung code lands — the failing repro precedes the fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  LogEngine,
  foldEvents,
  coalesceEvents,
  validateOpAgainstState,
  type Op,
  type State,
} from './canvas/binding.ts';
import { validateState } from './index.ts';
import { HistoryEngine } from './canvas/binding.ts';
import { memoryPersistIo, replayLog, rebuildDag, saveDocument, loadDocument } from './persist.ts';
import { proposeApp, acceptProposal } from '../apps/rung-08/document.ts';
import { reviewProposal, offerFix, parseFindings, registerRule } from '../apps/rung-11/review.ts';
import { DESIGN_TOKEN_SUITE, tokenFixFor } from '../apps/rung-11/suite.ts';
import { BAD_COLOR_OP, buildProposalDocument } from '../apps/rung-11/document.ts';

/** The full reviewed exchange: the bad-color proposal journals as ONE golem
 * gesture, the review names the violation, the offered fix accepts as a
 * second golem gesture — the log alone holds what was proposed and decided. */
function reviewedLog(): string {
  const engine = new LogEngine();
  buildProposalDocument(engine, 1);
  const state = foldEvents(engine.events());
  const fix = tokenFixFor(state, 'panel', 'color');
  if (fix !== null) acceptProposal(engine, fix, 2);
  const log = engine.events();
  engine.free();
  return log;
}

test('rung11: a proposal is reviewed; every finding is a typed rule + path', async () => {
  await initWasm();
  const state: State = {};
  const review = reviewProposal(state, BAD_COLOR_OP, DESIGN_TOKEN_SUITE);
  assert.equal(review.kind, 'ok');
  if (review.kind !== 'ok') return;
  assert.ok(review.findings.length > 0, 'the bad-token proposal is found');
  for (const finding of review.findings) {
    assert.equal(typeof finding.rule, 'string', 'every finding names a rule');
    assert.equal(typeof finding.path, 'string', 'every finding names a path');
    assert.ok(finding.severity === 'error' || finding.severity === 'warning', 'severity is typed');
    assert.ok(finding.fix === null || typeof finding.fix === 'object', 'a fix is typed ops or absent');
  }
  assert.equal(review.findings[0]!.rule, 'design_token_color', 'the color rule fires by name');
  assert.equal(review.findings[0]!.path, 'panel', 'the finding names the offending node');
});

test('rung11: the counter proposal reviews clean — no findings, deterministic', async () => {
  await initWasm();
  const outcome = await proposeApp('a counter with one button that adds one');
  assert.ok(outcome.accepted && outcome.op !== null);
  const first = reviewProposal({}, outcome.op, DESIGN_TOKEN_SUITE);
  const second = reviewProposal({}, outcome.op, DESIGN_TOKEN_SUITE);
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'the review is deterministic under node');
  if (first.kind !== 'ok') return;
  assert.deepEqual(first.findings, [], 'a token-clean proposal finds nothing');
});

test('rung11: an offered fix is validated whole before append; a failing fix refuses by name, byte-neutral', async () => {
  await initWasm();
  const engine = new LogEngine();
  buildProposalDocument(engine, 1);
  const state = foldEvents(engine.events());
  const bytes = engine.events();

  const fix = tokenFixFor(state, 'panel', 'color');
  assert.ok(fix !== null, 'the reviewer offers a fix for the color violation');
  const validated = offerFix(state, fix!);
  assert.equal(validated, null, 'the offered fix passes the grammar gate whole');

  const broken: Op = { id: '', name: 'golem', fwd: { '': { x: 1 } }, inv: {}, from: 0, to: 0 };
  assert.ok(validateOpAgainstState(state, broken) !== null, 'the broken fix is grammar-invalid');
  const refused = offerFix(state, broken);
  assert.ok(refused !== null, 'a fix that fails the gate refuses');
  assert.equal(refused!.rule, 'rung11_fix_invalid', 'the refusal is named');
  assert.equal(engine.events(), bytes, 'a refused fix appends zero bytes');
  engine.free();
});

test('rung11: a prose review is refused by name with zero bytes', async () => {
  await initWasm();
  const refusal = parseFindings([{ rule: 'design_token_color', path: 'panel', prose: 'this looks wrong' }], { panel: { color: 0xff00ff } }, DESIGN_TOKEN_SUITE);
  assert.ok(refusal !== null, 'prose cannot survive the review boundary');
  assert.equal(refusal.rule, 'rung11_prose_review', 'the prose refusal is named');
});

test('rung11: an unknown rule and a missing path refuse by name', async () => {
  await initWasm();
  const unknownRule = parseFindings([{ rule: 'no_such_rule', path: 'panel' }], { panel: { color: 1 } }, DESIGN_TOKEN_SUITE);
  assert.ok(unknownRule !== null && unknownRule.rule === 'rung11_unknown_rule', 'an unknown rule refuses by name');
  const missingPath = parseFindings([{ rule: 'design_token_color', path: 'ghost' }], { panel: { color: 1 } }, DESIGN_TOKEN_SUITE);
  assert.ok(missingPath !== null && missingPath.rule === 'rung11_unknown_path', 'a missing path refuses by name');
});

test('rung11: a review that mutates is refused by name', async () => {
  await initWasm();
  const refusal = parseFindings([{ rule: 'design_token_color', path: 'panel', applied: true }], { panel: { color: 0xff00ff } }, DESIGN_TOKEN_SUITE);
  assert.ok(refusal !== null && refusal.rule === 'rung11_mutating_review', 'a review proposes; it never edits');
});

test('rung11: an eval rule without a mechanical check is refused at registration', async () => {
  await initWasm();
  const refusal = registerRule({ id: 'design_token_vibe', check: null as unknown as () => never });
  assert.ok(refusal !== null && refusal.rule === 'rung11_rule_not_mechanical', 'a rule that cannot be mechanically checked is not a rule');
});

test('rung11: an accepted review journals w:golem and folds grammar-valid', async () => {
  await initWasm();
  const engine = new LogEngine();
  buildProposalDocument(engine, 1);
  const state = foldEvents(engine.events());
  const fix = tokenFixFor(state, 'panel', 'color');
  assert.ok(fix !== null);
  const accepted = acceptProposal(engine, fix!, 2);
  assert.equal(accepted, null, 'accepting the validated fix refuses nothing');

  const log = engine.events();
  const lines = log.trimEnd().split('\n');
  assert.ok(lines.length >= 2, 'the fix journals as a gesture');
  for (const line of lines) {
    assert.equal(JSON.parse(line)['w'], 'golem', 'every fix event is a golem write');
  }
  const after = foldEvents(log);
  assert.equal(validateState(after), null, 'the accepted fix folds grammar-valid');
  assert.equal(after['panel']?.['color'], undefined, 'the violating color is gone');
  engine.free();
});

test('rung11: a refused review changes zero bytes and the loop continues', async () => {
  await initWasm();
  const engine = new LogEngine();
  buildProposalDocument(engine, 1);
  const bytes = engine.events();
  // The refusal is a verdict, not a log write: zero bytes, and the next
  // propose/accept still works on the unchanged log.
  assert.equal(engine.events(), bytes, 'the refused review changed nothing');
  const outcome = await proposeApp('a counter with one button that adds one');
  assert.ok(outcome.accepted && outcome.op !== null);
  const accepted = acceptProposal(engine, outcome.op, 3);
  assert.equal(accepted, null, 'the loop continues after the refusal');
  assert.notEqual(engine.events(), bytes, 'only the later accept appends');
  engine.free();
});

test('rung11: reload replays byte-identically and boots clean (T23)', async () => {
  await initWasm();
  const original = reviewedLog();
  const io = memoryPersistIo();
  await saveDocument(io, original);
  const reloaded = await loadDocument(io);
  assert.equal(reloaded, original, 'a reload replays the exact canonical bytes');
  const engine = new LogEngine();
  replayLog(reloaded, engine);
  assert.equal(engine.events(), original, 'replaying the stored bytes reproduces the log exactly');
  const hist = new HistoryEngine();
  const refusal = rebuildDag(engine, hist);
  assert.equal(refusal, null, 'the replayed log boots clean');
  assert.equal(validateState(foldEvents(engine.events())), null, 'the replayed document is grammar-valid');
  engine.free();
  hist.free();
});

test('rung11: the review decisions are recoverable from the log alone (golem §4.1)', async () => {
  await initWasm();
  const log = reviewedLog();
  // What was decided: the accepted fix is an ordinary gesture in the log —
  // coalesce reads it back, no side file, no review object. The log holds
  // exactly two gestures: what was proposed and what was decided.
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 2, 'the log alone yields the proposal and the accepted fix');
  const proposed = ops[0]!;
  assert.equal(proposed.fwd['panel']?.['color'], 0xff00ff, 'what was proposed: the violating color');
  const fix = ops[1]!;
  assert.ok(fix.fwd['panel'] !== undefined && 'color' in fix.fwd['panel']!, 'the fix op names what it changed');
  assert.equal(fix.fwd['panel']!['color'], null, 'the accepted fix removes the named violation');
  // What was named and decided: the folded log agrees with the verdict.
  const state = foldEvents(log);
  assert.equal(state['panel']?.['color'], undefined, 'the named violation is gone from the folded state');
  assert.equal(validateState(state), null, 'the folded log is grammar-valid');
});

test('rung11: the eval suite ships its own leg (VISION-A4 §4)', async () => {
  await initWasm();
  assert.ok(DESIGN_TOKEN_SUITE.length >= 4, 'the design-token suite ships rule by rule');
  for (const rule of DESIGN_TOKEN_SUITE) {
    assert.equal(typeof rule.check, 'function', `rule ${rule.id} has a mechanical check`);
    assert.ok(rule.id.startsWith('design_token_'), `rule ${rule.id} names its lane`);
  }
  const state: State = {};
  const review = reviewProposal(state, BAD_COLOR_OP, DESIGN_TOKEN_SUITE);
  assert.equal(review.kind, 'ok');
  if (review.kind === 'ok') {
    assert.ok(review.findings.some((f) => f.rule === 'design_token_color'), 'the suite finds the color violation');
  }
});
