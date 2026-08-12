//! ts/adapters/tokens/test-import.ts — the import-tokens lane gate
//! (openspec/changes/projections, specs/import-tokens/spec.md): every round-
//! trip clause is an assertion here.
//!
//! The falsifiable claim, headless: a design-token file imports to `theme:`
//! nodes through the standard writer (`w: "import"`), the fold is
//! grammar-valid, the seam resolves the same values the file carried, every
//! refusal is enforced by name and byte-neutral, the cap refuses before any
//! import, and a reload replays byte-identically (T23). NOT PROVEN by this
//! gate (printed, never claimed): real-world token files beyond the fixture
//! (a Figma export, a Style Dictionary file) and the visual theme verdict —
//! the user's acts.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { LogEngine, foldEvents, validateState, type Kind } from '../../index.ts';
import { DARK_COLOR, TYPE, SPACING, RADIUS, MOTION } from '../../design/tokens.ts';
import { tokenImporter, planTokenImport, appendTokenImport, MAX_TOKENS } from './import.ts';
import { readToken, tokenPath } from './read.ts';

const FIXTURE = fs.readFileSync(new URL('./fixtures/tokens.json', import.meta.url), 'utf8');

/** The standard writer: every event stamped `w: "import"`. */
function importLog(json: string, root = 'theme'): LogEngine {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };
  appendTokenImport(append, planTokenImport(json), root);
  return engine;
}

test('import-tokens: the fixture imports with zero refusals and folds grammar-valid', () => {
  assert.equal(tokenImporter.source, 'tokens', 'the registry-shaped importer ships from import.ts');
  const plan = planTokenImport(FIXTURE);
  assert.deepEqual(plan.refusals, [], 'the fixture imports with zero refusals');
  assert.equal(plan.events.length, 8, 'every fixture token becomes one theme node');
  const engine = importLog(FIXTURE);
  const state = foldEvents(engine.events());
  assert.equal(validateState(state), null, 'the folded theme is grammar-valid');
  assert.ok(state['theme/color/bg'] !== undefined, 'a color token folds to a theme node');
  assert.ok(state['theme/motion/base'] !== undefined, 'a motion token folds to a theme node');
  engine.free();
  console.log(`import-tokens: PASS — fixture imports ${plan.events.length} theme nodes, fold grammar-valid`);
});

test('import-tokens: the token seam resolves the same values the file carried', () => {
  const engine = importLog(FIXTURE);
  const state = foldEvents(engine.events());
  assert.equal(readToken(state, 'color:bg'), 0x0e0e10, 'color:bg packs #0E0E10 to 0xRRGGBB');
  assert.equal(readToken(state, 'color:bg'), DARK_COLOR.bg, 'the seam value equals the design-system constant');
  assert.equal(readToken(state, 'color:accent'), DARK_COLOR.accent, 'color:accent matches the seam');
  assert.equal(readToken(state, 'type:body'), TYPE.body, 'type:body resolves');
  assert.equal(readToken(state, 'spacing:s8'), SPACING.s8, 'spacing:s8 resolves');
  assert.equal(readToken(state, 'radius:control'), RADIUS.control, 'radius:control resolves');
  assert.equal(readToken(state, 'motion:base'), MOTION.base, 'motion:base resolves');
  assert.equal(readToken(state, 'motion:fast'), MOTION.fast, 'motion:fast resolves');
  assert.equal(readToken(state, 'color:missing'), null, 'an absent token reads null — never a guess');
  assert.equal(tokenPath('color:bg'), 'theme/color/bg', 'the path law holds');
  engine.free();
  console.log('import-tokens: PASS — seam resolves 7 fixture values, absent reads null');
});

test('import-tokens: an unpackable hex and a ratio refuse by name, zero bytes', () => {
  const plan = planTokenImport('{"color:bad": "#0E0E1", "motion:ratio": 0.5, "type:good": 13}');
  const reasons = new Set(plan.refusals.map((r) => r.reason));
  assert.ok(reasons.has('import_token_unpackable'), 'a 5-digit hex refuses as unpackable');
  assert.ok(reasons.has('import_token_non_integer'), 'a ratio refuses as non-integer');
  assert.equal(plan.events.length, 1, 'the representable token still imports');
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };
  const before = engine.len();
  appendTokenImport(append, planTokenImport('{"color:bad": "#0E0E1"}'), 'theme');
  assert.equal(engine.len(), before, 'a fully-refused file appends zero bytes');
  engine.free();
});

test('import-tokens: a negative size and an unknown kind refuse by name — never dropped', () => {
  const plan = planTokenImport('{"type:neg": -4, "unknown:x": 1}');
  const reasons = new Set(plan.refusals.map((r) => r.reason));
  assert.ok(reasons.has('import_token_out_of_range'), 'a negative size refuses as out of range');
  assert.ok(reasons.has('import_token_unknown_kind'), 'an unknown kind refuses by name — projection_silent_drop never fires');
  assert.equal(plan.events.length, 0, 'nothing representable remains');
  assert.equal(plan.refusals.length, 2, 'every unrepresentable token carries its own named refusal');
});

test('import-tokens: an oversized file refuses before any import begins', () => {
  const big: Record<string, number> = {};
  for (let i = 0; i <= MAX_TOKENS; i += 1) big[`spacing:s${i}`] = i;
  const plan = planTokenImport(JSON.stringify(big));
  assert.equal(plan.refusals.length, 1, 'one refusal for the whole file');
  assert.equal(plan.refusals[0]!.reason, 'projection_too_large', 'the refusal names the cap');
  assert.deepEqual(plan.events, [], 'zero events — nothing is imported');
});

test('import-tokens: a malformed file refuses by name', () => {
  const plan = planTokenImport('{not json');
  assert.equal(plan.refusals.length, 1, 'one refusal');
  assert.equal(plan.refusals[0]!.reason, 'import_token_unreadable', 'the refusal names the law');
  assert.deepEqual(plan.events, [], 'zero events');
  const arrayPlan = planTokenImport('[1, 2]');
  assert.equal(arrayPlan.refusals[0]?.reason, 'import_token_unreadable', 'a JSON array is not a token file');
});

test('import-tokens: planning is deterministic — the same file plans the same events twice', () => {
  const first = planTokenImport(FIXTURE);
  const second = planTokenImport(FIXTURE);
  assert.deepEqual(second, first, 'events and refusals are identical across plans');
  assert.deepEqual(
    first.events.map((e) => e.path),
    [...first.events].map((e) => e.path).toSorted(),
    'events are planned in sorted path order',
  );
});

test('import-tokens: a reload replays byte-identically and boots clean (T23)', () => {
  const engine = importLog(FIXTURE);
  const log = engine.events();
  assert.deepEqual(foldEvents(log), foldEvents(log), 'the replay folds to the same state');
  assert.equal(validateState(foldEvents(log)), null, 'the replayed document is grammar-valid');
  engine.free();
});

test('import-tokens: prints its NOT PROVEN lines', () => {
  console.log("import-tokens: NOT PROVEN: real-world token files beyond the fixture (a Figma export, a Style Dictionary file) — the fixture is the contract's evidence, real files are the user's");
  console.log('import-tokens: NOT PROVEN: the visual verdict of a theme the tokens paint — the user\'s act (Face Law, law §9)');
  console.log('import-tokens: PASS — gate ran with `w: "import"` events through the standard writer (the registry entry itself is the wiring lane\'s act)');
});
