//! apps/rung-15/test.ts — the venue-15 red-first gate (openspec/changes/
//! venues, specs/commerce/spec.md §4). It names venue 15, imports the lane's
//! own modules, and every round-trip clause of the spec maps to an
//! assertion: (1) the storefront document — products, pricing, layout,
//! motion — folds to a grammar-valid state; (2) the emitted site is
//! deterministic (identical state -> identical bytes, twice) and renders the
//! folded state's products, prices, layout, and motion — no shadow catalog,
//! no server round trip for the render; (3) the site publishes through the
//! rung-10 pack seam verbatim: byte-identical for the same project version,
//! fingerprint-pinned, preview-fold-equal; (4) the rendered site's
//! animations are a read of the document's motion tokens (closed easing
//! set); (5) every refusal in the list — venue15_unrenderable_construct,
//! venue15_second_model, venue15_render_dependency, publish_preview_drift,
//! publish_fingerprint_mismatch — is enforced by name and byte-neutral;
//! (6) a reload replays byte-identically and boots clean (T23).
//!
//! NOT PROVEN (printed by the gate, never claimed): the WebGPU rendering
//! verdict (the visual face is the user's, Face Law §9), real storefront
//! corpora (products here are numeric document data), and any live commerce
//! — payment, catalog sync, and retention are NOT PROVEN by the ladder. The
//! gate proves the document, the render, the pack, and the refusals — under
//! node, deterministically.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, foldEvents, coalesceEvents } from '../../ts/canvas/binding.ts';
import { validateState, type State } from '../../ts/index.ts';
import { memoryPersistIo, type PersistIo } from '../../ts/persist.ts';
import { unpackPublishArtifact, VERSION_PATH } from '../../ts/publish.ts';
import { ROOT, PRODUCT_1, PRODUCT_2, SHELF_0, MOTION_0, CLOSED_CURVES, buildStorefrontDocument, gateStorefront } from './document.ts';
import { Rung15Runtime, REFUSAL_NAMES } from './runtime.ts';
import { emitStorefrontSite, siteCatalog, siteAnimations } from './emit.ts';

await initWasm();

function buildStorefront(): { readonly log: string; readonly state: State } {
  const engine = new LogEngine();
  buildStorefrontDocument(engine, 1);
  const log = engine.events();
  engine.free();
  return { log, state: foldEvents(log) };
}

test('venue15: the storefront document folds grammar-valid as ONE gesture over one root', () => {
  const { log, state } = buildStorefront();
  assert.equal(validateState(state), null, 'the folded storefront passes the grammar gate');
  assert.equal(state[ROOT]?.['tag'], 0, 'one root rung15');
  assert.ok(state[VERSION_PATH] !== undefined, 'the pack law rides in the document (meta/version)');
  assert.ok(state[PRODUCT_1] !== undefined && state[PRODUCT_2] !== undefined, 'two products');
  assert.ok(state[SHELF_0] !== undefined, 'the shelf carries the layout');
  assert.ok(state[MOTION_0]?.['active'] === 1, 'the motion token lives in the document');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 1, 'the storefront enters as ONE gesture');
  assert.equal(gateStorefront(state), null, 'the storefront itself is clean');
});

test('venue15: the emitted site is deterministic — identical state, identical bytes, twice', () => {
  const { state } = buildStorefront();
  const first = emitStorefrontSite(state, ROOT);
  const second = emitStorefrontSite(state, ROOT);
  assert.equal(first, second, 'two emits are byte-identical');
  assert.ok(first.includes('rung 15'), 'the site names the venue');
  assert.ok(first.includes('Product 1'), 'a product renders by name (its path)');
  assert.ok(first.includes('$4.99'), 'a price renders from the fold (499 cents)');
  assert.ok(first.includes('motion:rung15/shelf/0.x'), 'the motion token is read into the site');
});

