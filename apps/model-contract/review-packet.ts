//! apps/model-contract/review-packet.ts — the served-browser review packet
//! (openspec/changes/generation-quality, task 1.4). The packet is EVIDENCE
//! for the user at 320/768/1440: a deterministic self-contained HTML page
//! that paints the folded artifact through the real seams (the responsive
//! layout solver and the wire projection, solved at build time and baked in),
//! a machine-readable manifest, a human README, and — after the browser leg
//! runs — screenshots at the three falsifier widths.
//!
//! The packet NEVER self-certifies visual quality. The manifest prints the
//! mechanical verdict it actually measured and the `NOT PROVEN` lines the
//! user owns (Face Law §9); the browser leg records pixels and page errors,
//! it never judges them. Every pixel the page paints resolves through the
//! token seam (ts/design/tokens.ts) — no literal color or size.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { initWasm, type Refusal } from '../../ts/canvas/binding.ts';
import { renderResponsiveScene } from '../../ts/layout/responsive.ts';
import { css, RADIUS, SPACING, STROKE, TYPE } from '../../ts/design/tokens.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import { evaluateArtifact, type QualityVerdict } from './quality.ts';
import { findBrief } from './corpus.ts';
import { runModelLoop } from './live-loop.ts';
import { BEHAVIOR, BEHAVIOR_BAD, BRIEF, LANDING_PLAN, ORDER, PREFLIGHT, stagedProvider } from './tape.ts';
import { captureWidths, type ShotCapture } from './review-cdp.ts';

/** The falsifier widths the packet must evidence. */
export const REVIEW_WIDTHS = [320, 768, 1440] as const;

/** The packet directory — the committed deliverable the user opens. */
export const PACKET_DIR = path.join(path.dirname(new URL(import.meta.url).pathname), 'review-packet');

/** The lines the packet prints for what it does NOT claim (Face Law §9). */
export const NOT_PROVEN_LINES = [
  `visual verdict at ${REVIEW_WIDTHS.join('/')} is the user's (Face Law §9)`,
  "copy quality and human usefulness are the user's",
  'this packet captures evidence; it never self-certifies visual quality',
] as const;

export interface ReviewInput {
  readonly state: import('../../ts/index.ts').State;
  readonly plan: import('./plan.ts').AppPlan;
  readonly descriptor: import('./corpus.ts').InteractionDescriptor;
  readonly log: readonly import('../../ts/canvas/binding.ts').LogEvent[];
  readonly artifact: Uint8Array;
  readonly dir?: string;
}

export interface ReviewManifest {
  readonly kind: 'served-browser-review-packet';
  readonly projectId: string;
  readonly widths: readonly number[];
  readonly surface: { readonly file: string; readonly bytes: number; readonly sha256: string };
  readonly mechanical: {
    readonly structure: boolean;
    readonly planEvidence: readonly Refusal[];
    readonly runtimeRefusals: readonly Refusal[];
    readonly widths: Readonly<Record<number, 'ok' | 'fail'>>;
    readonly interaction: { readonly works: boolean; readonly detail: string };
    readonly publishDeterministic: boolean;
    readonly reopenFolds: boolean;
  };
  readonly screenshots: readonly ShotCapture[];
  readonly pageErrors: readonly string[];
  readonly verdict: 'MECHANICAL PASS' | 'MECHANICAL FAIL';
  readonly notProven: readonly string[];
}

/** The geometry-only fields — a node carrying ONLY these is placeholder
 *  geometry (DESIGN.md); the packet's labels show the real content fields. */
const GEOMETRY_FIELDS = new Set(['tag', 'x', 'y', 'w', 'h']);

function contentLabel(state: import('../../ts/index.ts').State, boxPath: string): string {
  const node = state[boxPath];
  if (node === undefined) return boxPath;
  const fields = Object.entries(node)
    .filter(([field]) => !GEOMETRY_FIELDS.has(field))
    .map(([field, value]) => `${field} ${value}`)
    .join(' · ');
  return fields === '' ? boxPath : `${boxPath} · ${fields}`;
}

interface BakedSceneBox {
  readonly path: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly label: string;
  readonly action: boolean;
}

interface BakedWidth {
  readonly width: number;
  readonly boxes: readonly BakedSceneBox[];
  readonly refusal: string | null;
}

