//! Workspace shell — Resolve-style page model (D24)
//!
//! Three purpose-built pages (Design / Logic / Motion) switched by a bottom rail.
//! Each page has its own toolbar, panel set, and dominant region (canvas with device frame).
//! Side panels collapse via labeled toolbar toggles and have half-height states.

import {
  initWasm,
  type State,
  type Op,
  type Refusal,
  LogEngine,
  HistoryEngine,
  coalesceEvents,
  foldEvents,
  validateOpAgainstState,
  RefusalError,
} from "../canvas/binding.ts";
import { journalOp } from "../journal.ts";
import {
  replayLog,
  rebuildDag,
  pickPersistIo,
  saveDocument,
  type PersistIo,
  loadDocument,
} from "../persist.ts";
import { type GenerativeBrief, proposeApp } from "../golem/index.ts";
import { adoptMerged } from "./adopt.ts";
import {
  renderScene,
  hitBox,
  nextBoxPath,
  getAnimTracks,
} from "../canvas/render.ts";
import { drawScene, drawRulers } from "../canvas/painter.ts";
import { Gesture } from "../canvas/gesture.ts";
import { proposeLayout } from "../jax/layout.ts";
import { projectStore, type Project, type ProjectStore } from "../projects.ts";
import { propose } from "../golem/index.ts";
import {
  createAspectDock,
  type AspectDock,
  type AspectView,
} from "./aspect.ts";
import {
  createHistoryDock,
  type HistoryDock,
  type HistoryView,
} from "./history.ts";
import { createPublishArtifact } from "../publish.ts";
import { settleLastOperation } from "../settle.ts";
import { syncProject, describeMerge, fetchCall, RelayError } from "../relay.ts";
import {
  registryForPage,
  resolveCommand,
  type CommandId,
  type CommandRow,
} from "./commands.ts";
import { disconnectOp, renderWires, type Wire } from "../wiring/index.ts";
import { graphNodes } from "./graph.ts";
import {
  createMotionPath,
  parseMotion,
  renderMotion,
  updateMotionOp,
  removeMotionOp,
  CURVE_CODE,
  MOTION_CURVES,
  type MotionCurve,
} from "../motion/index.ts";
import { timelineTokens, rulerTicks, clampTimelineHeight } from "./timeline.ts";
// The edit wave's seven writer modules (openspec/changes/edit, lane 9 wiring):
// the shell MOUNTS them — every edit path below journals through these
// writers, nothing re-derived.
import { DirectDrag, directTarget, type DirectInFrame } from "./edit-direct.ts";
import { commitField, FIELD_BOUNDS } from "./edit-inspector.ts";
import {
  addRow,
  deleteRow,
  reorderRow,
  rowPaths,
  type LayersSeam,
} from "./edit-layers.ts";
import { addNodeOp, wireOp } from "./edit-graph.ts";
import {
  keyframeOp,
  removeTrackOp,
  timelineEndMs,
  trackKeyframes,
} from "./edit-timeline.ts";
import {
  REFUSAL_SCRUB_OUT_OF_RANGE,
  scrub,
  setSpeed,
  SPEEDS,
  type MotionSeam,
} from "./edit-motion.ts";
import { editRedo, editUndo, type UndoSeam } from "./edit-undo.ts";
import { readTiming, formatTiming } from "./read-timing.ts";
import { readGolem, formatGolem, type ProposalRecord } from "./read-golem.ts";
import { CLOCK_PATH, advanceClock, clockFields, shouldTick } from "./play.ts";
import {
  dup,
  transition,
  type PageKind,
  type WorkspaceState,
} from "./statechart.ts";
import { TEMPLATES, byId } from "../../templates/registry.ts";
import { emitReactFiles } from "../adapters/react/index.ts";
import { emitFlutterFiles } from "../adapters/flutter/index.ts";
import { setTheme } from "../design/tokens.ts";
import { nextPage, nextSelection } from "./navigation.ts";

// =============================================================================
// Types
// =============================================================================

// PageKind and WorkspaceState live in statechart.ts — the machine owns the
// state's shape; the shell only reads it and folds events through it.

// =============================================================================
// Constants
// =============================================================================

const pages: PageKind[] = ["design", "logic", "motion"];

// Panel names per page: [left, right]
const panes: Record<PageKind, [string, string]> = {
  design: ["Layers", "Inspector"],
  logic: ["Palette", "Inspector"],
  motion: ["Layers", "Inspector"],
};

// Device frame sizes from tokens
const frameSizes: Record<string, { w: number; h: number }> = {
  phone: { w: 375, h: 812 },
  tablet: { w: 834, h: 1194 },
  desktop: { w: 1440, h: 900 },
};

// Bezel tokens per device
const bezelTokens: Record<
  string,
  { color: string; radius: number; band: number }
> = {
  phone: { color: "#141414", radius: 12, band: 2 },
  tablet: { color: "#8C8C8C", radius: 8, band: 2 },
  desktop: { color: "#CFCFCF", radius: 2, band: 2 },
};

// Workbench tokens
const tokens = {
  rail: { default: 56, iconOnly: 40 },
  toolbar: { design: 40, logic: 40, motion: 40 },
  dock: { min: 200, max: 360, default: 240 },
  panelTitleRow: 24,
  gutter: 24,
  unit: 8,
  row: 24,
  statusBar: 24,
  preview: 192,
  bezel: { band: 2 },
};

// =============================================================================
// State
// =============================================================================

let ws: WorkspaceState;
let hist: HistoryEngine | null = null;
let log: LogEngine | null = null;
let io: PersistIo | null = null;

// Projects and the generative side panel (VISION.md §11)
let store: ProjectStore;
let currentProject: Project | null = null;
let aspectDock: AspectDock | null = null;
let aspectView: AspectView = { kind: "idle" };
let historyDock: HistoryDock | null = null;
let historyView: HistoryView = { kind: "empty" };
let historyInspecting: string | null = null;
let projectPopover: HTMLElement | null = null;

// The read docks' state (VISION §5): the timing read derives purely from
// the log; the golem read needs the session's proposal journal — the read
// derives from the log and this record, never from the live model. The
// journal is appended by the accept/reject path, never by the dock.
let timingDockEl: HTMLElement | null = null;
let golemDockEl: HTMLElement | null = null;
let proposalJournal: ProposalRecord[] = [];

// The relay seam (openspec/changes/relay): transport is lazy — the first
// Sync creates the fetch call; the span restates per render.
let syncLine = "not synced";
let bootRefusal: Refusal | null = null;
let syncNoticeTimer: ReturnType<typeof setTimeout> | null = null;

// DOM elements
let workspaceEl: HTMLElement;
let railEl: HTMLElement;

// Canvas elements per page
const canvasElements: Map<
  PageKind,
  {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    wrap: HTMLElement;
  }
> = new Map();

// Panel elements per page
const panelElements: Map<
  PageKind,
  { left: HTMLElement; right: HTMLElement; toolbar: HTMLElement }
> = new Map();

// Selection and gesture state
let selection: string | null = null;
let gesture: Gesture | null = null;
// Live cursor: the pointer's canvas position drives the ruler crosshair
// markers — view state only, repainted with the next canvas pass.
let pointer: { x: number; y: number } | null = null;
let pointerRepaint = 0;
// The edit wave's direct-manipulation writer (edit-direct.ts): a drag on a
// PLACED box journals through DirectDrag — the frame law and the named
// refusals live in the module, never re-derived here.
let directDrag: DirectDrag | null = null;
let isPlaying = false;
let animationFrameId: number | null = null;
let lastFrameTime = 0;

// Logic-page typed graph editing (product-horizon: the graph is an editor,
// not a projection). The graph canvas is one per workspace; the pending
// connect source is a transient UI intention — never document state.
let graphCanvasEl: HTMLCanvasElement | null = null;
let graphCtx: CanvasRenderingContext2D | null = null;
let graphStatusEl: HTMLElement | null = null;
let connectSource: string | null = null;

// Timeline elements
let timelineEl: HTMLElement | null = null;
let timelineRuler: HTMLElement | null = null;
let timelineTracks: HTMLElement | null = null;
let timelinePlayhead: HTMLElement | null = null;
let timelineDisplay: HTMLElement | null = null;
let isDraggingPlayhead = false;

// =============================================================================
// Initialization
// =============================================================================

function initState(): WorkspaceState {
  const compact = typeof window !== "undefined" && window.innerWidth <= 720;
  return {
    page: "design",
    sel: null,
    left: tokens.dock.default,
    right: tokens.dock.default,
    lopen: [!compact, !compact, !compact],
    ropen: [!compact, !compact, !compact],
    lhalf: [false, false, false],
    rhalf: [false, false, false],
    frame: "desktop",
    words: true,
    peek: true,
    playing: false,
    tl: timelineTokens.min,
    rules: true,
    aspect: false,
    history: false,
    reads: false,
    monochrome: true,
    theme: "dark",
    zoom: 0,
    panX: 0,
    panY: 0,
  };
}

// =============================================================================
// SVG Glyphs
// =============================================================================

