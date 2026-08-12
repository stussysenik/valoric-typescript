//! apps/model-contract/test-review-packet.ts — the served-browser review
//! packet gate (openspec/changes/generation-quality, task 1.4). The
//! falsifiable claims: the packet is DETERMINISTIC (the same fold produces
//! the same served page and manifest bytes), it evidences the three falsifier
//! widths through the real layout seam, it refuses a fold that does not
//! evidence the plan BY NAME, and it NEVER self-certifies visual quality —
//! the NOT PROVEN lines (Face Law §9) are part of the packet, and the browser
//! leg's capture merges as evidence, never as a verdict.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DARK_COLOR, TYPE, SPACING, RADIUS, STROKE } from '../../ts/design/tokens.ts';
import type { State } from '../../ts/index.ts';
import { buildReviewPacket, NOT_PROVEN_LINES, renderReviewMarkdown, REVIEW_WIDTHS, withCapture, type ReviewManifest } from './review-packet.ts';
import { loopedQualityInput } from './review-packet.ts';
import { QUALITY_DOCUMENT } from './quality.ts';

const packetInput = loopedQualityInput();

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'valoric-review-packet-'));
}

function readPacket(dir: string): { readonly html: string; readonly manifest: ReviewManifest; readonly review: string } {
  return {
    html: fs.readFileSync(path.join(dir, 'index.html'), 'utf8'),
    manifest: JSON.parse(fs.readFileSync(path.join(dir, 'packet.json'), 'utf8')) as ReviewManifest,
    review: fs.readFileSync(path.join(dir, 'REVIEW.md'), 'utf8'),
  };
}

test('review packet: the looped artifact builds a deterministic packet', async () => {
  const input = await packetInput;
  const dir = tempDir();
  const first = buildReviewPacket({ ...input, dir });
  const second = buildReviewPacket({ ...input, dir });
  const a = readPacket(dir);
  const b = readPacket(dir);
  assert.equal(first.verdict, 'MECHANICAL PASS', 'the looped landing-06 artifact passes mechanically');
  assert.equal(a.html, b.html, 'the served page is byte-identical across builds');
  assert.equal(a.manifest.surface.sha256, first.surface.sha256, 'the manifest sha matches the page bytes');
  assert.equal(
    a.manifest.surface.bytes,
    Buffer.byteLength(a.html, 'utf8'),
    'the manifest byte count matches the served page',
  );
  assert.deepEqual(second, first, 'the manifest is byte-identical across builds');
});

test('review packet: the served page embeds the falsifier widths solved through the real seam', async () => {
  const input = await packetInput;
  const dir = tempDir();
  buildReviewPacket({ ...input, dir });
  const { html, manifest } = readPacket(dir);
  for (const width of [320, 768, 1440]) {
    assert.equal(manifest.mechanical.widths[width], 'ok', `the manifest records ${width}px as solved`);
    assert.ok(html.includes(`"width":${width}`), `the page embeds the ${width}px projection`);
  }
  assert.equal(manifest.mechanical.structure, true, 'the fold is grammar-valid');
  assert.deepEqual(manifest.mechanical.planEvidence, [], 'every planned region, action, and state is evidenced');
  assert.deepEqual(manifest.mechanical.runtimeRefusals, [], 'wires resolve and actions fire');
  assert.equal(manifest.mechanical.interaction.works, true, 'the order button lights the count');
  assert.equal(manifest.mechanical.publishDeterministic, true, 'publish is deterministic');
  assert.equal(manifest.mechanical.reopenFolds, true, 'reopen folds');
  const actionBoxes = (html.match(/"action":true/g) ?? []).length;
  assert.equal(actionBoxes, 3, 'the action button is painted in every width projection');
});