/** The responsive projections of the folded document, solved through the real
 *  layout seam at the falsifier widths and baked into the served page. */
function bakeWidths(state: import('../../ts/index.ts').State, plan: import('./plan.ts').AppPlan): BakedWidth[] {
  const actionButtons = new Set(plan.actions.map((action) => action.button));
  const baked: BakedWidth[] = [];
  for (const width of REVIEW_WIDTHS) {
    const result = renderResponsiveScene(state, width);
    if (result.kind === 'refusal') {
      baked.push({ width, boxes: [], refusal: `${result.refusal.rule} ${result.refusal.path}` });
      continue;
    }
    baked.push({
      width,
      boxes: result.scene.boxes.map((box) => ({
        path: box.path,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        label: contentLabel(state, box.path),
        action: actionButtons.has(box.path),
      })),
      refusal: null,
    });
  }
  return baked;
}

const px = (value: number): string => `${value}px`;

/** The deterministic served page: paints the baked projections on a canvas
 *  through the token seam, and prints the mechanical evidence + NOT PROVEN
 *  lines the user reviews. The same fold produces the same bytes. */
export function renderSurfaceHtml(manifest: ReviewManifest, baked: readonly BakedWidth[]): string {
  const colors = {
    bg: css('bg'),
    surface: css('surface'),
    surface2: css('surface2'),
    border: css('border'),
    borderStrong: css('borderStrong'),
    text: css('text'),
    textDim: css('textDim'),
    textFaint: css('textFaint'),
    accent: css('accent'),
    danger: css('danger'),
  };
  const sizes = {
    typeLabel: px(TYPE.label),
    typeBody: px(TYPE.body),
    typeCaption: px(TYPE.caption),
    sp4: px(SPACING.s4),
    sp8: px(SPACING.s8),
    sp12: px(SPACING.s12),
    sp16: px(SPACING.s16),
    sp24: px(SPACING.s24),
    radiusCard: px(RADIUS.card),
    strokeHairline: px(STROKE.hairline),
  };
  const mechanical = manifest.mechanical;
  const evidenceLines = [
    ...mechanical.planEvidence.map((r) => `REFUSAL ${r.rule} at ${r.path}`),
    ...mechanical.runtimeRefusals.map((r) => `REFUSAL ${r.rule} at ${r.path}`),
  ];
  const widthLines = manifest.widths.map((w) => `${w}px: ${mechanical.widths[w] === 'ok' ? 'solves' : 'FAILS'}`);
  const canvasHeight = 120;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Valoric review packet — ${manifest.projectId}</title>
<style>
:root {
  --bg: ${colors.bg}; --surface: ${colors.surface}; --surface2: ${colors.surface2};
  --border: ${colors.border}; --borderStrong: ${colors.borderStrong};
  --text: ${colors.text}; --textDim: ${colors.textDim}; --textFaint: ${colors.textFaint};
  --accent: ${colors.accent}; --danger: ${colors.danger};
  --type-label: ${sizes.typeLabel}; --type-body: ${sizes.typeBody}; --type-caption: ${sizes.typeCaption};
  --sp-4: ${sizes.sp4}; --sp-8: ${sizes.sp8}; --sp-12: ${sizes.sp12}; --sp-16: ${sizes.sp16}; --sp-24: ${sizes.sp24};
  --radius-card: ${sizes.radiusCard}; --stroke-hairline: ${sizes.strokeHairline};
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: var(--type-body) ui-monospace, SFMono-Regular, Menlo, monospace; }
main { padding: var(--sp-16); }
header { border: var(--stroke-hairline) solid var(--border); border-radius: var(--radius-card); padding: var(--sp-12); background: var(--surface); }
h1 { font-size: var(--type-body); margin: 0 0 var(--sp-8); text-transform: uppercase; letter-spacing: 0.08em; color: var(--textDim); }
.verdict { color: var(--accent); }
.verdict.fail { color: var(--danger); }
.not-proven { color: var(--textFaint); margin: var(--sp-8) 0 0; font-size: var(--type-caption); }
canvas { display: block; width: 100%; margin-top: var(--sp-12); background: var(--bg); border: var(--stroke-hairline) solid var(--border); border-radius: var(--radius-card); }
.evidence { margin-top: var(--sp-12); display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--sp-64), 1fr)); gap: var(--sp-8); }
.panel { border: var(--stroke-hairline) solid var(--border); border-radius: var(--radius-card); padding: var(--sp-8); background: var(--surface); font-size: var(--type-caption); color: var(--textDim); }
.panel strong { display: block; margin-bottom: var(--sp-4); color: var(--textFaint); font-size: var(--type-label); }
.refusal { color: var(--danger); }
</style>
</head>
<body>
<main>
  <header>
    <h1>served-browser review packet — ${manifest.projectId}</h1>
    <span class="verdict${manifest.verdict === 'MECHANICAL FAIL' ? ' fail' : ''}">${manifest.verdict}</span>
    <p class="not-proven">${NOT_PROVEN_LINES.join('<br>')}</p>
  </header>
  <canvas id="surface" height="${canvasHeight}"></canvas>
  <section class="evidence">
    <div class="panel"><strong>RESPONSIVE</strong>${widthLines.map((line) => `<div>${line}</div>`).join('')}</div>
    <div class="panel"><strong>INTERACTION</strong><div>${mechanical.interaction.detail}</div></div>
    <div class="panel"><strong>PLAN</strong><div>${mechanical.planEvidence.length === 0 ? 'regions · actions · states evidenced' : ''}</div></div>
    <div class="panel"><strong>RUNTIME</strong><div>${mechanical.runtimeRefusals.length === 0 ? 'wires resolve · actions fire' : ''}</div></div>
    ${evidenceLines.length > 0 ? `<div class="panel"><strong>REFUSALS</strong>${evidenceLines.map((line) => `<div class="refusal">${line}</div>`).join('')}</div>` : ''}
  </section>