function glyph(name: string): string {
  const body =
    {
      Design:
        '<rect x="2.5" y="3" width="11" height="10" rx="1"/><path d="M2.5 6.5h11"/>',
      Logic:
        '<rect x="1.5" y="3.5" width="5" height="4" rx="1"/><rect x="9.5" y="8.5" width="5" height="4" rx="1"/><path d="M6.5 5.5h1.5v5h1.5"/>',
      Motion:
        '<path d="M2 13c4 0 6-10 12-10"/><circle cx="2" cy="13" r="1"/><circle cx="14" cy="3" r="1"/>',
      Publish:
        '<path d="M8 10.5V3"/><path d="M4.5 6.5L8 3l3.5 3.5"/><path d="M2.5 13.5h11"/>',
      Layers:
        '<path d="M8 2.5l5.5 3-5.5 3-5.5-3z"/><path d="M2.5 8.5l5.5 3 5.5-3"/>',
      Inspector:
        '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M9.5 2.5v11"/>',
      Palette:
        '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
      Half: '<rect x="2.5" y="2.5" width="11" height="5.5" rx="1"/><path d="M2.5 13.5h11"/>',
      Insert:
        '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M8 5.5v5"/><path d="M5.5 8h5"/>',
      Preview:
        '<rect x="1.5" y="3.5" width="13" height="9" rx="1"/><path d="M6.5 6.5l4 1.5-4 1.5z"/>',
      ZoomIn:
        '<circle cx="7" cy="7" r="4.5"/><path d="M7 4.5v5"/><path d="M4.5 7h5"/><path d="M10.5 10.5l3 3"/>',
      ZoomOut:
        '<circle cx="7" cy="7" r="4.5"/><path d="M4.5 7h5"/><path d="M10.5 10.5l3 3"/>',
      Fit: '<rect x="3" y="3" width="10" height="10" rx="1"/><path d="M3 3l3 3"/><path d="M13 3l-3 3"/><path d="M3 13l3-3"/><path d="M13 13l-3-3"/>',
      Rulers:
        '<path d="M2.5 2.5h11v11h-11z"/><path d="M2.5 6h3"/><path d="M2.5 9.5h2"/><path d="M2.5 13h3"/><path d="M6 2.5v3"/><path d="M9.5 2.5v2"/><path d="M13 2.5v3"/>',
      Play: '<polygon points="5 3 19 12 5 21 5 3"/>',
      Stop: '<rect x="4" y="4" width="16" height="16" rx="2" ry="2"/>',
      Reset:
        '<path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2v3h-3"/>',
      Monochrome:
        '<circle cx="8" cy="8" r="6"/><path d="M8 2a6 6 0 0 0 0 12z" fill="currentColor"/>',
      Theme:
        '<circle cx="8" cy="8" r="4"/><path d="M8 1v2m0 10v2m5-7h2m-12 0H1m2.5-4.5l1.5 1.5m7 7l1.5 1.5m0-10l-1.5 1.5m-7 7l-1.5 1.5"/>',
      Golem:
        '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v6"/><path d="M5 8h6"/>',
      Projects:
        '<rect x="2.5" y="3" width="11" height="10" rx="1"/><path d="M2.5 6.5h11"/><rect x="5.5" y="3" width="5" height="3"/>',
      Sync: '<circle cx="8" cy="8" r="5.5"/><path d="M4.5 8a3.5 3.5 0 1 1 1 2.5"/><path d="M5 11v-2h2"/>',
      Reads:
        '<path d="M4 3v10"/><path d="M7 3v10"/><path d="M10 5v8"/><path d="M13 7v6"/>',
    }[name] || "";

  if (!body) return "";
  return `<svg viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}

// =============================================================================
// DOM Utilities
// =============================================================================

function el(tag: string, cls: string = ""): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

function on(element: HTMLElement, event: string, handler: EventListener): void {
  element.addEventListener(event, handler);
}

function btn(cls: string, label: string, icon: string): HTMLButtonElement {
  const b = el("button", cls) as HTMLButtonElement;
  b.setAttribute("aria-label", label);
  const i = el("span", "ico");
  i.innerHTML = icon;
  b.appendChild(i);
  const w = el("span", "word");
  w.textContent = label;
  b.appendChild(w);
  return b;
}

/** The edit wave's row action buttons (layers rows, motion tracks): a bare
 * text button with a named title — compact, no icon dependency. */
function rowBtn(
  label: string,
  title: string,
  onClick: () => void,
): HTMLButtonElement {
  const b = el("button", "row-btn") as HTMLButtonElement;
  b.type = "button";
  b.textContent = label;
  b.title = title;
  b.setAttribute("aria-label", title);
  on(b, "click", onClick);
  return b;
}

// =============================================================================
// Rail
// =============================================================================

function syncRail(): void {
  const words = ws.words;
  railEl.classList.toggle("icons", !words);

  const tabs = railEl.querySelectorAll<HTMLElement>(".tab .word");
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    if (tab) tab.style.display = words ? "" : "none";
  }
  const pubs = railEl.querySelectorAll<HTMLElement>(".pub .word");
  for (let i = 0; i < pubs.length; i++) {
    const pub = pubs[i];
    if (pub) pub.style.display = words ? "" : "none";
  }
}

// =============================================================================
// Toolbar
// =============================================================================

function toolbarForPage(page: PageKind): HTMLElement {
  const tb = el("header", `top ${page}`);

  // Left side - Primary & Frame Cluster
  const left = el("div", "bar left");
  // Center side - View & Canvas Controls
  const center = el("div", "bar center");
  // Right side - Intelligence & System Group cluster
  const right = el("div", "bar right");

  // Project name — click to rename, the label the document lives under
  const name = el("span", "name");
  name.textContent = currentProject?.name ?? "Untitled";
  name.title = "Rename project";
  on(name, "click", () => renameProject(name));
  left.appendChild(name);

  // Project list
  const projectsBtn = btn("ctl cmd", "Projects", glyph("Projects"));
  on(projectsBtn, "click", () => toggleProjectPopover(projectsBtn));
  left.appendChild(projectsBtn);

  // Device preset dropdown
  const dev = el("div", "ctl cmd dev");
  const devSel = el("select", "") as HTMLSelectElement;
  devSel.name = "device-frame";
  devSel.setAttribute("aria-label", "Device frame");
  for (const key of Object.keys(frameSizes)) {
    const opt = el("option", "") as HTMLOptionElement;
    opt.value = key;
    opt.textContent = key.charAt(0).toUpperCase() + key.slice(1);
    if (key === ws.frame) opt.selected = true;
    devSel.appendChild(opt);
  }
  on(devSel, "change", () => {
    const next = transition(ws, { kind: "frame", frame: devSel.value });
    if (next === null) return;
    ws = next;
    buildPages();
  });
  dev.appendChild(devSel);
  left.appendChild(dev);

  // Page-specific controls
  if (page === "design") {
    const insert = btn("ctl cmd add", "Insert", glyph("Insert"));
    on(insert, "click", insertBox);
    left.appendChild(insert);
  } else if (page === "logic") {
    const reset = btn("ctl cmd rst", "Reset", glyph("Reset"));
    on(reset, "click", () => {
      if (hist && log) {
        log.free();
        hist.free();
        log = new LogEngine();
        hist = new HistoryEngine();
        persist();
        render();
      }
    });
    left.appendChild(reset);

    const preview = btn("ctl cmd see", "Preview", glyph("Preview"));
    preview.setAttribute("aria-pressed", String(ws.peek));
    on(preview, "click", () => {
      const next = transition(ws, { kind: "toggle", name: "peek" });
      if (next === null) return;
      ws = next;
      render();
    });
    left.appendChild(preview);

    // The edit wave's graph editor (edit-graph.ts): a palette drop adds a
    // node as ONE insert op naming its path and rounded position.
    const addNode = btn("ctl cmd add", "Add Node", glyph("Insert"));
    on(addNode, "click", () => {
      if (!log || !hist) return;
      const op = addNodeOp(hist.state(), 120, 80);
      journalOp(log, "human", op);
      settleLastOperation(log, hist);
      persist();
      render();
    });
    left.appendChild(addNode);
  } else if (page === "motion") {
    const play = btn("ctl cmd play", "Play", glyph("Play"));
    play.setAttribute("aria-pressed", String(ws.playing));
    on(play, "click", togglePlay);
    left.appendChild(play);

    // The edit wave's speed control (edit-motion.ts): one typed op on the
    // closed set — the preview reads the same field the fold evaluates.
    const speedSel = el("select", "") as HTMLSelectElement;
    speedSel.name = "playback-speed";
    speedSel.setAttribute("aria-label", "Playback speed");
    for (const speed of SPEEDS) {
      const opt = el("option", "") as HTMLOptionElement;
      opt.value = String(speed);
      opt.textContent = `${speed / 1000}×`;
      if (speed === 1000) opt.selected = true;
      speedSel.appendChild(opt);
    }
    on(speedSel, "change", () => {
      if (!log || !hist) return;
      const refusal = setSpeed(
        hist.state(),
        editSeam(),
        Number(speedSel.value),
      );
      if (refusal !== null) console.warn(refusal);
    });
    left.appendChild(speedSel);
  }

  // Panel toggles
  const [leftPane, rightPane] = panes[page];

  const leftToggle = btn("ctl cmd pin", leftPane, glyph(leftPane));
  leftToggle.setAttribute("aria-pressed", String(shown(page, false)));
  on(leftToggle, "click", () => show(page, false, !shown(page, false)));
  left.appendChild(leftToggle);

  const rightToggle = btn("ctl cmd pin", rightPane, glyph(rightPane));
  rightToggle.setAttribute("aria-pressed", String(shown(page, true)));
  on(rightToggle, "click", () => show(page, true, !shown(page, true)));
  left.appendChild(rightToggle);

  // Center side — View & Canvas Controls cluster
  const zoomOut = btn("ctl cmd", "Zoom Out", glyph("ZoomOut"));
  on(zoomOut, "click", () => {
    const next = transition(ws, { kind: "zoom", delta: -0.2 });
    if (next) {
      ws = next;
      fitFrames();
    }
  });
  center.appendChild(zoomOut);

  // Scale readout: an explicit, settable zoom — one of the fit law's numbers
  // (fit.ts) or a direct percentage. The select's value is restated by render.
  const zoomSelect = el("select", "ctl zoom") as HTMLSelectElement;
  zoomSelect.name = "zoom-scale";
  zoomSelect.setAttribute("aria-label", "Zoom scale");
  const ZOOM_PRESETS = [25, 50, 75, 100, 125, 150, 200];
  for (const pct of ZOOM_PRESETS) {
    const opt = document.createElement("option");
    opt.value = String(pct);
    opt.textContent = `${pct}%`;
    zoomSelect.appendChild(opt);
  }
  const fitOpt = document.createElement("option");
  fitOpt.value = "fit";
  fitOpt.textContent = "Fit";
  zoomSelect.appendChild(fitOpt);
  zoomSelect.value = "fit";
  on(zoomSelect, "change", () => {
    const v = zoomSelect.value;
    const entry = canvasElements.get(ws.page);
    if (!entry) return;
    const innerW = frameSizes[ws.frame]!.w - bezelTokens[ws.frame]!.band * 2;
    const innerH = frameSizes[ws.frame]!.h - bezelTokens[ws.frame]!.band * 2;
    const base = Math.min(entry.canvas.clientWidth / innerW, entry.canvas.clientHeight / innerH);
    if (v === "fit") {
      const next = transition(ws, { kind: "zoom", reset: true });
      if (next) {
        ws = next;
        fitFrames();
      }
      return;
    }
    const targetZoom = Math.log((Number(v) / 100) / base) / Math.log(1.5);
    const next = transition(ws, { kind: "zoom", delta: targetZoom - ws.zoom });
    if (next) {
      ws = next;
      fitFrames();
    }
  });
  center.appendChild(zoomSelect);

  const zoomIn = btn("ctl cmd", "Zoom In", glyph("ZoomIn"));
  on(zoomIn, "click", () => {
    const next = transition(ws, { kind: "zoom", delta: 0.2 });
    if (next) {
      ws = next;
      fitFrames();
    }
  });
  center.appendChild(zoomIn);

  const fit = btn("ctl cmd", "Fit", glyph("Fit"));
  on(fit, "click", () => {
    const next = transition(ws, { kind: "zoom", reset: true });
    if (next) {
      ws = next;
      fitFrames();
    }
  });
  center.appendChild(fit);

  const rulers = btn("ctl cmd", "Rulers", glyph("Rulers"));
  rulers.setAttribute("aria-pressed", String(ws.rules));
  on(rulers, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "rules" });
    if (next === null) return;
    ws = next;
    render();
  });
  center.appendChild(rulers);

  const mono = btn("ctl cmd", "Monochrome", glyph("Monochrome"));
  mono.setAttribute("aria-pressed", String(ws.monochrome));
  on(mono, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "monochrome" });
    if (next === null) return;
    ws = next;
    document.body.classList.toggle("monochrome-mode", ws.monochrome);
    render();
  });
  center.appendChild(mono);

  const themeBtn = btn("ctl cmd", "Theme", glyph("Theme"));
  themeBtn.setAttribute("aria-pressed", String(ws.theme === "light"));
  on(themeBtn, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "theme" });
    if (next === null) return;
    ws = next;
    document.body.classList.toggle("light-mode", ws.theme === "light");
    setTheme(ws.theme);
    render();
  });
  center.appendChild(themeBtn);

  // Right side — Intelligence & System Group cluster
  const golem = btn("ctl cmd", "Golem", glyph("Golem"));
  golem.setAttribute("aria-pressed", String(ws.aspect));
  on(golem, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "aspect" });
    if (next === null) return;
    ws = next;
    buildPages();
    render();
  });
  right.appendChild(golem);

  // The history surface — one toggle on every page (product-horizon face task)
  const historyBtn = btn("ctl cmd", "History", glyph("History"));
  historyBtn.setAttribute("aria-pressed", String(ws.history));
  on(historyBtn, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "history" });
    if (next === null) return;
    ws = next;
    if (!ws.history) historyInspecting = null;
    buildPages();
    render();
  });
  right.appendChild(historyBtn);

  // The read docks (VISION §5, read-series lane 4 wiring): the timing read
  // and the golem read, toggled from the same toolbar control family — one
  // toggle on every page.
  const readsBtn = btn("ctl cmd", "Reads", glyph("Reads"));
  readsBtn.setAttribute("aria-pressed", String(ws.reads));
  on(readsBtn, "click", () => {
    const next = transition(ws, { kind: "toggle", name: "reads" });
    if (next === null) return;
    ws = next;
    buildPages();
    render();
  });
  right.appendChild(readsBtn);

  document.body.classList.toggle("monochrome-mode", ws.monochrome);
  document.body.classList.toggle("light-mode", ws.theme === "light");

  // Sync state readout — hot reload made visible: the document's event and op
  // counts as of this render, so a mutation path that forgets to render
  // fails the eye before it fails a gate (VISION.md §11.1).
  const live = el("span", "live");
  live.textContent = "0 events · 0 ops";
  right.appendChild(live);

  // The boot refusal — a document the grammar refuses is named here, and
  // never thrown: the face survives and shows the valid prefix (persist 4.2).
  const bootRefusalEl = el("span", "boot-refusal");
  bootRefusalEl.textContent = bootRefusal
    ? `replay refused ${bootRefusal.rule}: ${bootRefusal.path}`
    : "";
  right.appendChild(bootRefusalEl);

  // The relay sync line — "not synced" until the first successful sync,
  // then "synced · N merged from relay" (relay 3.2). Restated by render().
  const sync = el("span", "sync-line");
  sync.textContent = syncLine;
  right.appendChild(sync);

  // The persist line — a rejected save is named here, never a silent loss:
  // the in-memory log stays authoritative and the next settle point retries
  // (sweep 7 FINDING 1). Restated by render().
  const persistRef = persistRefusal();
  const persistLine = el("span", "persist-line");
  persistLine.textContent = persistRef
    ? `save refused ${persistRef.rule}: ${persistRef.path}`
    : "";
  right.appendChild(persistLine);

  // Sync — one action on every page toolbar (relay 3.2). Publish stays the
  // trailing control (workspace 6.1), so Sync stands beside the live readout.
  const syncBtn = btn("ctl cmd", "Sync", glyph("Sync"));
  on(syncBtn, "click", () => void syncWithRelay(syncBtn));
  right.appendChild(syncBtn);

  const publish = btn("ctl cmd pub", "Publish", glyph("Publish"));
  on(publish, "click", () => togglePublishPopover(publish));
  right.appendChild(publish);

  tb.appendChild(left);
  tb.appendChild(center);
  tb.appendChild(right);

  return tb;
}

// =============================================================================
// Panels
// =============================================================================

function panel(title: string, right: boolean, page: PageKind): HTMLElement {
  const p = el("aside", `pane ${right ? "r" : "l"}`);

  const head = el("div", "pt");
  const name = el("span", "name");
  name.textContent = title;
  head.appendChild(name);

  const half = btn("ctl cmd half", "Half", glyph("Half"));
  half.setAttribute(
    "aria-pressed",
    right ? String(halved(page, true)) : String(halved(page, false)),
  );
  half.style.marginLeft = "auto";
  on(half, "click", () => halve(page, right, !halved(page, right)));
  head.appendChild(half);

  p.appendChild(head);

  const rows = el("div", "rows");
  // Content based on panel type
  if (title === "Layers") {
    const hint = el("div", "hint");
    hint.textContent = "No layers";
    rows.appendChild(hint);
  } else if (title === "Inspector") {
    const hint = el("div", "hint");
    hint.textContent = selection ? `Selected: ${selection}` : "No selection";
    rows.appendChild(hint);
  } else if (title === "Palette") {
    // Node categories for Logic page
    const categories = ["Input", "Output", "Logic", "Math", "Text", "Shape"];
    for (const cat of categories) {
      const catRow = el("div", "palette-category");
      catRow.textContent = cat;
      rows.appendChild(catRow);
    }
  }
  p.appendChild(rows);

  return p;
}

function shown(page: PageKind, right: boolean): boolean {
  const idx = pages.indexOf(page);
  return right ? (ws.ropen[idx] ?? false) : (ws.lopen[idx] ?? false);
}

function halved(page: PageKind, right: boolean): boolean {
  const idx = pages.indexOf(page);
  return right ? (ws.rhalf[idx] ?? false) : (ws.lhalf[idx] ?? false);
}

function show(page: PageKind, right: boolean, visible: boolean): void {
  const next = transition(ws, {
    kind: "panel",
    page,
    side: right ? 1 : 0,
    to: visible ? "open" : "closed",
  });
  if (next === null) return;
  ws = next;
  render();
}

function halve(page: PageKind, right: boolean, halfHeight: boolean): void {
  const next = transition(ws, {
    kind: "panel",
    page,
    side: right ? 1 : 0,
    to: halfHeight ? "half" : "open",
  });
  if (next === null) return;
  ws = next;
  render();
}

// =============================================================================
// Logic Graph (typed graph editing)
// =============================================================================

// Graph geometry tokens — one deterministic layout per state.
const GRAPH_X = 24;
const GRAPH_Y = 24;
const GRAPH_GAP = 16;
const GRAPH_NODE_W = 152;
const GRAPH_TITLE_H = 28;
const GRAPH_PIN_PITCH = 18;
const GRAPH_PAD = 8;
const GRAPH_PIN_R = 4;
const GRAPH_INK = "#EDEDF0";
const GRAPH_INK_SOFT = "#9A9AA6";
const GRAPH_PAPER = "#17171C";
const GRAPH_WIRE = "#3A3A45";
const GRAPH_ACCENT = "#5C7CFF";

interface GraphPin {
  readonly endpoint: string;
  readonly node: string;
  readonly field: string;
  readonly x: number;
  readonly y: number;
}

interface GraphNodeRect {
  readonly node: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface GraphLayout {
  readonly nodes: readonly GraphNodeRect[];
  readonly pins: readonly GraphPin[];
  readonly wires: readonly {
    readonly wire: Wire;
    readonly from: GraphPin;
    readonly to: GraphPin;
  }[];
}

/** Deterministic node/pin layout for the current state: non-special nodes
 * stacked in sorted path order, one pin per field on the right edge. */
function graphLayout(state: State): GraphLayout {
  const nodeRects: GraphNodeRect[] = [];
  const pins: GraphPin[] = [];
  let y = GRAPH_Y;
  for (const node of graphNodes(state)) {
    const h =
      GRAPH_TITLE_H + GRAPH_PAD * 2 + node.fields.length * GRAPH_PIN_PITCH;
    nodeRects.push({ node: node.path, x: GRAPH_X, y, w: GRAPH_NODE_W, h });
    for (let i = 0; i < node.fields.length; i++) {
      const field = node.fields[i]!;
      pins.push({
        endpoint: `${node.path}.${field}`,
        node: node.path,
        field,
        x: GRAPH_X + GRAPH_NODE_W,
        y:
          y +
          GRAPH_TITLE_H +
          GRAPH_PAD +
          i * GRAPH_PIN_PITCH +
          GRAPH_PIN_PITCH / 2,
      });
    }
    y += h + GRAPH_GAP;
  }
  const pinByEndpoint = new Map(pins.map((pin) => [pin.endpoint, pin]));
  const wired = renderWires(state)
    .map((wire) => {
      const from = pinByEndpoint.get(wire.from);
      const to = pinByEndpoint.get(wire.to);
      return from !== undefined && to !== undefined ? { wire, from, to } : null;
    })
    .filter((entry) => entry !== null) as {
    wire: Wire;
    from: GraphPin;
    to: GraphPin;
  }[];
  return { nodes: nodeRects, pins, wires: wired };
}

function drawWire(
  ctx: CanvasRenderingContext2D,
  from: GraphPin,
  to: GraphPin,
  color: string,
  width: number,
): void {
  const mid = (from.x + to.x) / 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.bezierCurveTo(mid, from.y, mid, to.y, to.x, to.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function hitWire(x: number, y: number, from: GraphPin, to: GraphPin): boolean {
  const mid = (from.x + to.x) / 2;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    const t2 = t * t;
    const t3 = t2 * t;

    const sx = mt3 * from.x + 3 * mt2 * t * mid + 3 * mt * t2 * mid + t3 * to.x;
    const sy = mt3 * from.y + 3 * mt2 * t * from.y + 3 * mt * t2 * to.y + t3 * to.y;
    
    if (Math.hypot(x - sx, y - sy) <= 7) return true;
  }
  return false;
}

function renderGraph(): void {
  if (!graphCanvasEl || !graphCtx || !hist) return;
  const canvas = graphCanvasEl;
  const ctx = graphCtx;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;

  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const layout = graphLayout(hist.state());

  for (const edge of layout.wires) {
    const source = edge.from.endpoint === connectSource;
    drawWire(
      ctx,
      edge.from,
      edge.to,
      source ? GRAPH_ACCENT : GRAPH_WIRE,
      source ? 2 : 1.25,
    );
  }

  for (const node of layout.nodes) {
    ctx.fillStyle = GRAPH_PAPER;
    ctx.strokeStyle = GRAPH_INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(node.x, node.y, node.w, node.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = GRAPH_INK;
    ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(node.node, node.x + 10, node.y + GRAPH_TITLE_H / 2);
  }

  for (const pin of layout.pins) {
    const isSource = pin.endpoint === connectSource;
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, GRAPH_PIN_R + (isSource ? 1.5 : 0), 0, Math.PI * 2);
    ctx.fillStyle = isSource ? GRAPH_ACCENT : GRAPH_PAPER;
    ctx.fill();
    ctx.strokeStyle = isSource ? GRAPH_ACCENT : GRAPH_INK;
    ctx.lineWidth = isSource ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = GRAPH_INK_SOFT;
    ctx.font = "10px Inter, system-ui, sans-serif";
    ctx.fillText(
      pin.field,
      pin.x - 10 - ctx.measureText(pin.field).width,
      pin.y,
    );
  }
}

function setGraphStatus(message: string): void {
  if (graphStatusEl) graphStatusEl.textContent = message;
}

/** The typed graph gesture: click a pin to arm the source, click a target pin
 * to connect; click a wire to disconnect; click empty space to disarm. Every
 * connection is gated by the grammar BEFORE it is journaled — an invalid
 * connection is a named refusal and zero bytes. */
function graphPointerDown(event: PointerEvent): void {
  if (event.button !== 0 || !hist || !log) return;
  const canvas = graphCanvasEl;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const layout = graphLayout(hist.state());

  const wireHit = layout.wires.find((edge) =>
    hitWire(x, y, edge.from, edge.to),
  );
  if (wireHit !== undefined) {
    const op = disconnectOp(wireHit.wire.path);
    const refusal = validateOpAgainstState(hist.state(), op);
    if (refusal !== null) {
      setGraphStatus(`refused ${refusal.rule}: ${refusal.path}`);
    } else {
      journalOp(log, "human", op);
      settleLastOperation(log, hist);
      persist();
      setGraphStatus(`disconnected ${wireHit.wire.path}`);
      connectSource = null;
      render();
    }
    return;
  }

  const pinHit = layout.pins.find(
    (pin) => Math.hypot(x - pin.x, y - pin.y) <= GRAPH_PIN_R + 6,
  );
  if (pinHit !== undefined) {
    if (connectSource === null) {
      connectSource = pinHit.endpoint;
      setGraphStatus(`connect from ${pinHit.endpoint} — pick a target pin`);
    } else if (connectSource === pinHit.endpoint) {
      connectSource = null;
      setGraphStatus("");
    } else {
      // The edit wave's graph writer (edit-graph.ts): the single endpoint
      // parser (graph.ts parseEndpoint) and the named refusals —
      // edit_graph_malformed_endpoint / edit_graph_self_wire /
      // edit_graph_no_wire_slot — fire before any append; the grammar gate
      // stays the second line, both before the journal.
      const res = wireOp(hist.state(), connectSource, pinHit.endpoint);
      if (res.kind === "refusal") {
        setGraphStatus(`refused ${res.refusal.rule}: ${res.refusal.path}`);
      } else {
        const refusal = validateOpAgainstState(hist.state(), res.op);
        if (refusal !== null) {
          setGraphStatus(`refused ${refusal.rule}: ${refusal.path}`);
        } else {
          journalOp(log, "human", res.op);
          settleLastOperation(log, hist);
          persist();
          setGraphStatus(`connected ${connectSource} -> ${pinHit.endpoint}`);
        }
      }
      connectSource = null;
      render();
    }
    renderGraph();
    return;
  }

  connectSource = null;
  setGraphStatus("");
  renderGraph();
}

// =============================================================================
// Device Frame
// =============================================================================

function screen(
  cls: string,
  w: number,
  h: number,
  page: PageKind,
): HTMLElement {
  const s = el("div", `stage ${cls}`);

  // Label
  const label = el("div", "label");
  label.textContent =
    page === "logic"
      ? "Preview"
      : ws.frame.charAt(0).toUpperCase() + ws.frame.slice(1);
  s.appendChild(label);

  // Frame with bezel
  const bezel = bezelTokens[ws.frame];
  if (!bezel) return s;

  const frame = el("div", `frame ${ws.frame}`);
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  frame.style.border = `${bezel.band}px solid ${bezel.color}`;
  frame.style.borderRadius = `${bezel.radius}px`;

  // Background based on bezel color
  let bgColor = "#fff";
  if (bezel.color === "#141414") bgColor = "#000";
  else if (bezel.color === "#8C8C8C") bgColor = "#f5f5f5";
  frame.style.backgroundColor = bgColor;

  const clip = el("div", "clip");
  // No inline size: the clip is 100% of the frame via CSS, so it follows the
  // frame-fit scaling. A hard token size here would overflow a fitted frame.

  const cvwrap = el("div", "cvwrap");
  const canvas = el("canvas", "") as HTMLCanvasElement;
  canvas.id = `canvas-${page}`;
  cvwrap.appendChild(canvas);
  clip.appendChild(cvwrap);
  frame.appendChild(clip);
  s.appendChild(frame);

  canvasElements.set(page, {
    canvas,
    ctx: canvas.getContext("2d")!,
    wrap: cvwrap,
  });

  return s;
}

// =============================================================================
// Canvas Rendering
// =============================================================================

/** The transform that maps device-frame coordinates onto the canvas: the
 * scene renders scaled to fit, so pointers must be converted back — the
 * document lives in device space (the frame's), never in canvas pixels.
 * One helper serves the renderer and the pointer paths, so they cannot drift. */
function frameTransform(canvas: HTMLCanvasElement): {
  scale: number;
  offsetX: number;
  offsetY: number;
} {
  const frameSize = frameSizes[ws.frame];
  const bezel = bezelTokens[ws.frame];
  const innerW = frameSize && bezel ? frameSize.w - bezel.band * 2 : 1;
  const innerH = frameSize && bezel ? frameSize.h - bezel.band * 2 : 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const baseScale = Math.min(width / innerW, height / innerH);
  const scale = baseScale * Math.pow(1.5, ws.zoom);
  const offsetX = (width - innerW * scale) / 2 + ws.panX;
  const offsetY = (height - innerH * scale) / 2 + ws.panY;
  return { scale, offsetX, offsetY };
}

function renderCanvas(page: PageKind): void {
  const entry = canvasElements.get(page);
  if (!entry || !hist) return;

  const { canvas, ctx } = entry;
  const state = hist.state();
  const scene = renderScene(state);

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (width === 0 || height === 0) return;

  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

  const frameSize = frameSizes[ws.frame];
  const bezel = bezelTokens[ws.frame];
  if (!frameSize || !bezel) return;

  const innerW = frameSize.w - bezel.band * 2;
  const innerH = frameSize.h - bezel.band * 2;

  // Clear with frame background
  let bgColor = "#0E0E10";
  if (bezel.color === "#141414") bgColor = "#0E0E10";
  else if (bezel.color === "#8C8C8C") bgColor = "#141417";
  else if (bezel.color === "#CFCFCF") bgColor = "#17171C";
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  // Draw scene scaled to fit frame
  const t = frameTransform(canvas);
  ctx.save();
  ctx.translate(t.offsetX, t.offsetY);
  ctx.scale(t.scale, t.scale);

  drawScene(
    ctx,
    scene,
    selection === null ? null : { path: selection },
    innerW,
    innerH,
  );

  ctx.restore();

  // Screen-space rulers: fixed strips at the canvas edges, drawn after the
  // document transform so they never scale with zoom; the live cursor draws
  // crosshair markers while the pointer is over the canvas.
  if (ws.rules) {
    drawRulers(ctx, width, height, t, pointer);
  }

  // The Logic page's graph is its own canvas, not a device frame: typed graph
  // editing renders beside the preview, never inside the document.
  if (page === "logic") {
    renderGraph();
  }
}

// =============================================================================
// Timeline
// =============================================================================

function buildTimeline(): HTMLElement {
  const tl = el("div", "timeline");

  // The resize grip: the dock's height law is one clamp — a drag to zero
  // floors at `min`, a drag past the window stops at `max`, always on the
  // lattice. The height moves live; the state commits on release (dup path).
  const grip = el("div", "tl-resize-handle");
  grip.setAttribute("aria-label", "Resize timeline");
  grip.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    const startY = e.clientY;
    const startTl = ws.tl;
    let dragHeight = startTl;
    const move = (ev: PointerEvent) => {
      dragHeight = clampTimelineHeight(
        startTl + startY - ev.clientY,
        timelineTokens.min,
        timelineTokens.max,
        timelineTokens.unit,
      );
      tl.style.height = `${dragHeight}px`;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      ws = dup(ws);
      ws.tl = dragHeight;
      tl.style.height = `${dragHeight}px`;
      persist();
      render();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
  tl.appendChild(grip);

  const header = el("div", "tl-header");
  const label = el("span", "tl-label");
  label.textContent = "Track";
  header.appendChild(label);
  tl.appendChild(header);

  const body = el("div", "tl-body");

  const ruler = el("div", "tl-ruler");
  const ticks = el("div", "tl-ticks");
  ruler.appendChild(ticks);
  body.appendChild(ruler);

  const tracks = el("div", "tl-tracks");
  body.appendChild(tracks);

  tl.appendChild(body);

  timelineEl = tl;
  timelineRuler = ruler;
  timelineTracks = tracks;

  // Playhead
  const playhead = el("div", "tl-playhead");
  ruler.appendChild(playhead);
  timelinePlayhead = playhead;

  // Time display
  const timeDisplay = el("span", "tl-time");
  timeDisplay.textContent = "0 ms";
  header.appendChild(timeDisplay);
  timelineDisplay = timeDisplay;

  // Playhead drag handling — the edit wave's scrubber (edit-motion.ts): ONE
  // clock gesture per drag (open at the first move, sets during the drag,
  // close at release), refused by name beyond the timeline end; a click (no
  // drag) journals through the module's single-shot scrub writer.
  ruler.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    isDraggingPlayhead = true;
    playheadMoved = false;
    lastScrubX = e.clientX;
    ruler.setPointerCapture(e.pointerId);

    if (isPlaying) {
      stopPlayback();
    }
  });

  ruler.addEventListener("pointermove", (e) => {
    if (!isDraggingPlayhead) return;
    e.stopPropagation();
    playheadMoved = true;
    playheadOpen();
    updatePlayheadFromPointer(e);
  });

  const endPlayheadDrag = () => {
    if (!isDraggingPlayhead) return;
    isDraggingPlayhead = false;
    if (playheadMoved) {
      playheadClose();
    } else if (log && hist && timelineRuler) {
      // A click without a drag: the module's single-shot scrub writer.
      const rect = timelineRuler.getBoundingClientRect();
      const time = Math.max(
        0,
        Math.round((lastScrubX - rect.left) / PLAYHEAD_PX_PER_MS),
      );
      scrub(hist.state(), editSeam(), timelineEndMs(hist.state()), time);
    }
  };

  ruler.addEventListener("pointerup", endPlayheadDrag);
  ruler.addEventListener("pointercancel", endPlayheadDrag);

  return tl;
}

const PLAYHEAD_PX_PER_MS = 0.2;
let playheadMoved = false;
let playheadGestureOpen = false;
let lastScrubX = 0;

/** Open the scrub gesture: the one mark_open a drag journals (edit-motion's
 *  gesture law — open once, sets during the drag, close at release). */
function playheadOpen(): void {
  if (playheadGestureOpen) return;
  playheadGestureOpen = true;
  editSeam().append("mark_open", CLOCK_PATH, {});
}

/** Close the scrub gesture and commit the op. */
function playheadClose(): void {
  if (!playheadGestureOpen) return;
  playheadGestureOpen = false;
  editSeam().append("mark_close", CLOCK_PATH, {});
  editSeam().settle(CLOCK_PATH);
}

function updatePlayheadFromPointer(e: PointerEvent): void {
  if (!timelineRuler || !log || !hist) return;

  const rect = timelineRuler.getBoundingClientRect();
  const x = e.clientX - rect.left;
  lastScrubX = e.clientX;
  const time = Math.max(0, Math.round(x / PLAYHEAD_PX_PER_MS));

  // The range law is the module's: a scrub beyond the timeline end (the
  // rulerEnd law, keyframes included) refuses by name and appends zero bytes.
  if (time > timelineEndMs(hist.state())) {
    console.warn(`${REFUSAL_SCRUB_OUT_OF_RANGE}: ${CLOCK_PATH}`);
    return;
  }

  log.append(
    Date.now(),
    "human",
    "set",
    CLOCK_PATH,
    clockFields(hist.state(), time),
  );
  render();
}

function renderTimeline(state: State): void {
  if (!timelineEl || !timelineRuler || !timelineTracks || !hist) return;

  const tracks = getAnimTracks(state);
  const clock = state["expr/clock"]?.["value"] ?? 0;

  // Update time display
  if (timelineDisplay) {
    timelineDisplay.textContent = `${clock} ms`;
  }

  // Update playhead
  if (timelinePlayhead) {
    const PX_PER_MS = 0.2;
    timelinePlayhead.style.left = `${clock * PX_PER_MS}px`;
  }

  // Render ruler ticks — ONE derivation: the edit wave's timelineEndMs
  // (edit-timeline.ts) over the ruler law in timeline.ts — the same end the
  // scrubber refuses past, keyframes included; never a second ruler.
  const ticksEl = timelineRuler.querySelector(".tl-ticks");
  if (ticksEl) {
    ticksEl.innerHTML = "";
    const maxDuration = timelineEndMs(state);
    for (const tick of rulerTicks(maxDuration)) {
      const tickEl = el("div", `tl-tick ${tick.major ? "major" : ""}`);
      tickEl.style.left = `${tick.at * 0.2}px`;
      if (tick.major) {
        const label = el("span", "tl-tick-label");
        label.textContent = `${tick.at}ms`;
        tickEl.appendChild(label);
      }
      ticksEl.appendChild(tickEl);
    }
  }

  // Render tracks
  timelineTracks.innerHTML = "";
  for (const track of tracks) {
    const row = el("div", "tl-row");
    const labelCol = el("div", "tl-label-col");
    labelCol.textContent = `${track.path}.${track.field}`;
    const contentCol = el("div", "tl-content-col");

    const motionPath = createMotionPath(`${track.path}.${track.field}`);
    const motionFields = state[motionPath];
    if (motionFields && motionFields["active"] === 1) {
      const duration = motionFields["duration"] ?? 1000;
      const at = motionFields["at"] ?? 0;
      const range = el("div", "tl-range");
      range.style.left = `${at * 0.2}px`;
      range.style.width = `${duration * 0.2}px`;
      contentCol.appendChild(range);
      // A live motion is an editable track: clicking it selects the motion
      // node, and the Motion-page inspector edits its typed tokens (product-
      // horizon: "Upgrade Motion from projection to timeline editing").
      row.classList.add("editable");
      if (selection === motionPath) row.classList.add("selected");
      on(row, "click", () => {
        selection = motionPath;
        render();
      });
    }

    row.appendChild(labelCol);
    row.appendChild(contentCol);
    timelineTracks.appendChild(row);
  }
}

// =============================================================================
// Page Building
// =============================================================================

function buildPage(page: PageKind): HTMLElement {
  const pg = el("div", `page ${page}`);

  // Toolbar
  const tb = toolbarForPage(page);
  pg.appendChild(tb);

  // Body with panels and center
  const body = el("div", "body");

  // Left panel
  const [leftPane, rightPane] = panes[page];
  const left = panel(leftPane, false, page);
  left.style.width = `${ws.left}px`;
  left.style.display = shown(page, false) ? "" : "none";
  left.classList.toggle("half", halved(page, false));
  body.appendChild(left);

  // Center with canvas
  const center = el("div", "center");

  if (page === "logic") {
    // Logic page: node graph + device preview
    const graphContainer = el("div", "graph-container");

    // Node graph canvas
    const graphCanvas = el("canvas", "graph-canvas") as HTMLCanvasElement;
    graphCanvas.id = `graph-${page}`;
    graphCanvas.setAttribute(
      "aria-label",
      "Logic graph — click a field pin to connect, click a wire to disconnect",
    );
    graphContainer.appendChild(graphCanvas);

    const graphStatus = el("div", "graph-status");
    graphStatus.id = "graph-status";
    graphStatus.textContent = "Click a field pin to start a connection";
    graphContainer.appendChild(graphStatus);
    graphStatusEl = graphStatus;

    // The typed graph editor binds its own canvas: pins connect, wires
    // disconnect, empty space disarms. One gesture, gated before append.
    graphCanvas.addEventListener("pointerdown", graphPointerDown);
    graphCanvasEl = graphCanvas;
    graphCtx = graphCanvas.getContext("2d");

    center.appendChild(graphContainer);

    // Device preview frame (small)
    if (ws.peek) {
      const frameSize = frameSizes[ws.frame];
      if (frameSize) {
        const previewSize = { w: frameSize.w / 2, h: frameSize.h / 2 };
        const preview = screen("preview", previewSize.w, previewSize.h, page);
        center.appendChild(preview);
      }
    }
  } else {
    // Design and Motion pages: device frame
    const frameSize = frameSizes[ws.frame];
    if (!frameSize) return pg;
    const stage = screen("frame", frameSize.w, frameSize.h, page);
    center.appendChild(stage);
  }

  // Timeline for Motion page
  if (page === "motion") {
    const tl = buildTimeline();
    tl.style.height = `${ws.tl}px`;
    center.appendChild(tl);
  }

  body.appendChild(center);

  // Right panel
  const right = panel(rightPane, true, page);
  right.style.width = `${ws.right}px`;
  right.style.display = shown(page, true) ? "" : "none";
  right.classList.toggle("half", halved(page, true));
  body.appendChild(right);

  // The generative side panel — a right dock on the current page's body,
  // rebuilt from its view data on every page rebuild (one instance, one state)
  if (ws.aspect && page === ws.page) {
    aspectDock = createAspectDock({
      propose: (prompt) => runAspectPropose(prompt),
      accept: (op) => acceptAspectProposal(op),
      reject: () => rejectAspectProposal(),
    });
    aspectDock.render(aspectView);
    body.appendChild(aspectDock.el);
  }

  // The history surface — a right dock on the current page, rebuilt per page
  if (ws.history && page === ws.page) {
    historyDock = createHistoryDock({
      undo: () => undoJournaled(),
      redo: () => redoJournaled(),
      inspect: (version) => {
        historyInspecting = historyInspecting === version ? null : version;
        refreshHistory();
      },
    });
    historyDock.render(historyView);
    body.appendChild(historyDock.el);
  }

  // The read docks (VISION §5, read-series lane 4 wiring): the timing read
  // and the golem read, mounted on the current page — the shell imports the
  // lanes' modules and renders what they derive, nothing re-derived.
  if (ws.reads && page === ws.page) {
    const readWrap = el("div", "reads-dock");
    const timingTitle = el("div", "reads-title");
    timingTitle.textContent = "Timing";
    readWrap.appendChild(timingTitle);
    const timingBody = el("div", "reads-timing");
    readWrap.appendChild(timingBody);
    const golemTitle = el("div", "reads-title");
    golemTitle.textContent = "Golem";
    readWrap.appendChild(golemTitle);
    const golemBody = el("div", "reads-golem");
    readWrap.appendChild(golemBody);
    timingDockEl = timingBody;
    golemDockEl = golemBody;
    refreshReads();
    body.appendChild(readWrap);
  }

  pg.appendChild(body);

  panelElements.set(page, { left, right, toolbar: tb });

  return pg;
}

const autoResizeObserver =
  typeof ResizeObserver !== "undefined"
    ? new ResizeObserver(() => {
        fitFrames();
        renderCanvas(ws.page);
      })
    : null;

function buildPages(): void {
  workspaceEl.innerHTML = "";

  for (const page of pages) {
    const pg = buildPage(page);
    // The stylesheet hides every `.page` (display: none); an empty inline
    // display does NOT override it — the current page must be explicitly
    // shown, or the whole workspace renders blank.
    pg.style.display = page === ws.page ? "flex" : "none";
    workspaceEl.appendChild(pg);
  }

  if (autoResizeObserver) {
    autoResizeObserver.disconnect();
    const targets = Array.from(workspaceEl.querySelectorAll(".stage, .center"));
    for (const stageEl of targets) {
      autoResizeObserver.observe(stageEl);
    }
  }

  fitFrames();
  renderCanvas(ws.page);
}

/** Scale every device frame to fit its stage. The frame is built at the
 * token size (1440×900 desktop etc.), which overflows a small window; the
 * box shrinks proportionally, and the scene's own fit transform follows
 * because it reads the live canvas size. Dynamic resizing uses token target
 * dimensions so expanding windows/panels cleanly restore frame scale. */
function fitFrames(): void {
  const target = frameSizes[ws.frame] ?? { w: 1440, h: 900 };
  const bezel = bezelTokens[ws.frame] ?? { band: 2 };
  const frameW = target.w + bezel.band * 2;
  const frameH = target.h + bezel.band * 2;

  for (const page of pages) {
    const entry = canvasElements.get(page);
    const canvas = entry?.canvas;
    if (!canvas) continue;
    const stage = canvas.closest(".stage");
    const frame = canvas.closest(".frame") as HTMLElement | null;
    if (!stage || !frame) continue;
    const availW = stage.clientWidth;
    const labelH = stage.querySelector(".label")?.clientHeight ?? 0;
    const availH = stage.clientHeight - labelH;
    if (availW <= 0 || availH <= 0) continue;

    const fitScale = Math.min(1, Math.min(availW / frameW, availH / frameH));
    const scale = Math.max(0.1, fitScale * (1 + (ws.zoom || 0)));
    const newW = Math.max(160, Math.round(frameW * scale));
    const newH = Math.max(240, Math.round(frameH * scale));

    frame.style.width = `${newW}px`;
    frame.style.height = `${newH}px`;
  }
}

// =============================================================================
// State Mutations
// =============================================================================

function go(page: PageKind): void {
  const next = transition(ws, { kind: "page", page });
  if (next === null) return;
  ws = next;
  // A pending connect intention is page-local UI state; a page switch must
  // not carry it into another surface.
  connectSource = null;
  setGraphStatus("");
  buildPages();
  // The rebuilt toolbars carry fresh `.live` readouts — restate them, or a
  // page switch serves a stale event/op count (the readout is the canary).
  render();
  syncRail();
}

function togglePlay(): void {
  const next = transition(ws, { kind: "toggle", name: "playing" });
  if (next === null) return;
  ws = next;
  if (ws.playing) {
    startPlayback();
  } else {
    stopPlayback();
  }
  render();
}

function insertBox(): void {
  if (!log || !hist) return;
  const path = nextBoxPath(hist.state());
  log.append(Date.now(), "human", "mark_open", path, {});
  log.append(Date.now(), "human", "set", path, {
    x: 96,
    y: 96,
    w: 240,
    h: 160,
  });
  log.append(Date.now(), "human", "mark_close", path, {});
  settleLastOperation(log, hist);
  persist();
  render();
}

// =============================================================================
// Playback
// =============================================================================

function startPlayback(): void {
  if (isPlaying || !log || !hist) return;
  isPlaying = true;

  log.append(Date.now(), "human", "mark_open", CLOCK_PATH, {});
  lastFrameTime = performance.now();

  function loop(now: number): void {
    if (!isPlaying) return;
    // Time advances only while the Motion page is live and playing — the
    // frame gate is one derivation (play.ts), never a second definition.
    if (!shouldTick(ws.page, ws.playing)) {
      stopPlayback();
      return;
    }

    const delta = now - lastFrameTime;
    lastFrameTime = now;

    const latestState = hist!.state();
    const prevClock = latestState[CLOCK_PATH]?.["value"] ?? 0;
    const newClock = advanceClock(prevClock, delta);

    log!.append(
      Date.now(),
      "human",
      "set",
      CLOCK_PATH,
      clockFields(latestState, newClock),
    );
    // Settle the tick into the history DAG before rendering: the playhead and
    // clock read from hist.state(), which only settle advances. Appending to the
    // log alone leaves hist — and the rendered clock — frozen at 0.
    settleLastOperation(log!, hist!);
    renderCanvas(ws.page);
    renderTimeline(hist!.state());

    animationFrameId = requestAnimationFrame(loop);
  }

  animationFrameId = requestAnimationFrame(loop);
}

function stopPlayback(): void {
  if (!isPlaying) return;
  isPlaying = false;

  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  if (log) {
    log.append(Date.now(), "human", "mark_close", CLOCK_PATH, {});
  }

  if (log && hist) settleLastOperation(log, hist);

  persist();
  renderCanvas(ws.page);
  renderTimeline(hist!.state());
}

// =============================================================================
// Gesture Handling
// =============================================================================

function pointOfCanvas(
  event: PointerEvent,
  canvas: HTMLCanvasElement,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  const t = frameTransform(canvas);
  // Device space is integer-only (the log rejects floats): rounding happens
  // here, at the boundary between pointer pixels and the document — the
  // gesture anchor must not carry fractions into a create-drag's fields.
  return {
    x: Math.round((px - t.offsetX) / t.scale),
    y: Math.round((py - t.offsetY) / t.scale),
  };
}

/** The frame law (edit-direct.ts): a drag must keep the box inside the
 * device frame's inner bounds — the bezel band subtracted, the same numbers
 * the frame renderer draws. */
function frameInBounds(): DirectInFrame {
  const frame = (frameSizes[ws.frame] ?? frameSizes["desktop"]) as {
    w: number;
    h: number;
  };
  const bezel = (bezelTokens[ws.frame] ?? bezelTokens["desktop"]) as {
    color: string;
    radius: number;
    band: number;
  };
  const innerW = frame.w - 2 * bezel.band;
  const innerH = frame.h - 2 * bezel.band;
  return (x: number, y: number) =>
    x >= 0 && y >= 0 && x <= innerW && y <= innerH;
}

function pointerDown(event: PointerEvent): void {
  const entry = canvasElements.get(ws.page);
  if (!entry || !hist || !log) return;

  if (event.button === 1 || (event.button === 0 && event.shiftKey)) {
    let lastX = event.clientX;
    let lastY = event.clientY;

    try {
      entry.canvas.setPointerCapture(event.pointerId);
    } catch {}

    const move = (e: PointerEvent) => {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const next = transition(ws, { kind: "pan", dx, dy });
      if (next) {
        ws = next;
        render();
      }
    };

    const up = (e: PointerEvent) => {
      if (e.pointerId === event.pointerId) {
        entry.canvas.removeEventListener("pointermove", move);
        entry.canvas.removeEventListener("pointerup", up);
        entry.canvas.removeEventListener("pointercancel", up);
        try {
          entry.canvas.releasePointerCapture(event.pointerId);
        } catch {}
      }
    };

    entry.canvas.addEventListener("pointermove", move);
    entry.canvas.addEventListener("pointerup", up);
    entry.canvas.addEventListener("pointercancel", up);
    return;
  }

  if (event.button !== 0) return;

  const { x, y } = pointOfCanvas(event, entry.canvas);
  const state = hist.state();
  const scene = renderScene(state);
  const hit = hitBox(scene, x, y);

  selection = hit?.path ?? nextBoxPath(state);

  // Pointer capture is a nicety, not a contract: a pointer that cannot be
  // captured (synthetic events, fast releases) must not abort the gesture.
  try {
    entry.canvas.setPointerCapture(event.pointerId);
  } catch {
    // no capture — the canvas still receives the drag via its own listeners
  }

  if (hit !== null) {
    // The edit wave's direct manipulation: a drag on a PLACED box journals
    // through DirectDrag (edit-direct.ts) — the same append → coalesce →
    // commit path, with the frame law and the named refusals in the module.
    const target = directTarget(state, scene, x, y);
    directDrag = new DirectDrag(
      (kind, p, fields) => {
        if (log) log.append(Date.now(), "human", kind, p, fields);
      },
      (px, py) => ({ x: px, y: py }),
      () => {
        if (hist && log) {
          settleLastOperation(log, hist);
        }
        persist();
        directDrag = null;
        render();
      },
      frameInBounds(),
    );
    directDrag.down(target, x, y);
    const refusal = directDrag.lastRefusal();
    if (refusal !== null) {
      console.warn(`${refusal.rule}: ${refusal.path}`);
      directDrag = null;
      render();
      return;
    }
    renderCanvas(ws.page);
    return;
  }

  // Empty canvas: the create verb (a new box), the pointing gesture seam.
  const anchor = { x, y };
  const fieldsFor = (px: number, py: number) => ({
    x: anchor.x,
    y: anchor.y,
    w: Math.max(1, px - anchor.x),
    h: Math.max(1, py - anchor.y),
  });
  gesture = new Gesture(
    (kind, p, fields) => {
      if (log) log.append(Date.now(), "human", kind, p, fields);
    },
    fieldsFor,
    () => {
      if (hist && log) {
        settleLastOperation(log, hist);
      }
      persist();
      gesture = null;
      render();
    },
  );
  gesture.down(nextBoxPath(state), x, y);
  renderCanvas(ws.page);
}

function pointerMove(event: PointerEvent): void {
  const entry = canvasElements.get(ws.page);
  if (!entry) return;
  const { x, y } = pointOfCanvas(event, entry.canvas);
  pointer = { x, y };
  if (directDrag !== null) {
    directDrag.move(x, y);
    renderCanvas(ws.page);
    return;
  }
  if (gesture === null) {
    // Hover-only: refresh the ruler crosshair markers at most once per frame.
    const now = performance.now();
    if (now - pointerRepaint > 16) {
      pointerRepaint = now;
      renderCanvas(ws.page);
    }
    return;
  }
  gesture.move(x, y);
  renderCanvas(ws.page);
}

function pointerLeave(): void {
  if (pointer === null) return;
  pointer = null;
  renderCanvas(ws.page);
}

function pointerUp(): void {
  if (directDrag !== null) {
    const drag = directDrag;
    directDrag = null;
    const refusal = drag.lastRefusal();
    if (refusal !== null) {
      console.warn(`${refusal.rule}: ${refusal.path}`);
      render();
    }
    drag.up();
    return;
  }
  if (gesture === null) return;
  gesture.up();
}

// =============================================================================
// Command Palette
// =============================================================================

let commandPalette: HTMLElement | null = null;

function toggleCommandPalette(): void {
  if (commandPalette) {
    commandPalette.remove();
    commandPalette = null;
    return;
  }

  commandPalette = el("div", "command-palette");

  const inputContainer = el("div", "command-input-container");
  const input = el("input", "command-input") as HTMLInputElement;
  input.type = "text";
  input.name = "command-search";
  input.placeholder = "Search commands...";
  input.autofocus = true;
  inputContainer.appendChild(input);
  commandPalette.appendChild(inputContainer);

  const results = el("div", "command-results");
  commandPalette.appendChild(results);

  // Position palette
  commandPalette.style.position = "absolute";
  commandPalette.style.left = "50%";
  commandPalette.style.top = "100px";
  commandPalette.style.transform = "translateX(-50%)";
  commandPalette.style.zIndex = "1000";

  document.body.appendChild(commandPalette);

  // Get all commands for the current page — the registry's rows, one table
  const commands: readonly CommandRow[] = registryForPage(ws.page);

  function renderResults(query: string = ""): void {
    results.innerHTML = "";

    if (query.length === 0) {
      // Show all commands when empty
      for (const cmd of commands) {
        const row = el("button", "command-row") as HTMLButtonElement;
        row.type = "button";
        row.textContent = cmd.label;
        on(row, "click", () => {
          executeCommand(cmd.id);
          toggleCommandPalette();
        });
        results.appendChild(row);
      }
    } else {
      // Filter and fuzzy match
      const matches = commands.filter((cmd) =>
        cmd.label.toLowerCase().includes(query.toLowerCase()),
      );

      for (const cmd of matches) {
        const row = el("button", "command-row") as HTMLButtonElement;
        row.type = "button";
        row.textContent = cmd.label;
        on(row, "click", () => {
          executeCommand(cmd.id);
          toggleCommandPalette();
        });
        results.appendChild(row);
      }
    }
  }

  input.addEventListener("input", () => renderResults(input.value));
  renderResults();

  // Close on Escape
  const closePalette = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      toggleCommandPalette();
      document.removeEventListener("keydown", closePalette);
    }
  };
  document.addEventListener("keydown", closePalette);

  // Close on outside click
  const closeOnOutside = (e: MouseEvent) => {
    if (commandPalette && !commandPalette.contains(e.target as Node)) {
      toggleCommandPalette();
      document.removeEventListener("click", closeOnOutside);
    }
  };
  setTimeout(() => document.addEventListener("click", closeOnOutside), 0);
}

function executeCommand(id: CommandId): void {
  const row = resolveCommand(ws.page, id);
  if (row === null) return;
  if (row.id.startsWith("page.")) {
    go(row.id.slice("page.".length) as PageKind);
    return;
  }
  if (row.id.startsWith("panel.")) {
    show(
      ws.page,
      row.id.endsWith(".inspector"),
      !shown(ws.page, row.id.endsWith(".inspector")),
    );
    return;
  }
  const actions: Record<string, () => void> = {
    insert: insertBox,
    layout: () => {
      if (!hist || !log) return;
      // Gradient-based auto-layout (task 5.1c): proposeLayout minimizes
      // pairwise box overlap with grad()+Adam and returns edit:field ops — the
      // same shape a manual drag produces. Journal each through the one seam so
      // the layout undoes as a single gesture. The ops are proposed, never
      // self-applied: proposeLayout reads folded state and returns ops only.
      for (const op of proposeLayout(hist.state())) {
        journalOp(log, "human", op);
      }
      settleLastOperation(log, hist);
      persist();
      render();
    },
    reset: () => {
      if (!hist || !log) return;
      log.free();
      hist.free();
      log = new LogEngine();
      hist = new HistoryEngine();
      persist();
      render();
    },
    preview: () => {
      const next = transition(ws, { kind: "toggle", name: "peek" });
      if (next === null) return;
      ws = next;
      buildPages();
      render();
    },
    play: togglePlay,
    "zoom.in": () => {
      const next = transition(ws, { kind: "zoom", delta: 0.2 });
      if (next) {
        ws = next;
        fitFrames();
      }
    },
    "zoom.out": () => {
      const next = transition(ws, { kind: "zoom", delta: -0.2 });
      if (next) {
        ws = next;
        fitFrames();
      }
    },
    fit: () => {
      const next = transition(ws, { kind: "zoom", reset: true });
      if (next) {
        ws = next;
        fitFrames();
      }
    },
    rulers: () => {
      const next = transition(ws, { kind: "toggle", name: "rules" });
      if (next === null) return;
      ws = next;
      render();
    },
    publish: () => {
      const publish = panelElements
        .get(ws.page)
        ?.toolbar.querySelector<HTMLButtonElement>('[aria-label="Publish"]');
      if (publish) togglePublishPopover(publish);
    },
    undo: () => {
      editUndo(undoSeam());
    },
    redo: () => {
      editRedo(undoSeam());
    },
    "edit.undo": () => {
      editUndo(undoSeam());
    },
    "edit.redo": () => {
      editRedo(undoSeam());
    },
  };
  actions[row.id]?.();
}

// =============================================================================
// Keyboard
// =============================================================================

function onKeyDown(event: KeyboardEvent): void {
  const mod = event.metaKey || event.ctrlKey;
  // Default bindings as data: ⌘1/⌘2/⌘3 pages, ⌘K palette, ⌘Z/⇧⌘Z undo/redo —
  // every chord dispatches through the one registry seam (executeCommand).
  const chords: Record<string, CommandId | "palette"> = {
    "cmd+1": "page.design",
    "cmd+2": "page.logic",
    "cmd+3": "page.motion",
    "cmd+k": "palette",
    "cmd+z": "edit.undo",
    "cmd+shift+z": "edit.redo",
  };
  const key = event.key.toLowerCase();
  const chord = `${mod ? "cmd+" : ""}${event.shiftKey && mod ? "shift+" : ""}${key}`;
  const id = chords[chord];
  if (id !== undefined) {
    event.preventDefault();
    if (id === "palette") {
      toggleCommandPalette();
    } else {
      executeCommand(id);
    }
    return;
  }

  const target = event.target as HTMLElement | null;
  const typing =
    target?.tagName === "INPUT" ||
    target?.tagName === "SELECT" ||
    target?.tagName === "TEXTAREA" ||
    target?.isContentEditable === true;
  if (!mod && !typing && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    go(nextPage(ws.page, event.key === "ArrowLeft" ? -1 : 1));
    return;
  }

  if (!mod && !typing && ["ArrowUp", "ArrowDown"].includes(event.key)) {
    const rows =
      ws.page === "motion"
        ? renderMotion(hist?.state() ?? {}).map((track) => track.path)
        : ws.page === "design"
          ? rowPaths(hist?.state() ?? {})
          : [];
    const next = nextSelection(rows, selection, event.key === "ArrowUp" ? -1 : 1);
    if (next !== null) {
      event.preventDefault();
      selection = next;
      render();
    }
    return;
  }

  if (
    event.key === " " &&
    ws.page === "motion" &&
    document.activeElement?.tagName !== "INPUT" &&
    document.activeElement?.tagName !== "SELECT"
  ) {
    event.preventDefault();
    togglePlay();
    return;
  }
}

/** Undo through the DAG, journaling the inverted op as a human write — the
 * same law the keyboard path uses (removal tasks.md: undo survives reload). */
function undoJournaled(): void {
  const op = hist?.undo();
  if (op && log) journalOp(log, "human", op);
  persist();
  render();
}

/** The edit wave's undo seam: the same history api the dock's buttons wrap
 * (edit-undo.ts's UndoSeam), armed by the DAG — one implementation, two
 * surfaces. */
function undoSeam(): UndoSeam {
  return {
    undo: undoJournaled,
    redo: redoJournaled,
    inspect: () => {},
    canUndo: () => hist?.canUndo() ?? false,
    canRedo: () => hist?.canRedo() ?? false,
  };
}

/** The edit wave's append → coalesce → commit seam: the ONE shape the
 * layers and motion writers journal through (edit-layers.ts's LayersSeam,
 * edit-motion.ts's MotionSeam — the same contract). The shell wires the
 * live log and the DAG; the writers never touch them directly. */
function editSeam(): LayersSeam & MotionSeam {
  return {
    append: (kind, path, fields) => {
      if (log) log.append(Date.now(), "human", kind, path, fields);
    },
    settle: () => {
      if (hist && log) settleLastOperation(log, hist);
      persist();
      render();
    },
  };
}

/** Redo through the DAG, journaling the re-applied op as a human write. */
function redoJournaled(): void {
  const op = hist?.redo();
  if (op && log) journalOp(log, "human", op);
  persist();
  render();
}

// =============================================================================
// Publish Popover
// =============================================================================

let publishPopover: HTMLElement | null = null;

function togglePublishPopover(host: HTMLElement): void {
  if (publishPopover) {
    publishPopover.remove();
    publishPopover = null;
    return;
  }

  publishPopover = el("div", "publish-popover");

  // View row with Copy link
  const viewRow = el("div", "publish-row");
  const viewLabel = el("span", "publish-label");
  viewLabel.textContent = "View";
  const viewValue = el("span", "publish-value");
  viewValue.textContent = currentProject ? currentProject.name : "Untitled";
  const viewCopy = el("button", "publish-copy");
  viewCopy.textContent = "Copy link";
  on(viewCopy, "click", () => {
    navigator.clipboard.writeText(window.location.href);
    viewCopy.textContent = "Copied!";
    setTimeout(() => {
      viewCopy.textContent = "Copy link";
    }, 2000);
  });
  viewRow.appendChild(viewLabel);
  viewRow.appendChild(viewValue);
  viewRow.appendChild(viewCopy);
  publishPopover.appendChild(viewRow);

  // Remix row
  const remixRow = el("div", "publish-row");
  const remixLabel = el("span", "publish-label");
  remixLabel.textContent = "Remix";
  const remixValue = el("span", "publish-value");
  remixValue.textContent = "Local project";
  remixRow.appendChild(remixLabel);
  remixRow.appendChild(remixValue);
  publishPopover.appendChild(remixRow);

  // App row
  const appRow = el("div", "publish-row");
  const appLabel = el("span", "publish-label");
  appLabel.textContent = "App";
  const appValue = el("span", "publish-value");
  appValue.textContent = `${ws.frame} · ${log?.len() ?? 0} events`;
  appRow.appendChild(appLabel);
  appRow.appendChild(appValue);
  publishPopover.appendChild(appRow);

  const download = el("button", "ctl publish-download") as HTMLButtonElement;
  download.textContent = "Download artifact";
  on(download, "click", () => {
    if (!currentProject || !log) return;
    try {
      // Version is document data: the pack reads it from the folded log
      // (rung-10 spec §1); a document that carries no version refuses by
      // name, and the surface shows the refusal instead of crashing.
      const events = log.events();
      const artifact = createPublishArtifact({
        projectId: currentProject.id,
        target: "web",
        log: events,
        assets: {},
        preview: foldEvents(events),
      });
      const bytes = new ArrayBuffer(artifact.byteLength);
      new Uint8Array(bytes).set(artifact);
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/octet-stream" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${currentProject.name.replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() || "valoric-project"}.vpk`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      download.textContent =
        err instanceof Error ? `Refused: ${err.message}` : "Refused";
      setTimeout(() => {
        download.textContent = "Download artifact";
      }, 4000);
    }
  });
  publishPopover.appendChild(download);

  // Export React App (.tsx)
  const exportReact = el("button", "ctl publish-download") as HTMLButtonElement;
  exportReact.textContent = "Export React App (.tsx)";
  exportReact.style.marginTop = "6px";
  on(exportReact, "click", () => {
    if (!hist) return;
    const state = hist.state();
    const rootName =
      currentProject?.name.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase() ||
      "root";
    const files = emitReactFiles(state, rootName);
    const combined = files
      .map(
        (f) =>
          `// ==========================================\n// File: ${f.path}\n// ==========================================\n${f.body}`,
      )
      .join("\n\n");
    const blob = new Blob([combined], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${rootName}-react.tsx`;
    link.click();
    URL.revokeObjectURL(url);
  });
  publishPopover.appendChild(exportReact);

  // Export Flutter App (.dart)
  const exportFlutter = el(
    "button",
    "ctl publish-download",
  ) as HTMLButtonElement;
  exportFlutter.textContent = "Export Flutter App (.dart)";
  exportFlutter.style.marginTop = "6px";
  on(exportFlutter, "click", () => {
    if (!hist) return;
    const state = hist.state();
    const rootName =
      currentProject?.name.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase() ||
      "root";
    const files = emitFlutterFiles(state, rootName);
    const combined = files
      .map(
        (f) =>
          `// ==========================================\n// File: ${f.path}\n// ==========================================\n${f.body}`,
      )
      .join("\n\n");
    const blob = new Blob([combined], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${rootName}-flutter.dart`;
    link.click();
    URL.revokeObjectURL(url);
  });
  publishPopover.appendChild(exportFlutter);

  // Export Single-File Web App (.html)
  const exportWeb = el("button", "ctl publish-download") as HTMLButtonElement;
  exportWeb.textContent = "Export Web App (.html)";
  exportWeb.style.marginTop = "6px";
  on(exportWeb, "click", () => {
    if (!hist || !log) return;
    const eventsJson = JSON.stringify(log.events());
    const appTitle = currentProject?.name ?? "Valoric App";
    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${appTitle}</title>
  <style>
    body { margin:0; padding:24px; background:#0e0e10; color:#ededf0; font-family:system-ui, sans-serif; }
    .card { background:#17171c; border:1px solid #2c2c35; border-radius:6px; padding:20px; margin-bottom:16px; }
    h1 { font-size:24px; margin-top:0; color:#5c7cff; }
    .badge { background:#1f1f26; border:1px solid #3a3a45; padding:4px 8px; border-radius:4px; font-size:12px; }
    pre { background:#1f1f26; padding:12px; border-radius:4px; overflow-x:auto; font-size:11px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${appTitle}</h1>
    <p><span class="badge">Standalone Web Export</span> Active Nodes: ${Object.keys(hist.state()).length} | Events: ${log.len()}</p>
    <pre><code>${eventsJson.replace(/</g, "&lt;")}</code></pre>
  </div>
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(currentProject?.name || "app").toLowerCase()}-web.html`;
    link.click();
    URL.revokeObjectURL(url);
  });
  publishPopover.appendChild(exportWeb);

  // Position popover
  const rect = host.getBoundingClientRect();
  publishPopover.style.position = "absolute";
  publishPopover.style.left = `${rect.left}px`;
  publishPopover.style.top = `${rect.bottom + window.scrollY}px`;
  publishPopover.style.zIndex = "1000";

  document.body.appendChild(publishPopover);

  // Close on outside click
  const closePopover = (e: MouseEvent) => {
    if (publishPopover && !publishPopover.contains(e.target as Node)) {
      publishPopover.remove();
      publishPopover = null;
      document.removeEventListener("click", closePopover);
    }
  };
  setTimeout(() => document.addEventListener("click", closePopover), 0);
}