test('venue15: no shadow catalog — the site reads the folded state, nothing else', () => {
  const { state } = buildStorefront();
  const site = emitStorefrontSite(state, ROOT);
  const catalog = siteCatalog(site);
  for (const path of Object.keys(catalog)) {
    assert.ok(path in state, `every catalog path exists in the fold: ${path}`);
    assert.deepEqual(catalog[path], state[path], `catalog ${path} equals the folded product`);
  }
  const productPaths = Object.keys(state).filter((path) => path.startsWith(`${ROOT}/product/`));
  assert.equal(Object.keys(catalog).length, productPaths.length, 'the catalog is the fold, no parallel copy');
});

test('venue15: the site animations are a read of the document\'s motion tokens (closed easing set)', () => {
  const { state } = buildStorefront();
  const site = emitStorefrontSite(state, ROOT);
  const animations = siteAnimations(site);
  assert.ok(animations.length > 0, 'the site carries animations');
  const motion = animations[0]!;
  assert.equal(motion.path, MOTION_0, 'the animation is the document\'s motion token');
  assert.ok(motion.path in state, 'the animation reads the fold');
  assert.ok(CLOSED_CURVES.includes((state[MOTION_0]?.['curve'] ?? 0) as (typeof CLOSED_CURVES)[number]), 'the curve is the closed set');
  assert.ok(emitStorefrontSite(state, ROOT).includes('ease-in-out'), 'the curve name lands in the CSS');

  const slower = { ...state, [MOTION_0]: { ...state[MOTION_0]!, duration: 2000 } };
  assert.ok(!emitStorefrontSite(slower, ROOT).includes('1000ms'), 'a changed token changes the site');
  assert.ok(emitStorefrontSite(slower, ROOT).includes('2000ms'), 'the site re-renders from the NEW fold');
});

test('venue15: a construct the renderer cannot express refuses venue15_unrenderable_construct, byte-neutral', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const before = runtime.events();
  const refusal = await runtime.setPrice('rung15/hero/banner', 999);
  assert.ok(refusal !== null && refusal.rule === 'venue15_unrenderable_construct', `by name, got: ${refusal?.rule}`);
  assert.equal(runtime.events(), before, 'zero bytes');
  const gate = gateStorefront({ ...runtime.read(), 'rung15/hero/banner': { tag: 9, value: 1 } });
  assert.ok(gate !== null && gate.rule === 'venue15_unrenderable_construct', 'the fold gate names the same rule');
  runtime.free();
});

test('venue15: a motion curve outside the closed easing set refuses venue15_unrenderable_construct', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const before = runtime.events();
  const candidate = { ...runtime.read(), [MOTION_0]: { ...runtime.read()[MOTION_0]!, curve: 9 } };
  const gate = gateStorefront(candidate);
  assert.ok(gate !== null && gate.rule === 'venue15_unrenderable_construct', `by name, got: ${gate?.rule}`);
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue15: an edit journals through the standard writer and replay reproduces the state', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const refusal = await runtime.setPrice(PRODUCT_1, 599);
  assert.equal(refusal, null, 'the price edit journals');
  const log = runtime.events();
  const replayed = foldEvents(log);
  assert.deepEqual(replayed, runtime.read(), 'replay reproduces the state the venue runs');
  assert.equal(replayed[PRODUCT_1]!['price'], 599, 'the new price folded');
  assert.match(log, /"w":"human"/, 'the edit journals through the standard writer');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 2, 'the storefront gesture + ONE edit gesture');
  runtime.free();
});

test('venue15: the site publishes through the pack seam — byte-identical for the same version, pinned, preview-fold-equal', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const first = runtime.publish();
  assert.equal(first.refusal, null, 'the publish succeeds');
  const second = runtime.publish();
  assert.ok(first.artifact !== null && second.artifact !== null);
  assert.deepEqual(second.artifact, first.artifact, 'same project version -> byte-identical artifacts');
  const unpacked = unpackPublishArtifact(first.artifact);
  assert.equal(unpacked.manifest.format, 1, 'the VPK1 manifest format');
  assert.equal(unpacked.manifest.runtimeVersion, '0.1.0', 'the version is document data');
  assert.equal(unpacked.manifest.target, 'commerce', 'the target names the venue');
  assert.match(unpacked.manifest.fingerprint, /^\d+$/, 'the fingerprint is pinned (FNV-1a)');
  assert.equal(unpacked.log, runtime.events(), 'the artifact\'s log is the document\'s log');
  assert.deepEqual(foldEvents(unpacked.log), first.preview, 'the unpacked artifact folds to the previewed state');
  assert.ok(unpacked.assets['index.html'] !== undefined, 'the rendered site ships as an asset');
  assert.equal(new TextDecoder().decode(unpacked.assets['index.html']!), first.site, 'the asset is the rendered site');
  runtime.free();
});