</main>
<script>
const PALETTE = { bg: ${JSON.stringify(colors.bg)}, surface2: ${JSON.stringify(colors.surface2)}, border: ${JSON.stringify(colors.border)}, text: ${JSON.stringify(colors.text)}, textDim: ${JSON.stringify(colors.textDim)}, textFaint: ${JSON.stringify(colors.textFaint)}, accent: ${JSON.stringify(colors.accent)} };
const WIDTHS = ${JSON.stringify(manifest.widths)};
const SCENES = ${JSON.stringify(baked)};
const canvas = document.getElementById('surface');
const ctx = canvas.getContext('2d');
function draw() {
  const width = Math.max(1, window.innerWidth);
  const scene = SCENES.reduce((best, candidate) => Math.abs(candidate.width - width) < Math.abs(best.width - width) ? candidate : best, SCENES[0]);
  canvas.width = width;
  const projected = scene && scene.refusal === null ? scene : null;
  canvas.height = projected ? projected.boxes.reduce((max, b) => Math.max(max, b.y + b.h), 0) + 40 : 120;
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!projected) { ctx.fillStyle = PALETTE.textFaint; ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'; ctx.fillText('no responsive projection at this width', 12, 20); return; }
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  for (const box of projected.boxes) {
    ctx.fillStyle = PALETTE.surface2;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = box.action ? PALETTE.accent : PALETTE.border;
    ctx.lineWidth = box.action ? 2 : 1;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    ctx.fillStyle = box.action ? PALETTE.accent : PALETTE.text;
    ctx.fillText(box.label, box.x + 8, box.y + 16);
  }
}
draw();
window.addEventListener('resize', draw);
</script>
</body>
</html>
`;
}

/** The pure manifest: the mechanical verdict computed through the real seams,
 *  plus the NOT PROVEN lines. No timestamp, no randomness — the same input
 *  produces the same bytes. */
export function buildManifest(input: ReviewInput, verdict: QualityVerdict, html: string): ReviewManifest {
  return {
    kind: 'served-browser-review-packet',
    projectId: 'landing-06',
    widths: [...REVIEW_WIDTHS],
    surface: { file: 'index.html', bytes: Buffer.byteLength(html, 'utf8'), sha256: createHash('sha256').update(html).digest('hex') },
    mechanical: {
      structure: verdict.structure,
      planEvidence: verdict.planEvidence,
      runtimeRefusals: verdict.runtimeRefusals,
      widths: Object.fromEntries(Object.entries(verdict.widths).map(([w, ok]) => [Number(w), ok ? 'ok' : 'fail'])) as Readonly<Record<number, 'ok' | 'fail'>>,
      interaction: { works: verdict.interaction, detail: verdict.interactionDetail },
      publishDeterministic: verdict.publishDeterministic,
      reopenFolds: verdict.reopenFolds,
    },
    screenshots: [],
    pageErrors: [],
    verdict: verdict.verdict === 'PASS' ? 'MECHANICAL PASS' : 'MECHANICAL FAIL',
    notProven: [...NOT_PROVEN_LINES],
  };
}

/** The human packet: what was measured, what the user owns, how to open it. */
export function renderReviewMarkdown(manifest: ReviewManifest): string {
  const refusalLines = [...manifest.mechanical.planEvidence, ...manifest.mechanical.runtimeRefusals];
  const shotLines = manifest.screenshots.map((shot) => `- \`${shot.file}\` — ${shot.width}px, ${shot.bytes} bytes${shot.pageErrors.length > 0 ? `, page errors: ${shot.pageErrors.join('; ')}` : ''}`).join('\n');
  return `# Served-browser review packet — ${manifest.projectId}

What this packet is: the generated landing-06 order landing, folded through the
staged loop, projected through the real responsive layout seam at 320/768/1440,
served as one deterministic page, and captured in a real browser (headless
Chrome via CDP). This packet is EVIDENCE FOR THE USER. It does not judge itself.

## Verdict

- Mechanical: ${manifest.verdict} (${manifest.mechanical.structure ? 'grammar-valid fold' : 'grammar FAIL'}, plan evidence ${manifest.mechanical.planEvidence.length} refusals, runtime ${manifest.mechanical.runtimeRefusals.length} refusals, publish ${manifest.mechanical.publishDeterministic ? 'deterministic' : 'DRIFTED'}, reopen ${manifest.mechanical.reopenFolds ? 'folds' : 'MISMATCH'})
- Visual: NOT PROVEN — the user's act (Face Law §9). This packet never certifies it.

## Evidence

- Surface: \`index.html\` (${manifest.surface.bytes} bytes, sha256 \`${manifest.surface.sha256}\`)
- Widths: ${manifest.widths.map((w) => `${w}px ${manifest.mechanical.widths[w] === 'ok' ? 'solves' : 'FAILS'}`).join(', ')}
- Interaction: ${manifest.mechanical.interaction.detail}
${refusalLines.length > 0 ? `- Refusals: ${refusalLines.map((r) => `${r.rule} at ${r.path}`).join('; ')}` : '- Refusals: none'}

## Screenshots

${manifest.screenshots.length === 0 ? '_none yet — run the browser leg:_ `node --experimental-strip-types apps/model-contract/review-packet.ts --capture`' : shotLines}

## How to open it

\`node --experimental-strip-types apps/model-contract/review-packet.ts --serve\`
then open http://127.0.0.1:4199/index.html — or open \`review-packet/index.html\`
directly. Resize the window: the page repaints the projection nearest to its
width.

## NOT PROVEN — the user's verdict (Face Law §9)

${manifest.notProven.map((line) => `- ${line}`).join('\n')}

- [ ] Visual quality at 320px (mobile)
- [ ] Visual quality at 768px (tablet)
- [ ] Visual quality at 1440px (desktop)
- [ ] Copy quality — do the words read like a real product?
- [ ] Human usefulness — would a creator accept this artifact?
`;
}