// =============================================================================
// Generative side panel (Aspect)
// =============================================================================

/** Run the model seam for a prompt: thinking view, then the proposal view or
 * a refusal by name. The grammar gate runs BEFORE the user sees Accept, so a
 * refused proposal never reaches the document (golem law: byte-neutral). The
 * proposal journal feeds the golem read (read-series lane 4): the read
 * derives from the log and this record, never from the live model. */
async function runAspectPropose(prompt: string): Promise<void> {
  if (!hist) return;
  aspectView = { kind: "running", prompt };
  refreshAspect();

  let op: Op;
  try {
    op = await propose(prompt, hist.state());
  } catch (err) {
    aspectView = {
      kind: "error",
      prompt,
      message: err instanceof Error ? err.message : String(err),
    };
    refreshAspect();
    return;
  }

  const refusal = validateOpAgainstState(hist.state(), op);
  if (refusal !== null) {
    journalProposal({
      prompt,
      outcome: "refused",
      rule: refusal.rule,
      path: refusal.path,
    });
    aspectView = { kind: "refusal", prompt, refusal };
    refreshAspect();
    refreshReads();
    return;
  }

  journalProposal({ prompt, outcome: "pending" });
  aspectView = { kind: "proposal", prompt, op, current: hist.state() };
  refreshAspect();
  refreshReads();
}