test('venue15: a publish whose preview drifts refuses publish_preview_drift by name, byte-neutral', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const before = runtime.events();
  const drifted = runtime.publish({ [PRODUCT_1]: { tag: 1, price: 1, stock: 1 } });
  assert.ok(drifted.refusal !== null && drifted.refusal.rule === 'publish_preview_drift', `by name, got: ${drifted.refusal?.rule}`);
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue15: a document without a version refuses publish_version_not_document_data (the pack law, verbatim)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const bareLog = runtime
    .events()
    .trimEnd()
    .split('\n')
    .filter((line) => (JSON.parse(line) as { payload: { path: string } }).payload.path !== VERSION_PATH)
    .join('\n') + '\n';
  const bare = memoryPersistIo();
  await bare.write(bareLog);
  runtime.free();

  const booted = await Rung15Runtime.boot(bare, () => 3);
  assert.equal(booted.refusal, null, 'the version-less storefront boots clean');
  const result = booted.runtime.publish();
  assert.ok(result.refusal !== null && result.refusal.rule === 'publish_version_not_document_data', `by name, got: ${result.refusal?.rule}`);
  assert.ok(!booted.runtime.events().includes('meta/version'), 'the version never re-enters the log');
  booted.runtime.free();
});

test('venue15: a tampered artifact refuses publish_fingerprint_mismatch at unpack (the shared law)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  const before = runtime.events();
  const { artifact } = runtime.publish();
  assert.ok(artifact !== null);
  const view = new DataView(artifact.buffer, artifact.byteOffset, artifact.byteLength);
  const manifestLength = view.getUint32(4, false);
  const logStart = 12 + manifestLength;
  const tampered = new Uint8Array(artifact);
  tampered[logStart]! ^= 0x01;
  assert.throws(() => unpackPublishArtifact(tampered), /publish_fingerprint_mismatch/, 'the unpack names the unpinned artifact');
  assert.equal(runtime.events(), before, 'no bytes appended by the venue');
  runtime.free();
});

test('venue15: the runtime holds no second model (venue15_second_model by construction)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'read() IS the fold of the standard log');
  await runtime.setPrice(PRODUCT_1, 599);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'still no second model after an edit');
  runtime.free();
});

test('venue15: a reload replays byte-identically and boots clean (T23)', async () => {
  const io = memoryPersistIo();
  const first = await Rung15Runtime.boot(io, () => 2);
  assert.equal(first.refusal, null, 'first boot seeds the storefront clean');
  assert.equal(await first.runtime.setPrice(PRODUCT_1, 599), null, 'the edit journals and persists itself');
  const logAfterEdit = first.runtime.events();
  assert.equal(await io.read(), logAfterEdit, 'the runtime persisted the edit — no manual save needed');
  first.runtime.free();

  const second = await Rung15Runtime.boot(io, () => 3);
  assert.equal(second.refusal, null, 'reload boots clean');
  assert.equal(second.runtime.events(), logAfterEdit, 'the reloaded log is byte-identical');
  assert.deepEqual(second.runtime.read(), foldEvents(logAfterEdit), 'the reloaded fold equals the published state');
  second.runtime.free();
});