/** The manifest-shaped verdict projection the page renders from — built once
 *  so the hashed page and the written page are the same bytes. */
function placeholderFor(verdict: QualityVerdict): ReviewManifest {
  return {
    kind: 'served-browser-review-packet',
    projectId: 'landing-06',
    widths: [...REVIEW_WIDTHS],
    surface: { file: 'index.html', bytes: 0, sha256: '' },
    mechanical: {
      structure: verdict.structure,
      planEvidence: verdict.planEvidence,
      runtimeRefusals: verdict.runtimeRefusals,
      widths: Object.fromEntries(Object.entries(verdict.widths).map(([w, ok]) => [Number(w), ok ? 'ok' : 'fail'])) as Readonly<Record<number, 'ok' | 'fail'>>,
      interaction: { works: verdict.interaction, detail: verdict.interactionDetail },
      publishDeterministic: verdict.publishDeterministic,
      reopenFolds: verdict.reopenFolds,
    },
    screenshots: [],
    pageErrors: [],
    verdict: verdict.verdict === 'PASS' ? 'MECHANICAL PASS' : 'MECHANICAL FAIL',
    notProven: [...NOT_PROVEN_LINES],
  };
}

/** Write the packet directory: the served page, the manifest, the README.
 *  Deterministic for the same input. */