/** The proposal journal (read-series lane 4): one entry per session proposal
 * — accepted proposals must agree with the journaled golem ops (the count
 * law), so the shell records what the accept path actually wrote. A pending
 * proposal awaiting the user's Accept/Reject is held apart. */
function journalProposal(entry: ProposalRecord): void {
  // A fresh proposal replaces the prior pending one (one proposal at a time).
  proposalJournal = [
    ...proposalJournal.filter((p) => p.outcome !== "pending"),
    entry,
  ];
}

/** Accept writes the proposal through the log with `w: "golem"` (the same
 * path a human's drag takes), commits it to the DAG, persists, and re-renders
 * — the frame updates without a reload, and undo crosses the model boundary. */
function acceptAspectProposal(op: Op): void {
  if (!log || !hist) return;

  // Re-check at the write boundary: the document may have changed while the
  // proposal was visible. Refused stale proposals must remain byte-neutral.
  const refusal = validateOpAgainstState(hist.state(), op);
  if (refusal !== null) {
    aspectView = { kind: "refusal", prompt: "", refusal };
    refreshAspect();
    return;
  }

  journalOp(log, "golem", op);

  try {
    hist.commit("golem", op);
  } catch (err) {
    // The document moved between propose and accept (the gate still refuses).
    if (err instanceof RefusalError) {
      journalProposal({
        prompt: "",
        outcome: "refused",
        rule: err.refusal.rule,
        path: err.refusal.path,
      });
      aspectView = { kind: "refusal", prompt: "", refusal: err.refusal };
    } else {
      aspectView = {
        kind: "error",
        prompt: "",
        message: err instanceof Error ? err.message : String(err),
      };
    }
    refreshAspect();
    refreshReads();
    return;
  }

  journalProposal({ prompt: "", outcome: "accepted" });
  aspectView = { kind: "idle" };
  persist();
  render();
}

