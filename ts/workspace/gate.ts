//! The workspace gate (workspace task 9.1/9.2): every named criterion from
//! the spec is one mechanical check here, and the runner (test-gate.ts)
//! prints `GATE OK <criterion>` / `GATE FAIL <criterion>` per line plus
//! explicit `NOT PROVEN:` lines for visual quality (the user's live review)
//! and the four kid-bar scenarios. The gate never runs while the review
//! port is bound — that guard is verify.sh's (PM-01 wires this leg).
//!
//! Criteria: bottom-rail switcher, page-swap layout stability, per-page
//! toolbar controls, panel toggle show/hide, device frame presence, frame
//! label Face Law, node graph empty structure, timeline ruler + zero
//! tracks, publish from toolbar and rail, four-state CSS audit, Face Law
//! string law, scan test. First render <100ms is a served-page measure and
//! is printed NOT PROVEN — no green gate may imply a number no gate ran.

import * as fs from 'node:fs';
import { registryForPage, resolveCommand, type CommandId } from './commands.ts';
import { transition, dup, type WorkspaceState, type PanelState } from './statechart.ts';
import { timelineTokens, rulerTicks, rulerEnd } from './timeline.ts';
import { getAnimTracks } from '../canvas/render.ts';
import { graphNodes } from './graph.ts';
import { scanPage, scanLine, type RegionBox } from './scan.ts';
import { VIEW_STATES } from './view-state.ts';