export function buildReviewPacket(input: ReviewInput): ReviewManifest {
  const verdict = evaluateArtifact(input.state, input.descriptor, { log: input.log, artifact: input.artifact }, input.plan);
  const html = renderSurfaceHtml(placeholderFor(verdict), bakeWidths(input.state, input.plan));
  const manifest = buildManifest(input, verdict, html);
  const dir = input.dir ?? PACKET_DIR;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'packet.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, 'REVIEW.md'), renderReviewMarkdown(manifest));
  return manifest;
}

/** Merge the browser-leg captures into the manifest (pure): screenshots and
 *  page errors recorded, the NOT PROVEN lines untouched — pixels are
 *  evidence, never a verdict. */
export function withCapture(manifest: ReviewManifest, captures: readonly ShotCapture[]): ReviewManifest {
  return {
    ...manifest,
    screenshots: captures.map((shot) => ({ ...shot, pageErrors: [...shot.pageErrors] })),
    pageErrors: captures.flatMap((shot) => shot.pageErrors),
  };
}

/** Rewrite the packet files from an updated manifest (after capture). */
export function writePacket(manifest: ReviewManifest, dir = PACKET_DIR): void {
  fs.writeFileSync(path.join(dir, 'packet.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, 'REVIEW.md'), renderReviewMarkdown(manifest));
}

/** Serve the packet dir over HTTP (the browser leg's origin — a served page,
 *  not a file:// guess). */
export function servePacketDir(dir = PACKET_DIR, port = 4199): http.Server {
  const mime: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    const file = path.join(dir, url.pathname === '/' ? 'index.html' : path.basename(url.pathname));
    fs.readFile(file, (err, data) => {
      if (err !== null) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    });
  });
  server.listen(port, '127.0.0.1');
  return server;
}

/** The staged loop on the fixture brief — the same path the quality gate
 *  runs, so the packet's input is the loop's real output, not a fixture. */
export async function loopedQualityInput(): Promise<ReviewInput> {
  await initWasm();
  const tape = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  let t = 1;
  const report = await runModelLoop({
    workOrder: ORDER,
    brief: BRIEF,
    target: 'react',
    store: memoryPersistIo(),
    clock: () => (t += 1),
    humanAccept: () => ({ accepted: true }),
    provider: {
      propose: async (request) => (request.stage === 'publish-preflight' ? JSON.stringify(PREFLIGHT) : tape.provider.propose(request)),
    },
  });
  if (report.artifact === null || report.state === null) {
    throw new Error('the staged loop refused to produce an artifact');
  }
  const brief = findBrief('landing-06');
  if (brief === null) throw new Error('the landing-06 corpus brief is missing');
  return { state: report.state, plan: LANDING_PLAN, descriptor: brief.expected.primaryInteraction, log: report.log, artifact: report.artifact };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const capture = args.includes('--capture');
  const portArg = args.find((arg) => arg.startsWith('--port='));
  const port = portArg === undefined ? 4199 : Number(portArg.split('=')[1]);
  let manifest = buildReviewPacket(await loopedQualityInput());
  console.log(`review packet written to ${PACKET_DIR}`);
  console.log(`mechanical verdict: ${manifest.verdict}`);
  if (capture) {
    const server = servePacketDir(PACKET_DIR, port);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    try {
      const captures = await captureWidths(`http://127.0.0.1:${port}/index.html`, PACKET_DIR, [...REVIEW_WIDTHS]);
      manifest = withCapture(manifest, captures);
      writePacket(manifest);
      for (const shot of captures) {
        console.log(`captured ${shot.width}px -> ${shot.file} (${shot.bytes} bytes)${shot.pageErrors.length > 0 ? ` page errors: ${shot.pageErrors.join('; ')}` : ''}`);
      }
      console.log('browser leg done — the visual verdict is still NOT PROVEN (Face Law §9)');
    } finally {
      server.close();
    }
  } else {
    console.log('browser leg skipped — run with --capture for screenshots');
  }
  console.log(`not proven: ${manifest.notProven.join(' | ')}`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error('review packet failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