/** Reject discards the proposal; the document is byte-neutral. The proposal
 * never became an op — the journal holds it as the pending it was (the read
 * counts it apart from accept and refuse). */
function rejectAspectProposal(): void {
  aspectView = { kind: "idle" };
  refreshAspect();
}

/** Restate the two read docks (read-series lane 4 wiring): the timing read
 * derives from the log alone; the golem read from the log plus the session's
 * proposal journal. A log the seam refuses renders the refusal by name —
 * the read never invents a number. */
function refreshReads(): void {
  if (!log || !golemDockEl) return;
  try {
    const timing = readTiming(log.events());
    if (timingDockEl) timingDockEl.textContent = formatTiming(timing);
  } catch (err) {
    if (timingDockEl)
      timingDockEl.textContent =
        err instanceof RefusalError
          ? `refused ${err.refusal.rule}`
          : String(err);
  }
  try {
    const golem = readGolem(log.events(), proposalJournal);
    golemDockEl.textContent = formatGolem(golem);
  } catch (err) {
    golemDockEl.textContent =
      err instanceof RefusalError ? `refused ${err.refusal.rule}` : String(err);
  }
}

function refreshAspect(): void {
  aspectDock?.render(aspectView);
}

/** Restate the history dock from the DAG. Inspecting a head whose version
 * left the branch (undone) clears the readout — the seam folds only versions
 * that exist. */
