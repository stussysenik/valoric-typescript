# Proposal: workspace (D24 respec)

> Decision dependencies: **D24** (proposed, user-originated 2026-07-27 — this
> change is its spec; the visual gate is where the user promotes or vetoes it) ·
> **D15** (agreed — target class) · **D1** (agreed — Haxe) · **D14** (agreed —
> live review is the user's). D19's taxonomy (DESIGN / PROTOTYPE / MOTION /
> DISTRIBUTE) survives; its one-slot shape is superseded by D24. Every structural
> claim cites `DOCS/READINGS.md` by entry heading.

## Why

The one-slot workspace (D19) failed its live review (task 7.1, 2026-07-27):
"experimental interface, not somewhere I would design full apps." The user's
verdict names the root cause: one swappable slot kept the shell static, so no
page ever committed to its purpose, and nothing on screen said "app design tool."

D24 replaces the one-slot model with the **Resolve page model**: a bottom rail
switches between completely purpose-built layouts, each with one dominant region,
collapsible side panels with labeled toolbar toggles, and a canvas that declares
"you are designing an app" on sight — device frames and wireframe starters,
never a blank void (READINGS: *DaVinci Resolve — page model & panel system*;
*Device frames as the production-app signifier*).

## What Changes

- **Bottom rail replaces the segmented mode switcher** — labeled icon buttons
  at the bottom edge of the screen, always visible, switching complete page
  layouts (Resolve model, READINGS: *DaVinci Resolve — page model*). The rail is
  ≤32px with icons+labels or icons-only via a right-click toggle.
- **Three purpose-built pages replace the one-slot workspace.** Each page
  (Design / Logic / Motion) has its own toolbar tuned to its mode, its own
  panel set, and its own dominant region — a complete workspace per workflow
  stage, not a slot swap (READINGS: *DaVinci Resolve — page model*: each page
  has a different interface toolbar reflecting its capabilities).
- **Side panels collapse via labeled toolbar toggles** — each page's toolbar
  carries show/hide toggles for its side panels, and the toggle is a labeled
  icon (never a bare glyph). Panels can switch between half-height and full-
  height via a toolbar button, reclaiming work area (READINGS: *DaVinci Resolve
  — page model*: panels collapse to half-height, not a hide/reveal menu).
- **The canvas carries device frames.** A new creation pre-places one desktop
  device frame (1200px width, per Framer: no zero-frame void). The toolbar
  carries a device preset dropdown (Phone / Tablet / Desktop). The frame label
  renders on canvas above the frame as chrome text — a single noun ≤32 chars
  doing the entire "you are designing an iPhone app" signaling (READINGS:
  *Figma & Sketch — frame presets as a tool mode*; *Device frames*).
- **The Logic page is a Fusion-class node graph.** The dominant region is the
  node graph (not a row list in a slot). Side panels carry the node palette and
  inspector. A preview frame (device-shaped) sits in the toolbar or beside the
  graph — always live (READINGS: *DaVinci Resolve — page model*: Fusion page
  has the Node Editor as the main work area).
- **DISTRIBUTE is still a toolbar verb with a popover** — unchanged from D19
  (READINGS: *Figma / Framer / Rive — publish surfaces*; still correct).
- **v0 page contents are structural.** Every page ships with real rows/columns/
  structure and zero rows where there is no data — never a sentence, never a
  roadmap note (Face Law). Editors are wave-4+ changes.
- **Visual gate before build**: the workspace is served and the user reviews
  it in their browser (D14) before any student session implements it; a second
  failure escalates D20 per its recorded fallback.

## Capabilities

### New Capabilities
- `workspace-shell`: the Resolve-style page layout law — bottom rail switcher,
  three purpose-built pages with per-page toolbars and panel sets, collapsible
  panels via labeled toolbar toggles, device-frame canvas, page always running.

### Modified Capabilities
- `canvas-projection`: `PageModality` requirement REMOVED (D19 already removed
  it; this respec affirms its removal). The projection fold, backend interface,
  evaluated stage, selection, accessibility and gate requirements stand
  unchanged — the substrate survived both vetoes (D13, D19).

## Impact

- `ui/Shell.hx` — D19 workspace shell is replaced by the D24 page model.
- `ui/Main.hx` — re-mounts the new shell. `ui/Backend.hx`, `ui/Project.hx`
  untouched (substrate stands).
- `ui/tests/audit.py` + `ui/verify_canvas.sh` — structural gates retargeted:
  bottom-rail switcher, per-page toolbar, collapsible-panel toggles, device-
  frame presence, scan-test checks (alignment lines, consistent spacing).
- `workbench.modes` token — kept; `workbench.pages` stays removed. ADDED:
  `workbench.pages.{design,logic,motion}.toolbar`, `.panels`, `.rail`.
- `data` change — wireframe starters and device-frame presets live in the IR
  registry, not hardcoded in the shell.

## Non-goals

- No node-graph editing semantics (typed ports, wires, evaluation) — the Logic
  page ships as a read-only node graph; editing is wave-4.
- No timeline editing (keyframes, scrubbing, motion-curve editor) — the Motion
  page ships as a read-only timeline; editing is wave-4.
- No publish/sync backend (`ship`), no IR editing (`edit`), no D18 `data` apps.
- No token-value changes — D16's amendment lives in `face` and gates on its
  own review.
- No production UI library adoption — D20 stays open.