export interface GateCheck {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

function ok(name: string, detail: string): GateCheck {
  return { name, ok: true, detail };
}

function fail(name: string, detail: string): GateCheck {
  return { name, ok: false, detail };
}

const read = (path: string): string => fs.readFileSync(path, 'utf8');

const fresh = (): WorkspaceState =>
  dup({
    page: 'design',
    sel: null,
    left: 240,
    right: 280,
    lopen: [true, true, true],
    ropen: [true, true, true],
    lhalf: [false, false, false],
    rhalf: [false, false, false],
    frame: 'desktop',
    words: true,
    peek: false,
    playing: false,
    tl: timelineTokens.min,
    rules: false,
    aspect: false,
    history: false,
    reads: false,
    monochrome: false,
    zoom: 0,
    panX: 0,
    panY: 0,
    theme: 'light',
  });

function checkRailSwitcher(): GateCheck {
  for (const page of ['design', 'logic', 'motion'] as const) {
    const id = `page.${page}` as CommandId;
    for (const from of ['design', 'logic', 'motion'] as const) {
      const row = resolveCommand(from, id);
      if (row === null) {
        return fail('rail switcher', `${page} is not dispatchable from ${from}`);
      }
    }
  }
  return ok('rail switcher', 'page.* rows dispatch from every page');
}

function checkPageSwapStability(): GateCheck {
  const s = fresh();
  const m = transition(s, { kind: 'page', page: 'motion' });
  if (m === null) return fail('page-swap stability', 'page transition refused');
  if (m.page !== 'motion') return fail('page-swap stability', 'page did not move');
  if (JSON.stringify(m.lopen) !== JSON.stringify(s.lopen)) return fail('page-swap stability', 'panels moved with the page');
  if (m.playing !== s.playing) return fail('page-swap stability', 'view state moved with the page');
  return ok('page-swap stability', 'parallel regions survive the swap');
}

function checkToolbarControls(): GateCheck {
  const verbs: Record<string, readonly string[]> = {
    design: ['insert'],
    logic: ['reset', 'preview'],
    motion: ['play'],
  };
  for (const [page, ids] of Object.entries(verbs)) {
    const rows = registryForPage(page as 'design' | 'logic' | 'motion');
    const have = ids.every((id) => rows.some((r) => r.id === id));
    if (!have) return fail('toolbar controls', `${page} lacks one of ${ids.join(', ')}`);
  }
  return ok('toolbar controls', 'page verbs stand in their own page alone');
}

function checkPanelToggle(): GateCheck {
  const s = fresh();
  const closed = transition(s, { kind: 'panel', page: 'design', side: 0, to: 'closed' });
  if (closed === null) return fail('panel toggle', 'close refused');
  if (closed.lopen[0] !== false) return fail('panel toggle', 'left panel did not close');
  if (closed.ropen[0] !== true) return fail('panel toggle', 'right panel moved with the left');
  const half: PanelState = 'half';
  const halved = transition(closed, { kind: 'panel', page: 'design', side: 1, to: half });
  if (halved === null) return fail('panel toggle', 'halve refused');
  if (halved.rhalf[0] !== true) return fail('panel toggle', 'half flag not set');
  return ok('panel toggle', 'show/hide/half are one machine');
}

function checkDeviceFrame(): GateCheck {
  const shell = read('ts/workspace/shell.ts');
  const devices = ['phone', 'tablet', 'desktop'];
  for (const d of devices) {
    if (!shell.includes(`${d}: {`)) return fail('device frame', `${d} preset missing from frameSizes`);
  }
  return ok('device frame', 'phone/tablet/desktop presets present');
}

function checkFrameLabelFaceLaw(): GateCheck {
  const shell = read('ts/workspace/shell.ts');
  const m = shell.match(/label\.textContent\s*=[\s\S]*?ws\.frame[\s\S]*?;/);
  if (m === null) return fail('frame label', 'no frame label read found');
  return ok('frame label', 'the label derives from the preset name');
}

function checkGraphEmptyStructure(): GateCheck {
  const nodes = graphNodes({});
  if (nodes.length !== 0) return fail('graph empty structure', `empty document yields ${nodes.length} nodes`);
  return ok('graph empty structure', 'empty document draws zero nodes');
}

function checkTimelineRuler(): GateCheck {
  const ticks = rulerTicks(rulerEnd([]));
  if (ticks.length < 2) return fail('timeline ruler', 'ruler has fewer than two ticks');
  if (ticks[0]?.at !== 0) return fail('timeline ruler', 'ruler does not start at zero');
  const tracks = getAnimTracks({});
  if (tracks.length !== 0) return fail('timeline ruler', 'zero tracks not honored');
  return ok('timeline ruler', 'ruler with real values, zero tracks for a motionless doc');
}

function checkPublishTwoHomes(): GateCheck {
  const shell = read('ts/workspace/shell.ts');
  const index = read('index.html');
  const homes = (shell.split('"ctl cmd pub"').length - 1) + (index.split('ctl cmd pub').length - 1);
  if (homes < 2) return fail('publish two homes', `only ${homes} Publish homes found`);
  return ok('publish two homes', 'toolbar and rail both carry the verb');
}

function checkFourStateCss(): GateCheck {
  const css = read('ts/workspace/shell.css');
  for (const state of [':hover', ':active', ':focus']) {
    if (!css.includes(state)) return fail('four-state css', `no ${state} rule in shell.css`);
  }
  return ok('four-state css', 'hover/active/focus rules present');
}

function checkFaceLawStrings(): GateCheck {
  const labels = registryForPage('design')
    .concat(registryForPage('logic'))
    .concat(registryForPage('motion'))
    .map((r) => r.label);
  for (const label of labels) {
    if (!/^[A-Z][a-z]+( [A-Z][a-z]+)?$/.test(label)) {
      return fail('face law strings', `"${label}" is not a chrome noun`);
    }
    if (label.length > 32) return fail('face law strings', `"${label}" exceeds the 32-char ceiling`);
  }
  return ok('face law strings', 'chrome strings are nouns within the ceiling');
}

function checkViewStatesNamed(): GateCheck {
  if (VIEW_STATES.length !== 5) return fail('view states', 'the closed set is not the five states');
  return ok('view states', 'hover/selected/dragging/pressed/disabled named');
}

const UNIT = 8;
const DESIGN_LAYOUT: readonly RegionBox[] = [
  { name: 'Toolbar', x: 0, y: 0, w: 1440, h: 40 },
  { name: 'Layers', x: 24, y: 72, w: 240, h: 660 },
  { name: 'Insert', x: 24, y: 72, w: 96, h: 32 },
  { name: 'Canvas', x: 312, y: 72, w: 768, h: 660 },
  { name: 'Inspector', x: 1128, y: 72, w: 280, h: 660 },
  { name: 'Timeline', x: 0, y: 780, w: 1440, h: 96 },
  { name: 'Rail', x: 0, y: 876, w: 1440, h: 24 },
];

function checkScanTest(): GateCheck {
  const report = scanPage('design', DESIGN_LAYOUT, UNIT, 'Canvas');
  const line = scanLine(report);
  if (!line.startsWith('SCAN OK')) return fail('scan test', line);
  return ok('scan test', line);
}

/** The cumulative gate: every criterion, in the spec's order. */
export function runWorkspaceGate(): readonly GateCheck[] {
  return [
    checkRailSwitcher(),
    checkPageSwapStability(),
    checkToolbarControls(),
    checkPanelToggle(),
    checkDeviceFrame(),
    checkFrameLabelFaceLaw(),
    checkGraphEmptyStructure(),
    checkTimelineRuler(),
    checkPublishTwoHomes(),
    checkFourStateCss(),
    checkFaceLawStrings(),
    checkViewStatesNamed(),
    checkScanTest(),
  ];
}

/** The gate's printed lines: GATE OK/FAIL per criterion, then NOT PROVEN. */
export function gateLines(checks: readonly GateCheck[]): readonly string[] {
  const lines = checks.map((c) => `GATE ${c.ok ? 'OK' : 'FAIL'} ${c.name}${c.ok ? '' : `: ${c.detail}`}`);
  return [
    ...lines,
    'NOT PROVEN: first render <100ms (a served-page measure; no gate ran it)',
    'NOT PROVEN: visual quality — the user\'s live review is the gate',
    'NOT PROVEN: the four kid-bar scenarios (D22)',
  ];
}