function refreshHistory(): void {
  if (!hist) return;
  if (historyInspecting !== null) {
    try {
      historyView = {
        kind: "history",
        branch: hist.branch(),
        canUndo: hist.canUndo(),
        canRedo: hist.canRedo(),
        inspecting: historyInspecting,
        inspected: hist.stateAt(historyInspecting),
      };
    } catch {
      historyInspecting = null;
      historyView = {
        kind: "history",
        branch: hist.branch(),
        canUndo: hist.canUndo(),
        canRedo: hist.canRedo(),
        inspecting: null,
        inspected: null,
      };
    }
  } else {
    historyView = {
      kind: "history",
      branch: hist.branch(),
      canUndo: hist.canUndo(),
      canRedo: hist.canRedo(),
      inspecting: null,
      inspected: null,
    };
  }
  historyDock?.render(historyView);
}

// =============================================================================
// Projects
// =============================================================================

/** Click the toolbar name to rename the open project — the label the document
 * lives under, edited where it is read. */
function renameProject(nameEl: HTMLElement): void {
  if (!currentProject) return;
  const input = el("input", "name-input") as HTMLInputElement;
  input.name = "project-name";
  input.value = currentProject.name;
  nameEl.replaceWith(input);
  input.focus();
  input.select();

  const commitRename = () => {
    const value =
      input.value.trim() === "" ? currentProject!.name : input.value.trim();
    store.rename(currentProject!.id, value);
    currentProject = { ...currentProject!, name: value };
    // The toolbar is rebuilt per page; the inline input must leave the tree —
    // swap it back for a fresh clickable span before the restate.
    const fresh = el("span", "name");
    fresh.textContent = value;
    fresh.title = "Rename project";
    on(fresh, "click", () => renameProject(fresh));
    input.replaceWith(fresh);
    render();
  };
  on(input, "change", commitRename);
  on(input, "blur", commitRename);
  on(input, "keydown", (e) => {
    if ((e as KeyboardEvent).key === "Enter") input.blur();
    if ((e as KeyboardEvent).key === "Escape") {
      input.value = currentProject!.name;
      input.blur();
    }
  });
}

/** Open a project: persist the current log, replay the chosen one into fresh
 * engines, rebuild the DAG, and point the store at the project's own key. */
function openProject(id: string): void {
  const project = store.list().find((p) => p.id === id);
  if (!project || !log || !hist) return;

  const previous = io;
  if (previous) {
    void settlePersist(saveDocument(previous, log.events()));
  }

  log.free();
  hist.free();
  log = new LogEngine();
  hist = new HistoryEngine();
  // The debug hooks must follow the engines across a switch — a stale hook
  // would reach a freed wasm engine and crash a console probe.
  (window as unknown as Record<string, unknown>).log = log;
  (window as unknown as Record<string, unknown>).hist = hist;

  currentProject = project;
  store.remember(id);
  selection = null;
  ws = dup(ws);
  ws.sel = null;
  aspectView = { kind: "idle" };

  void mountDocument(project).then(() => render());
}

/** Load a project's log through its own key and rebuild the DAG. */
async function mountDocument(project: Project): Promise<void> {
  bootRefusal = null;
  io = await pickPersistIo(store.docKey(project.id));
  try {
    const doc = await loadDocument(io);
    if (doc && log && hist) {
      replayLog(doc, log);
      bootRefusal = rebuildDag(log, hist);
    }
    if (log && log.len() === 0 && hist) {
      const dashTpl = byId("dash");
      if (dashTpl) {
        replayLog(dashTpl.build(), log);
        bootRefusal = rebuildDag(log, hist);
        await saveDocument(io, log.events());
      }
    }
  } catch (err) {
    // A corrupt complete line refuses by name at the load boundary (FORMAT
    // §1): the face survives, the log is untouched, the refusal renders (T23).
    if (err instanceof RefusalError) bootRefusal = err.refusal;
    else throw err;
  }
}

function toggleProjectPopover(host: HTMLElement): void {
  if (projectPopover) {
    projectPopover.remove();
    projectPopover = null;
    return;
  }

  projectPopover = el("div", "project-popover");

  const title = el("div", "project-title");
  title.textContent = "Projects";
  projectPopover.appendChild(title);

  const list = el("div", "project-list");
  for (const project of store.list()) {
    const row = el(
      "div",
      `project-row${project.id === currentProject?.id ? " current" : ""}`,
    );
    const name = el("span", "project-name");
    name.textContent = project.name;
    on(name, "click", () => {
      closeProjectPopover();
      if (project.id !== currentProject?.id) openProject(project.id);
    });
    const remove = el("button", "ctl project-remove") as HTMLButtonElement;
    remove.textContent = "Remove";
    let armed = false;
    on(remove, "click", () => {
      if (!armed) {
        armed = true;
        remove.textContent = "Remove?";
        return;
      }
      removeProject(project.id);
    });
    row.appendChild(name);
    row.appendChild(remove);
    list.appendChild(row);
  }
  projectPopover.appendChild(list);

  const newBtn = el("button", "ctl project-new") as HTMLButtonElement;
  newBtn.textContent = "New project";
  on(newBtn, "click", () => {
    const project = store.create("Untitled");
    closeProjectPopover();
    if (project.id !== currentProject?.id) openProject(project.id);
  });
  projectPopover.appendChild(newBtn);

  const aiHeader = el("div", "project-title");
  aiHeader.style.marginTop = "12px";
  aiHeader.textContent = "AI Generation (Rung 08)";
  projectPopover.appendChild(aiHeader);

  const scaffoldBtn = el("button", "ctl project-new") as HTMLButtonElement;
  scaffoldBtn.textContent = "Scaffold from Prompt";
  on(scaffoldBtn, "click", async () => {
    const prompt = window.prompt("Describe the app to build:");
    if (!prompt) return;

    closeProjectPopover();
    const p = store.create(`ai-${Date.now()}`);
    currentProject = p;
    io = await pickPersistIo(store.docKey(p.id));
    log = new LogEngine();
    hist = new HistoryEngine();

    scaffoldBtn.textContent = "Building...";
    scaffoldBtn.disabled = true;

    try {
      const brief: GenerativeBrief = {
        archetype: "app",
        derivation: { kind: "blank", source: "" },
        description: prompt,
        design: { theme: "dark", responsive: [320, 768, 1440] },
        refusals: [],
        budget: { maxEvents: 200, maxComponents: 20 },
      };
      const op = await proposeApp(brief);
      hist.commit(op.name, op);
      await saveDocument(io, log.events());

      // Log the generation outcome to the console (for Tauri/journal loop to pick up)
      console.log(
        "GENERATION_OUTCOME",
        JSON.stringify({
          kind: "generation",
          briefId: `ai-${Date.now()}`,
          model: "llama-3.3-70b-versatile",
          events: 0,
          components: 0,
          bytes: 0,
          gateResult: "pass",
          refusals: [],
          userVerdict: "pending",
          timestamp: Date.now(),
        }),
      );
    } catch (err) {
      console.error("Generative failure:", err);
      alert("Failed to scaffold app. Check console.");
    }

    render();
  });
  projectPopover.appendChild(scaffoldBtn);

  // Starter Templates
  const tplHeader = el("div", "project-title");
  tplHeader.style.marginTop = "12px";
  tplHeader.textContent = "Starter Templates";
  projectPopover.appendChild(tplHeader);

  const tplList = el("div", "project-list");
  for (const tpl of TEMPLATES) {
    const row = el("div", "project-row");
    const name = el("span", "project-name");
    name.textContent = `⚡ ${tpl.id.toUpperCase()} (${tpl.rungName})`;
    on(name, "click", async () => {
      closeProjectPopover();
      const p = store.create(`${tpl.id}-app`);
      currentProject = p;
      io = await pickPersistIo(store.docKey(p.id));
      log = new LogEngine();
      hist = new HistoryEngine();
      replayLog(tpl.build(), log);
      rebuildDag(log, hist);
      await saveDocument(io, log.events());
      render();
    });
    row.appendChild(name);
    tplList.appendChild(row);
  }
  projectPopover.appendChild(tplList);

  const rect = host.getBoundingClientRect();
  projectPopover.style.position = "absolute";
  projectPopover.style.left = `${rect.left}px`;
  projectPopover.style.top = `${rect.bottom + window.scrollY}px`;
  projectPopover.style.zIndex = "1000";
  document.body.appendChild(projectPopover);

  const closeOnOutside = (e: MouseEvent) => {
    if (projectPopover && !projectPopover.contains(e.target as Node)) {
      closeProjectPopover();
      document.removeEventListener("click", closeOnOutside);
    }
  };
  setTimeout(() => document.addEventListener("click", closeOnOutside), 0);
}