test('review packet: it never self-certifies visual quality', async () => {
  const input = await packetInput;
  const dir = tempDir();
  buildReviewPacket({ ...input, dir });
  const { html, manifest, review } = readPacket(dir);
  const all = `${html}\n${review}\n${JSON.stringify(manifest)}`;
  for (const line of NOT_PROVEN_LINES) {
    assert.ok(all.includes(line), `the packet prints: ${line}`);
  }
  assert.ok(!/visual[^\n]{0,60}pass/i.test(all), 'no self-certified visual PASS claim anywhere in the packet');
  assert.ok(!/not proven.{0,40}visual.{0,40}pass/i.test(all), 'the NOT PROVEN lines never flip to a pass');
  assert.equal(manifest.verdict, 'MECHANICAL PASS', 'the only pass claim is the mechanical one');
  assert.equal(manifest.screenshots.length, 0, 'no browser leg has run in the deterministic build');
});

test('review packet: every pixel resolves through the token seam', async () => {
  const input = await packetInput;
  const dir = tempDir();
  buildReviewPacket({ ...input, dir });
  const { html } = readPacket(dir);
  const tokenHexes = new Set(Object.values(DARK_COLOR).map((value) => `#${value.toString(16).padStart(6, '0')}`));
  const hexLiterals = html.match(/#[0-9a-f]{3,6}/gi) ?? [];
  for (const literal of hexLiterals) {
    assert.ok(tokenHexes.has(literal), `the literal ${literal} resolves through the token seam`);
  }
  const tokenPx = new Set([...Object.values(TYPE), ...Object.values(SPACING), ...Object.values(RADIUS), ...Object.values(STROKE), ...REVIEW_WIDTHS]);
  const pxLiterals = html.match(/\d+px/g) ?? [];
  for (const literal of pxLiterals) {
    assert.ok(tokenPx.has(Number(literal.slice(0, -2))), `the literal ${literal} resolves through the token seam`);
  }
});

test('review packet: a fold missing a planned state refuses by name', async () => {
  const input = await packetInput;
  const dir = tempDir();
  const stripped: State = structuredClone(QUALITY_DOCUMENT);
  delete (stripped as Record<string, Record<string, number>>)['shop']!['ordered'];
  buildReviewPacket({ ...input, state: stripped, dir });
  const { html, manifest, review } = readPacket(dir);
  assert.equal(manifest.verdict, 'MECHANICAL FAIL', 'a fold without the planned state fails mechanically');
  assert.ok(
    manifest.mechanical.planEvidence.some((r) => r.rule === 'artifact_state_missing'),
    'the refusal names the plan state rule',
  );
  assert.ok(html.includes('artifact_state_missing'), 'the served page shows the refusal');
  assert.ok(review.includes('artifact_state_missing'), 'the human packet shows the refusal');
});

test('review packet: the browser-leg merge records evidence, never a verdict', async () => {
  const input = await packetInput;
  const dir = tempDir();
  const manifest = buildReviewPacket({ ...input, dir });
  const captured = withCapture(manifest, [
    { width: 320, file: '320.png', bytes: 1234, pageErrors: [] },
    { width: 768, file: '768.png', bytes: 2345, pageErrors: [] },
    { width: 1440, file: '1440.png', bytes: 3456, pageErrors: ['an uncaught page error'] },
  ]);
  assert.deepEqual(
    captured.screenshots.map((s) => `${s.width}:${s.file}:${s.bytes}`),
    ['320:320.png:1234', '768:768.png:2345', '1440:1440.png:3456'],
    'the capture leg records pixels as evidence',
  );
  assert.deepEqual(captured.pageErrors, ['an uncaught page error'], 'page errors are recorded, not hidden');
  assert.equal(captured.verdict, manifest.verdict, 'a capture never changes the mechanical verdict');
  assert.deepEqual(captured.notProven, manifest.notProven, 'the NOT PROVEN lines survive the merge');
  const review = renderReviewMarkdown(captured);
  assert.ok(review.includes('320.png'), 'the human packet lists the captured screenshot');
  assert.ok(review.includes('NOT PROVEN'), 'the human packet still says NOT PROVEN after capture');
});
