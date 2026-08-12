//! apps/model-contract/test-boundary.ts — the boundary gate (model-contract
//! task 2.1). The falsifiable claim: a provider's typed packet parses into the
//! typed proposal packet; prose, untyped code, and unknown fields refuse
//! `model_untyped_output` with zero bytes; a non-integer field refuses; a
//! grammar-invalid op does NOT throw — it stays in the packet, typed and
//! visible, with its validation refusal derived against the source state; and
//! no path from the parser ever executes or journals raw output.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { RefusalError, hashOp, initWasm } from '../../ts/canvas/binding.ts';
import { parseProviderOutput } from './boundary.ts';
import { PROPOSAL_STAGES } from './packet.ts';
import { MODEL_UNTYPED_OUTPUT } from './refusals.ts';
import { LANDING_PLAN } from './tape.ts';

// The packets hash their ops through the core; the wasm leg must be live
// before the fixture builds.
await initWasm();

const EMPTY: Record<string, Record<string, number>> = {};

const GOOD_OP = hashOp({
  name: 'structure',
  fwd: { shop: { tag: 0 }, 'dish/1': { tag: 1 } },
  inv: { shop: { tag: null }, 'dish/1': { tag: null } },
  from: 0,
  to: 0,
});

const GOOD_PACKET = {
  id: 'p1',
  stage: 'structure',
  sourceHead: 'genesis',
  operations: [GOOD_OP],
  touchedPaths: ['shop', 'dish/1'],
  assumptions: ['three dishes at most in v0.1.0'],
  estimatedCost: { inputTokens: 120, outputTokens: 40, costUsd: 0.0004 },
  summary: 'the structure stage creates the shop node and one dish node',
};

test('boundary: a typed packet parses into the typed packet with derived validation', () => {
  const packet = parseProviderOutput(JSON.stringify(GOOD_PACKET), EMPTY);
  assert.equal(packet.id, 'p1', 'the id crosses');
  assert.equal(packet.stage, 'structure', 'the stage crosses');
  assert.equal(packet.operations.length, 1, 'the operations cross');
  assert.equal(packet.validation.valid, true, 'the derived validation passes');
  assert.deepEqual(packet.assumptions, GOOD_PACKET.assumptions, 'the assumptions cross');
});

test('boundary: a typed application plan parses into the packet typed and closed', () => {
  const packet = parseProviderOutput(JSON.stringify({ ...GOOD_PACKET, plan: LANDING_PLAN }), EMPTY);
  assert.ok(packet.plan !== null, 'the plan crosses');
  assert.equal(packet.plan!.regions.length, 3, 'the regions cross');
  assert.equal(packet.plan!.actions.length, 1, 'the actions cross');
  assert.equal(packet.plan!.states.length, 2, 'the states cross');
  assert.deepEqual(packet.plan!.responsive, [320, 768, 1440], 'the responsive widths cross');
  assert.equal(packet.plan!.actions[0]!.name, 'place-order', 'the core interaction crosses');
});

test('boundary: a malformed plan refuses by name at the plan path', () => {
  assert.throws(
    () => parseProviderOutput(JSON.stringify({ ...GOOD_PACKET, plan: { regions: 'not-an-array' } }), EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === MODEL_UNTYPED_OUTPUT && err.refusal.path === 'plan',
    'a malformed plan names its own path',
  );
  assert.throws(
    () => parseProviderOutput(JSON.stringify({ ...GOOD_PACKET, plan: { regions: [{ name: 'hero' }], actions: [], states: [], responsive: [], coreInteraction: { kind: 'switch', button: 'btn/order', sourceField: 'pressed', target: 'shop.ordered' }, brief: 'x', ownership: 'model' } }), EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.path === 'plan',
    'a plan missing a required region shape refuses',
  );
});

test('boundary: a code-fenced typed packet still parses', () => {
  const packet = parseProviderOutput(`\`\`\`json\n${JSON.stringify(GOOD_PACKET)}\n\`\`\``, EMPTY);
  assert.equal(packet.id, 'p1', 'a fence around valid JSON is a courtesy, not a refusal');
});

test('boundary: prose output refuses model_untyped_output, zero bytes, never executed', () => {
  assert.throws(
    () => parseProviderOutput('sure! here is a landing page. it has a header and a menu.', EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === MODEL_UNTYPED_OUTPUT && err.refusal.path === '',
    'prose refuses by name',
  );
  assert.throws(
    () => parseProviderOutput('const el = document.createElement("div"); process.exit(1);', EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === MODEL_UNTYPED_OUTPUT,
    'raw code refuses by name',
  );
  assert.equal(process.exitCode, undefined, 'the raw output was never executed');
});

test('boundary: an unknown key and a non-integer field refuse by name with the offending path', () => {
  assert.throws(
    () => parseProviderOutput(JSON.stringify({ ...GOOD_PACKET, malicious: 'x' }), EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === MODEL_UNTYPED_OUTPUT && err.refusal.path === 'malicious',
    'the unknown key names itself',
  );
  assert.throws(
    () => parseProviderOutput(JSON.stringify({ ...GOOD_PACKET, operations: [{ ...GOOD_OP, fwd: { shop: { tag: 'one' } } }] }), EMPTY),
    (err: unknown) => err instanceof RefusalError && err.refusal.path === 'operations',
    'a non-integer field refuses',
  );
});

test('boundary: a grammar-invalid op stays in the packet with its derived refusal', () => {
  const orphan = hashOp({
    name: 'behavior',
    fwd: { 'wire:btn/order.pressed->missing.x': { active: 1 } },
    inv: { 'wire:btn/order.pressed->missing.x': { active: null } },
    from: 0,
    to: 0,
  });
  const packet = parseProviderOutput(
    JSON.stringify({ ...GOOD_PACKET, id: 'p2', stage: 'behavior', operations: [orphan] }),
    { 'btn/order': { pressed: 0 } },
  );
  assert.equal(packet.validation.valid, false, 'the derived validation fails');
  assert.ok(packet.validation.refusals.some((r) => r.rule === 'orphan_wire'), 'the refusal names the rule');
  assert.equal(packet.operations.length, 1, 'the invalid op stays typed and visible');
});

test('boundary: the closed stage set is the spec list and the refusal name is shared', () => {
  assert.deepEqual(PROPOSAL_STAGES, ['structure', 'content', 'design', 'behavior', 'repair', 'publish-preflight']);
});