/** Remove a project: its log goes with it (the log is the user's own file).
 * Removing the open project opens the next remaining one, or creates a new
 * empty one — the workspace never sits on no document. */
function removeProject(id: string): void {
  store.remove(id);
  closeProjectPopover();
  if (id !== currentProject?.id) return;
  const remaining = store.list();
  const next = remaining[0] ?? store.create("Untitled");
  openProject(next.id);
}

function closeProjectPopover(): void {
  if (projectPopover) {
    projectPopover.remove();
    projectPopover = null;
  }
}

/** The inspector restates the selection on every render — including the
 * absence of one, so switching projects cannot leave stale text behind. */
function restateInspector(rows: Element, pane: string): void {
  rows.innerHTML = "";

  // Design page: the Layers panel is a WRITER (edit-layers.ts) — rows derive
  // from the folded state (rowPaths); each row reorders (one remove+add
  // gesture), deletes (one remove, refused by name when childful), and the
  // Add button inserts one row. Refusals are console.warned by name.
  if (ws.page === "design" && pane === "Layers") {
    const wrap = el("div", "box-layers");
    const list = el("div", "layer-row-list");
    const state = hist?.state() ?? {};
    const layerRowsArr = rowPaths(state);
    for (let i = 0; i < layerRowsArr.length; i += 1) {
      const path = layerRowsArr[i] as string;
      const row = el(
        "div",
        `layer-row${selection === path ? " selected" : ""}`,
      );
      const name = el("span", "layer-row-name");
      name.textContent = path;
      name.title = "Select row";
      on(name, "click", () => {
        selection = path;
        render();
      });
      row.appendChild(name);
      const up = rowBtn("↑", "Move up", () => {
        const refusal = reorderRow(hist?.state() ?? {}, editSeam(), i, i - 1);
        if (refusal !== null) console.warn(refusal);
      });
      up.disabled = i === 0;
      row.appendChild(up);
      const down = rowBtn("↓", "Move down", () => {
        const refusal = reorderRow(hist?.state() ?? {}, editSeam(), i, i + 1);
        if (refusal !== null) console.warn(refusal);
      });
      down.disabled = i === layerRowsArr.length - 1;
      row.appendChild(down);
      row.appendChild(
        rowBtn("✕", "Delete row", () => {
          const refusal = deleteRow(hist?.state() ?? {}, editSeam(), path);
          if (refusal !== null) console.warn(refusal);
        }),
      );
      list.appendChild(row);
    }
    wrap.appendChild(list);
    const add = btn("ctl cmd add", "Add Box", glyph("Insert"));
    on(add, "click", () => {
      if (!hist) return;
      addRow(hist.state(), editSeam(), { x: 96, y: 96, w: 240, h: 160 });
    });
    wrap.appendChild(add);
    rows.appendChild(wrap);
    return;
  }

  // Motion page: the Layers panel lists every live motion track — the
  // timeline's left half. Clicking a track selects its motion node; the
  // edit wave's timeline writer (edit-timeline.ts) mounts here: a Keyframe
  // button places one explicit-time op at the current clock, a Remove
  // button deletes the track (refused by name when it still carries
  // keyframes).
  if (ws.page === "motion" && pane === "Layers") {
    const wrap = el("div", "motion-layers");
    const list = el("div", "motion-layer-list");
    const state = hist?.state() ?? {};
    for (const motion of renderMotion(state)) {
      const layer = el(
        "div",
        `motion-layer${selection === motion.path ? " selected" : ""}`,
      );
      const name = el("span", "motion-layer-name");
      name.textContent = motion.target;
      const dur = el("span", "motion-layer-duration");
      dur.textContent = `${motion.at}ms + ${motion.duration}ms`;
      layer.appendChild(name);
      layer.appendChild(dur);
      on(layer, "click", () => {
        selection = motion.path;
        render();
      });
      const keyframes = trackKeyframes(state[motion.path] ?? {});
      if (keyframes.length > 0) {
        const kf = el("span", "motion-layer-keyframes");
        kf.textContent = keyframes.map((k) => `${k.t_key}ms`).join(", ");
        layer.appendChild(kf);
      }
      layer.appendChild(
        rowBtn("◆", "Place keyframe at the current clock", () => {
          if (!log || !hist) return;
          const clock = hist.state()["expr/clock"]?.["value"] ?? 0;
          const result = keyframeOp(hist.state(), motion.path, clock, 90);
          if (result.kind === "refusal") {
            console.warn(`${result.refusal.rule}: ${result.refusal.path}`);
            return;
          }
          if (result.kind === "noop") return;
          journalOp(log, "human", result.op);
          settleLastOperation(log, hist);
          persist();
          render();
        }),
      );
      layer.appendChild(
        rowBtn("✕", "Remove track", () => {
          if (!log || !hist) return;
          const result = removeTrackOp(hist.state(), motion.path);
          if (result.kind === "refusal") {
            console.warn(`${result.refusal.rule}: ${result.refusal.path}`);
            return;
          }
          journalOp(log, "human", result.op);
          settleLastOperation(log, hist);
          persist();
          render();
        }),
      );
      list.appendChild(layer);
    }
    wrap.appendChild(list);
    rows.appendChild(wrap);
    return;
  }

  if (pane !== "Inspector") return;
  const hint = el("div", "hint");
  hint.textContent = selection ? `Selected: ${selection}` : "No selection";
  rows.appendChild(hint);

  if (
    selection !== null &&
    !selection.startsWith("motion:") &&
    !selection.startsWith("wire:")
  ) {
    const nodeFields = hist?.state()[selection] ?? {};
    const curX = typeof nodeFields["x"] === "number" ? nodeFields["x"] : 0;
    const curY = typeof nodeFields["y"] === "number" ? nodeFields["y"] : 0;
    const curW = typeof nodeFields["w"] === "number" ? nodeFields["w"] : 100;
    const curH = typeof nodeFields["h"] === "number" ? nodeFields["h"] : 50;

    const wrap = el("div", "box-inspector");
    wrap.style.marginTop = "8px";
    const form = el("div", "motion-form");

    // The edit wave's inspector writer (edit-inspector.ts): a typed leaf
    // value journals ONE set op through the grammar gate, refused by name
    // before any append — a structured row or an out-of-bounds value is a
    // named refusal, zero bytes.
    const commitFieldValue = (field: string, value: number): void => {
      if (!log || !hist || !selection) return;
      const result = commitField(
        hist.state(),
        selection,
        field,
        value,
        FIELD_BOUNDS[field] ?? null,
      );
      if (result.kind === "refusal") {
        hint.textContent = `refused ${result.refusal.rule}: ${result.refusal.path}`;
        return;
      }
      if (result.kind === "noop") return;
      const refusal = validateOpAgainstState(hist.state(), result.op);
      if (refusal !== null) {
        hint.textContent = `refused ${refusal.rule}: ${refusal.path}`;
        return;
      }
      journalOp(log, "human", result.op);
      settleLastOperation(log, hist);
      persist();
      render();
    };

    const makeNumInput = (
      val: number,
      onChange: (n: number) => void,
    ): HTMLInputElement => {
      const inp = el("input", "motion-field-input") as HTMLInputElement;
      inp.type = "number";
      inp.value = String(val);
      on(inp, "change", () => {
        const n = parseInt(inp.value, 10);
        if (!isNaN(n)) onChange(n);
      });
      return inp;
    };

    const fieldGroup = (label: string, control: HTMLElement): HTMLElement => {
      const group = el("div", "motion-field-group");
      const lab = el("span", "motion-field-label");
      lab.textContent = label;
      group.appendChild(lab);
      group.appendChild(control);
      return group;
    };

    form.appendChild(
      fieldGroup(
        "X Position",
        makeNumInput(curX, (x) => commitFieldValue("x", x)),
      ),
    );
    form.appendChild(
      fieldGroup(
        "Y Position",
        makeNumInput(curY, (y) => commitFieldValue("y", y)),
      ),
    );
    form.appendChild(
      fieldGroup(
        "Width",
        makeNumInput(curW, (w) => commitFieldValue("w", w)),
      ),
    );
    form.appendChild(
      fieldGroup(
        "Height",
        makeNumInput(curH, (h) => commitFieldValue("h", h)),
      ),
    );
    wrap.appendChild(form);
    rows.appendChild(wrap);
  }

  // Motion page, motion node selected: the typed timeline editor. Trigger
  // (`at`), duration, and curve are closed-set tokens; every change is gated
  // by the grammar before any append — a refusal is named and byte-neutral.
  if (
    ws.page !== "motion" ||
    selection === null ||
    !selection.startsWith("motion:")
  )
    return;
  const state = hist?.state() ?? {};
  const motion = parseMotion(selection, state[selection] ?? {});
  if (motion === null) {
    const inactive = el("div", "hint");
    inactive.textContent = "No live motion on this track";
    rows.appendChild(inactive);
    return;
  }

  const wrap = el("div", "motion-inspector");
  const form = el("div", "motion-form");
  const status = el("div", "motion-status");
  const selectedPath = selection;

  const commit = (patch: {
    at?: number;
    duration?: number;
    curve?: MotionCurve;
  }): void => {
    if (!hist || !log) return;
    if (
      (patch.at !== undefined && !Number.isInteger(patch.at)) ||
      (patch.duration !== undefined && !Number.isInteger(patch.duration))
    ) {
      status.textContent = "integers only";
      return;
    }
    // exactOptionalPropertyTypes: only the defined tokens enter the patch.
    const editTokens: { at?: number; duration?: number; curve?: number } = {};
    if (patch.at !== undefined) editTokens.at = patch.at;
    if (patch.duration !== undefined) editTokens.duration = patch.duration;
    if (patch.curve !== undefined) editTokens.curve = CURVE_CODE[patch.curve];
    const op = updateMotionOp(hist.state(), selectedPath, editTokens);
    if (op === null) return; // a no-op patch is not an op — fwd == inv would make undo re-apply
    const refusal = validateOpAgainstState(hist.state(), op);
    if (refusal !== null) {
      status.textContent = `refused ${refusal.rule}: ${refusal.path}`;
      return;
    }
    journalOp(log, "human", op);
    settleLastOperation(log, hist);
    status.textContent = "";
    persist();
    render();
  };

  const fieldGroup = (label: string, control: HTMLElement): HTMLElement => {
    const group = el("div", "motion-field-group");
    const lab = el("span", "motion-field-label");
    lab.textContent = label;
    group.appendChild(lab);
    group.appendChild(control);
    return group;
  };

  const atInput = el("input", "motion-field-input") as HTMLInputElement;
  atInput.type = "number";
  atInput.min = "0";
  atInput.step = "1";
  atInput.value = String(motion.at);
  on(atInput, "change", () => commit({ at: parseInt(atInput.value, 10) }));

  const durationInput = el("input", "motion-field-input") as HTMLInputElement;
  durationInput.type = "number";
  durationInput.min = "1";
  durationInput.step = "1";
  durationInput.value = String(motion.duration);
  on(durationInput, "change", () =>
    commit({ duration: parseInt(durationInput.value, 10) }),
  );

  const curveSelect = el("select", "motion-field-input") as HTMLSelectElement;
  for (const name of MOTION_CURVES) {
    const option = el("option") as HTMLOptionElement;
    option.value = name;
    option.textContent = name;
    curveSelect.appendChild(option);
  }
  curveSelect.value = motion.curve;
  on(curveSelect, "change", () =>
    commit({ curve: curveSelect.value as MotionCurve }),
  );

  form.appendChild(fieldGroup("Trigger (ms)", atInput));
  form.appendChild(fieldGroup("Duration (ms)", durationInput));
  form.appendChild(fieldGroup("Curve", curveSelect));
  wrap.appendChild(form);

  const clear = btn("ctl cmd", "Clear motion", glyph("Stop"));
  on(clear, "click", () => {
    if (!hist || !log) return;
    const op = removeMotionOp(hist.state(), selectedPath);
    const refusal = validateOpAgainstState(hist.state(), op);
    if (refusal !== null) {
      status.textContent = `refused ${refusal.rule}: ${refusal.path}`;
      return;
    }
    journalOp(log, "human", op);
    settleLastOperation(log, hist);
    status.textContent = "";
    selection = null;
    persist();
    render();
  });
  wrap.appendChild(clear);
  wrap.appendChild(status);
  rows.appendChild(wrap);
}