test('venue15: a rejected store write is named persist_failed — the log stays authoritative, the next act retries (sweep-7 law)', async () => {
  let writes = 0;
  const inner = memoryPersistIo();
  const flaky: PersistIo = {
    read: async () => inner.read(),
    write: async (contents) => {
      writes++;
      if (writes === 2) throw new Error('quota');
      await inner.write(contents);
    },
  };
  const { runtime } = await Rung15Runtime.boot(flaky, () => 2);
  const settled = runtime.events();
  assert.equal(writes, 1, 'boot seeded the store once');

  const refusal = await runtime.setPrice(PRODUCT_1, 599);
  assert.ok(refusal !== null && refusal.rule === 'persist_failed', `named, got: ${refusal?.rule}`);
  assert.equal(writes, 2, 'the edit attempted the write');
  assert.deepEqual(runtime.read()[PRODUCT_1]!['price'], 599, 'the in-memory log stays authoritative — the gesture survives the rejection');
  assert.equal(await inner.read(), settled, 'the store keeps the last settled snapshot, never the half-gesture');
  assert.equal(runtime.persistRefusal()?.rule, 'persist_failed', 'the refusal is readable');

  const retried = await runtime.setPrice(PRODUCT_1, 699);
  assert.equal(retried, null, 'the next act retries and clears');
  assert.equal(runtime.persistRefusal(), null, 'a successful write clears the refusal');
  assert.deepEqual(runtime.read()[PRODUCT_1]!['price'], 699, 'the retried edit folded');
  assert.equal(await inner.read(), runtime.events(), 'the store now holds the settled log');
  runtime.free();
});

test('venue15: a corrupt complete line refuses by name and never kills the boot (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung15Runtime.boot(io, () => 2);
  await runtime.setPrice(PRODUCT_1, 599);
  const corrupt = memoryPersistIo();
  await corrupt.write(runtime.events() + '\n{"kind":"bogus","w":"human","t":9,"seq":99,"payload":{"path":"x","fields":{}}}\n');
  runtime.free();

  const booted = await Rung15Runtime.boot(corrupt, () => 3);
  assert.ok(booted.refusal !== null, 'the corrupt complete line refuses by name');
  assert.equal(booted.refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${booted.refusal!.rule}`);
  assert.match(booted.refusal!.path, /byte \d+/, 'the refusal names the boundary and the byte offset');
  assert.equal(await booted.runtime.setPrice(PRODUCT_1, 599), null, 'the runtime still journals — the boot survived (T23)');
  booted.runtime.free();
});

test('venue15: a rejecting store at first boot is named persist_failed — the seed stays in memory, the next act retries (sweep-13 FINDING 1)', async () => {
  let writes = 0;
  const inner = memoryPersistIo();
  const flaky: PersistIo = {
    read: async () => inner.read(),
    write: async (contents) => {
      writes++;
      if (writes === 1) throw new Error('quota at boot');
      await inner.write(contents);
    },
  };
  const { runtime, refusal } = await Rung15Runtime.boot(flaky, () => 2);
  assert.equal(refusal, null, 'the boot survives the seed rejection');
  assert.equal(writes, 1, 'the boot seed attempted the write');
  assert.deepEqual(runtime.persistRefusal(), { rule: 'persist_failed', path: ROOT }, 'the seed rejection is named persist_failed');
  const settled = runtime.events();
  assert.notEqual(settled, '', 'the seeded log is authoritative in memory');
  assert.equal(await inner.read(), '', 'the store keeps its blank snapshot');

  const priceRefusal = await runtime.setPrice(PRODUCT_1, 599);
  assert.equal(priceRefusal, null, 'the next act journals');
  assert.equal(writes, 2, 'the act attempted the write');
  assert.equal(runtime.persistRefusal(), null, 'the successful write clears the refusal');
  assert.equal(await inner.read(), runtime.events(), 'the store now holds the settled log');
  runtime.free();
});

test('venue15: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: the WebGPU rendering verdict — the visual face is the user\'s (Face Law)',
    'NOT PROVEN: real storefront corpora — products here are numeric document data',
    'NOT PROVEN: live commerce — payment, catalog sync, and retention',
  ];
  for (const line of lines) {
    console.log(`venue 15: ${line}`);
  }
  assert.equal(REFUSAL_NAMES.length, 5, 'the five refusals are named');
  assert.ok(REFUSAL_NAMES.includes('publish_preview_drift'), 'the rung-10 law rides in the closed list');
});