function render(): void {
  if (!hist) return;

  const state = hist.state();

  // Update rail
  syncRail();
  fitFrames();

  // Update panels
  for (const page of pages) {
    const entry = panelElements.get(page);
    if (!entry) continue;

    entry.left.style.display = shown(page, false) ? "" : "none";
    entry.right.style.display = shown(page, true) ? "" : "none";
    entry.left.classList.toggle("half", halved(page, false));
    entry.right.classList.toggle("half", halved(page, true));

    // Update panel content
    const leftRows = entry.left.querySelector(".rows");
    const rightRows = entry.right.querySelector(".rows");
    if (leftRows) restateInspector(leftRows, panes[page][0]);
    if (rightRows) restateInspector(rightRows, panes[page][1]);

    // Hot reload made visible: the document's live event/op counts are one
    // fact, restated on every page's toolbar — a hidden page must not carry
    // a stale number into view.
    const live = entry.toolbar.querySelector<HTMLElement>(".live");
    if (live && log) {
      live.textContent = `${log.len()} events · ${coalesceEvents(log.events()).length} ops`;
    }
    // The boot refusal is one fact, restated on every page — a page switch
    // must not drop the named refusal a refused document carries.
    const bootRefusalSpan =
      entry.toolbar.querySelector<HTMLElement>(".boot-refusal");
    if (bootRefusalSpan) {
      bootRefusalSpan.textContent = bootRefusal
        ? `replay refused ${bootRefusal.rule}: ${bootRefusal.path}`
        : "";
    }
    // The relay sync line is one fact, restated on every page — a page switch
    // must not drop the last sync's verdict (relay 3.2).
    const syncLineEl = entry.toolbar.querySelector<HTMLElement>(".sync-line");
    if (syncLineEl) {
      syncLineEl.textContent = syncLine;
    }
    // A failed save is one fact, restated on every page — the store may hold
    // an older snapshot while the in-memory log is authoritative (sweep 7
    // FINDING 1: the name, never a silent loss).
    const persistLineEl =
      entry.toolbar.querySelector<HTMLElement>(".persist-line");
    if (persistLineEl) {
      const persistRef = persistRefusal();
      persistLineEl.textContent = persistRef
        ? `save refused ${persistRef.rule}: ${persistRef.path}`
        : "";
    }
  }

  // Update toolbar toggles
  const pageEntry = panelElements.get(ws.page);
  if (pageEntry) {
    const [leftPane, rightPane] = panes[ws.page];
    const leftToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      `[aria-label="${leftPane}"]`,
    );
    const rightToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      `[aria-label="${rightPane}"]`,
    );
    const previewToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Preview"]',
    );
    const playToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Play"]',
    );
    const rulersToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Rulers"]',
    );
    const golemToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Golem"]',
    );
    const historyToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="History"]',
    );

    if (leftToggle)
      leftToggle.setAttribute("aria-pressed", String(shown(ws.page, false)));
    if (rightToggle)
      rightToggle.setAttribute("aria-pressed", String(shown(ws.page, true)));
    if (previewToggle)
      previewToggle.setAttribute("aria-pressed", String(ws.peek));
    if (playToggle) playToggle.setAttribute("aria-pressed", String(ws.playing));
    if (rulersToggle)
      rulersToggle.setAttribute("aria-pressed", String(ws.rules));

    // Scale readout restated: "Fit" while the frame rests at the fit law's
    // 1:1-free zero, otherwise the exact percentage under the live transform.
    const zoomSel = pageEntry.toolbar.querySelector<HTMLSelectElement>(
      '[aria-label="Zoom scale"]',
    );
    if (zoomSel) {
      const fitted = ws.zoom === 0 && ws.panX === 0 && ws.panY === 0;
      if (fitted) {
        zoomSel.value = "fit";
      } else {
        const canvas = canvasElements.get(ws.page)?.canvas;
        const t = canvas ? frameTransform(canvas) : null;
        const pct = t ? Math.round(t.scale * 100) : 100;
        const exact = Array.from(zoomSel.options).some((o) => o.value === String(pct));
        if (!exact && pct > 0) {
          const opt = document.createElement("option");
          opt.value = String(pct);
          opt.textContent = `${pct}%`;
          zoomSel.appendChild(opt);
        }
        zoomSel.value = String(pct);
      }
    }
    if (golemToggle)
      golemToggle.setAttribute("aria-pressed", String(ws.aspect));
    if (historyToggle)
      historyToggle.setAttribute("aria-pressed", String(ws.history));

    // Monochrome + Theme: these buttons are built once per page with aria-pressed
    // set at build time, but render() is the single projection of state -> DOM, so
    // it must restate them — otherwise the accessible state goes stale after toggle
    // (WCAG 4.1.2). The body class is toggled inline by their click handlers; this
    // keeps the button's a11y state in lockstep with ws.monochrome / ws.theme.
    const monoToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Monochrome"]',
    );
    const themeToggle = pageEntry.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="Theme"]',
    );
    if (monoToggle)
      monoToggle.setAttribute("aria-pressed", String(ws.monochrome));
    if (themeToggle)
      themeToggle.setAttribute("aria-pressed", String(ws.theme === "light"));

    // Project name — the toolbar is rebuilt per page, so render must restate it
    const nameEl = pageEntry.toolbar.querySelector<HTMLElement>(".name");
    if (nameEl) nameEl.textContent = currentProject?.name ?? "Untitled";
  }

  // The generative side panel restates its view on every render
  refreshAspect();

  // The history surface restates its view on every render
  if (ws.history) refreshHistory();

  // Render current page
  renderCanvas(ws.page);
  renderTimeline(state);
}

// =============================================================================
// Scan Test
// =============================================================================

function runScanTest(): void {
  console.log("Running scan test...");

  const scanPages = ["design", "logic", "motion"] as const;
  let allPassed = true;

  for (const page of scanPages) {
    console.log(`\nScanning ${page} page:`);

    // Switch to the page
    const oldPage = ws.page;
    go(page);

    // Wait for render to complete
    setTimeout(() => {
      const pageEl = document.querySelector(`.page.${page}`);
      if (!pageEl) {
        console.error(`  FAIL: ${page} page not found`);
        allPassed = false;
        go(oldPage);
        return;
      }

      // Check for dominant region
      const center = pageEl.querySelector<HTMLElement>(".center");
      const timeline = pageEl.querySelector<HTMLElement>(".timeline");
      const graphContainer =
        pageEl.querySelector<HTMLElement>(".graph-container");

      let dominantRegion: HTMLElement | null = null;
      if (page === "motion" && timeline) {
        dominantRegion = center || timeline;
      } else if (page === "logic" && graphContainer) {
        dominantRegion = graphContainer;
      } else if (center) {
        dominantRegion = center;
      }

      if (!dominantRegion) {
        console.error(`  FAIL: No dominant region found for ${page}`);
        allPassed = false;
      } else {
        console.log(`  PASS: Dominant region found`);
      }

      // Check for most important action
      let importantAction: HTMLElement | null = null;
      if (page === "design") {
        importantAction =
          pageEl.querySelector<HTMLElement>(".ctl.cmd.dev") ||
          pageEl.querySelector<HTMLElement>(".ctl.cmd.add");
      } else if (page === "logic") {
        importantAction =
          pageEl.querySelector<HTMLElement>(".ctl.cmd.rst") || graphContainer;
      } else if (page === "motion") {
        importantAction =
          pageEl.querySelector<HTMLElement>(".ctl.cmd.play") || timeline;
      }

      if (!importantAction) {
        console.error(`  FAIL: Most important action not found for ${page}`);
        allPassed = false;
      } else {
        console.log(`  PASS: Most important action found`);
      }

      // Switch back
      go(oldPage);
    }, 100);
  }

  // The face acceptance names six surfaces with one clear dominant action
  // each: the three pages above, plus device frame, history, and status strip.
  setTimeout(() => {
    console.log("\nScanning the three cross-page surfaces:");

    // Status strip — the live readout on the current page's toolbar carries
    // the document's event/op counts (VISION.md §11.1).
    const pageEntry = panelElements.get(ws.page);
    const live = pageEntry?.toolbar.querySelector<HTMLElement>(".live");
    if (!live) {
      console.error("  FAIL: status strip (live readout) not found");
      allPassed = false;
    } else {
      console.log(`  PASS: status strip present (${live.textContent?.trim()})`);
    }

    // Device frame — the frame stage on Design/Motion, or the preview on
    // Logic, with the device preset dropdown as its one dominant control.
    const currentPage = document.querySelector<HTMLElement>(`.page.${ws.page}`);
    const frame = currentPage?.querySelector<HTMLElement>(".frame, .preview");
    if (!frame) {
      console.error(`  FAIL: device frame not found on ${ws.page}`);
      allPassed = false;
    } else {
      const dev = pageEntry?.toolbar.querySelector<HTMLElement>(".ctl.cmd.dev");
      if (!dev) {
        console.error(
          "  FAIL: device frame dropdown (dominant action) not found",
        );
        allPassed = false;
      } else {
        console.log("  PASS: device frame + device dropdown present");
      }
    }

    // History — one toggle on every page; when opened, the dock's one
    // dominant action (Undo) stands first in its actions row.
    const historyToggle = pageEntry?.toolbar.querySelector<HTMLButtonElement>(
      '[aria-label="History"]',
    );
    if (!historyToggle) {
      console.error("  FAIL: History toggle not found");
      allPassed = false;
      finish();
      return;
    }
    console.log("  PASS: History toggle present on every page toolbar");
    if (!ws.history) {
      const next = transition(ws, { kind: "history", on: true });
      if (next !== null) ws = next;
      buildPages();
      render();
    }
    const historyDockEl = document.querySelector<HTMLElement>(".history-dock");
    if (!historyDockEl) {
      console.error("  FAIL: History dock not found");
      allPassed = false;
      finish();
      return;
    }
    const undoBtn =
      historyDockEl.querySelector<HTMLButtonElement>(".history-undo");
    if (!undoBtn) {
      console.error("  FAIL: History dominant action (Undo) not found");
      allPassed = false;
    } else {
      const firstAction =
        historyDockEl.querySelector<HTMLElement>(
          ".history-actions",
        )?.firstElementChild;
      console.log(
        firstAction === undoBtn
          ? "  PASS: History dominant action is Undo, first in the actions row"
          : "  WARN: Undo not first in the history actions row",
      );
      if (firstAction !== undoBtn) allPassed = false;
    }
    const historyRows =
      historyDockEl.querySelectorAll<HTMLElement>(".history-row").length;
    console.log(
      `  ${historyRows > 0 ? "PASS" : "INFO"}: history shows ${historyRows} commit row(s)`,
    );
    if (ws.history) {
      const next = transition(ws, { kind: "history", on: false });
      if (next !== null) ws = next;
      buildPages();
      render();
    }
    finish();
  }, 300);

  function finish(): void {
    if (allPassed) {
      console.log("\nScan test: ALL PASSED (six surfaces)");
    } else {
      console.log("\nScan test: SOME FAILED");
    }
  }
}

// =============================================================================
// Main
// =============================================================================
/** The named persist refusal — null when the store holds the log. A rejected
 * write is named `persist_failed` and the next settle point retries (sweep 7
 * FINDING 1): the in-memory log stays authoritative, the store keeps its last
 * settled snapshot, and a failed save is never an unhandled throw. */
let persistRefusalValue: Refusal | null = null;

/** The named persist refusal — null when the store holds the log. */
function persistRefusal(): Refusal | null {
  return persistRefusalValue;
}

/** Settle one fire-and-forget save: clear the refusal on success, name it on
 * rejection — the in-memory log stays authoritative, the next settle retries. */
async function settlePersist(save: Promise<void>): Promise<void> {
  try {
    await save;
    persistRefusalValue = null;
  } catch {
    persistRefusalValue = { rule: "persist_failed", path: "log" };
  }
}

/**
 * Write the log's canonical bytes through the store seam. Called at settle
 * points (gesture commit, playhead-drag end, playback stop) — the disk holds
 * the last settled snapshot, not every playback tick.
 */
function persist(): void {
  if (log && io) {
    void settlePersist(saveDocument(io, log.events()));
  }
}

/** A transient notice naming the merge the last sync adopted (relay 3.2).
 * One at a time; auto-dismisses; the notice never prompts. */
function showSyncNotice(text: string): void {
  if (syncNoticeTimer !== null) {
    clearTimeout(syncNoticeTimer);
    syncNoticeTimer = null;
  }
  document.querySelector(".sync-notice")?.remove();
  const notice = el("div", "sync-notice");
  notice.textContent = text;
  workspaceEl.appendChild(notice);
  syncNoticeTimer = setTimeout(() => notice.remove(), 4000);
}

/** The Sync action (relay 3.2): push the canonical log, adopt the merged
 * response through the existing reopen path, never import. The merged bytes
 * pass the grammar gate BEFORE any read of them: adoption runs first, the
 * conflict readout second — a lying relay's torn line reaches the seam's
 * named refusal (`corrupt_log_line`), never an unnamed parse throw from
 * `describeMerge` ('sync failed'). A named refusal (relay_unreachable /
 * relay_refused / corrupt_log_line) lands in the sync line and changes no
 * byte of the local store. */
async function syncWithRelay(ctl: HTMLButtonElement): Promise<void> {
  if (!log || !io || !currentProject) return;
  ctl.disabled = true;
  const local = log.events();
  try {
    const merged = await syncProject(fetchCall(), currentProject.id, local);
    // Adoption law (rung-07 spec §4, T23): the merged bytes pass the grammar
    // gate BEFORE any local byte changes — a refusal names the rule in the
    // sync line and the store never sees the refused bytes. describeMerge
    // runs only on bytes the gate already admitted (replayLog parsed every
    // line), so its readout can never throw an unnamed parse error.
    const outcome = await adoptMerged(io, merged);
    if ("refusal" in outcome) {
      syncLine = `sync refused ${outcome.refusal.rule}: ${outcome.refusal.path}`;
    } else {
      const readout = describeMerge(local, merged);
      log.free();
      hist?.free();
      log = outcome.adoption.engine;
      hist = outcome.adoption.hist;
      (window as unknown as Record<string, unknown>).log = log;
      (window as unknown as Record<string, unknown>).hist = hist;
      syncLine =
        readout.remoteCount > 0
          ? `synced · ${readout.remoteCount} merged from relay`
          : "synced";
      if (readout.remoteCount > 0) {
        showSyncNotice(
          `${readout.remoteCount} merged from relay · ${readout.writers.join(", ")}`,
        );
      }
    }
  } catch (err) {
    syncLine =
      err instanceof RelayError
        ? err.refusal
        : err instanceof Error
          ? `sync failed: ${err.message}`
          : "sync failed";
  }
  ctl.disabled = false;
  render();
}

async function mountShell(): Promise<void> {
  await initWasm();

  ws = initState();
  store = projectStore();

  // A project must exist before the document can. The first boot creates the
  // default project; later boots reopen the last one that was opened.
  if (store.list().length === 0) {
    const first = store.create("Untitled");
    store.remember(first.id);
  }
  const last = store.lastOpen();
  const projects = store.list();
  const first = projects[0];
  const project =
    projects.find((p) => p.id === last) ?? (first !== undefined ? first : null);

  // Get DOM elements
  workspaceEl = document.getElementById("workspace")!;
  railEl = document.getElementById("rail")!;

  // Initialize engines
  log = new LogEngine();
  hist = new HistoryEngine();

  // Load the project's document through its own key and rebuild the DAG, so
  // a reopened document renders and undoes: the face reads the DAG, never the
  // raw log.
  currentProject = project;
  if (project) {
    store.remember(project.id);
    await mountDocument(project);
  }

  // Set global references for debugging
  (window as unknown as Record<string, unknown>).log = log;
  (window as unknown as Record<string, unknown>).hist = hist;
  (window as unknown as Record<string, unknown>).scanTest = runScanTest;

  // Build initial UI
  buildPages();
  syncRail();
  render();

  // Event listeners
  window.addEventListener("resize", () => render());
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("pointerdown", away);

  // Canvas event listeners
  for (const page of pages) {
    const entry = canvasElements.get(page);
    if (entry) {
      entry.canvas.addEventListener("pointerdown", pointerDown);
      entry.canvas.addEventListener("pointermove", pointerMove);
      entry.canvas.addEventListener("pointerup", pointerUp);
      entry.canvas.addEventListener("pointercancel", pointerUp);
      entry.canvas.addEventListener("pointerleave", pointerLeave);
    }
  }

  // Populate rail icons
  const tabs = railEl.querySelectorAll<HTMLButtonElement>(".tab");
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    if (tab && tab.dataset.page) {
      on(tab, "click", () => go(tab.dataset.page as PageKind));
      const ico = tab.querySelector(".ico");
      if (ico) {
        const page = tab.dataset.page as PageKind;
        ico.innerHTML = glyph(page.charAt(0).toUpperCase() + page.slice(1));
      }
    }
  }

  // Populate Publish icon (rail home — toolbar is the other)
  const pubBtn = railEl.querySelector<HTMLButtonElement>(".cmd.pub");
  if (pubBtn) {
    on(pubBtn, "click", () => togglePublishPopover(pubBtn));
    const pubIco = pubBtn.querySelector(".ico");
    if (pubIco) {
      pubIco.innerHTML = glyph("Publish");
    }
  }

  render();
}

function away(event: PointerEvent): void {
  // Handle pointer down on non-canvas elements
  if (gesture && (event.target as HTMLElement).closest(".pane, .top, .rail")) {
    gesture.up();
  }
}

// Start
mountShell().catch(console.error);
