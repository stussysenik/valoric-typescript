# Design: workspace (D24 Resolve page model)

## Context

The one-slot workspace (D19) failed its live review: "experimental interface,
not somewhere I would design full apps." Root cause: one swappable slot kept
the shell static, so no page ever committed to its purpose. D24 replaces it
with the Resolve page model — a bottom rail switching complete purpose-built
layouts, per-page toolbars, collapsible side panels, and device frames on the
canvas (READINGS: *DaVinci Resolve — page model & panel system*; *Onlook —
visual editor anatomy*; *Device frames as the production-app signifier*).
The canvas substrate (backend algebra, pure projection, evaluated stage, hit
map, dirty-flag loop) survived both vetoes and is not touched.

## The shape — three purpose-built pages

Bottom rail (always visible, 28px with icons only, 40px with labels):

```
         [Design]  [Logic]  [Motion]   |           Publish
```

### Design page

```
┌─ Design toolbar (36) ──────────────────────────────────────────────────┐
│ Layers │ ◆ Counter    [Phone ▼] [Insert ▼]  []layers  []inspect  Publish│
├─ Layers (200 │ 0) ──┬─ Canvas ─────────────────────┬─ Inspector (240 │0)┤
│ Number  24px        │  ┌──────────────────────┐    │ Button  +1        │
│ Button +1  rows     │  │   Counter — Desktop  │    │  Label   +1       │
│                     │  │   ┌──────────────┐   │    │  Adds    1        │
│                     │  │   │  the app      │   │    │                   │
│                     │  │   │  running       │   │    │                   │
│                     │  │   └──────────────┘   │    │                   │
│                     │  │                      │    │                   │
│                     │  └──────────────────────┘    │                   │
├─ status (24) ───────┴──────────────────────────────┴───────────────────┤
│ 2 parts · 0 selected · 14.2 ms                                         │
└────────────────────────────────────────────────────────────────────────┘
```

Side panels (Layers, Inspector) are toggled via labeled icons in the toolbar.
Each panel has a collapse/expand state (half-height toggle at its top-right).
The canvas always shows a device frame — never a bare stage.

### Logic page

```
┌─ Logic toolbar (36) ────────────────────────────────────────────────────┐
│ Node palette │ ◆ Counter    [Phone ▼] [Run ▶]  []palette  []inspect    │
├─ Palette (160│0) ─┬─ Node Graph ─────────────────┬─ Inspector (240 │0) ─┤
│ Input             │   [graph nodes + wires]      │ Button  +1           │
│ Output            │   (read-only v0,             │  Label   +1          │
│ Logic             │    full editor wave 4)       │  Adds    1           │
│                   │                              │                      │
│                   ├─ Device preview ─────────────┤                      │
│                   │ ┌──────────────────────┐     │                      │
│                   │ │   phone frame         │     │                      │
│                   │ └──────────────────────┘     │                      │
├─ status (24) ─────┴──────────────────────────────┴─────────────────────┤
│ 2 parts · 0 selected · 14.2 ms                                         │
└────────────────────────────────────────────────────────────────────────┘
```

The node graph is the dominant region. A device preview frame sits in an
expandable panel below the graph (or docked to its side). The palette panel
lists node types; the inspector shows the selected node's properties.

### Motion page

```
┌─ Motion toolbar (36) ───────────────────────────────────────────────────┐
│ Layers │ ◆ Counter    [Phone ▼] [Play ▶]  []layers  []inspect          │
├─ Layers (200 │ 0) ─┬─ Canvas ─────────────────────┬─ Inspector (240│0) ─┤
│ Number  24px       │  ┌──────────────────────┐    │ Button  +1          │
│ Button +1  rows    │  │   Counter — Desktop   │    │  Label   +1         │
│                    │  │   ┌──────────────┐    │    │  Adds    1          │
│                    │  │   │  running      │    │    │                     │
│                    │  │   └──────────────┘    │    │                     │
│                    │  └──────────────────────┘    │                     │
├─ Timeline (120) ──┴──────────────────────────────┴─────────────────────┤
│ 00:00:00.00  │  [────────────────────────────────────]                  │
│ track 1 ─────┼──────────────────────────────────────────────────────────│
│ track 2 ─────┼──────────────────────────────────────────────────────────│
├─ status (24) ──────────────────────────────────────────────────────────┤
│ 2 parts · 2 tracks · 0 selected · 14.2 ms                              │
└────────────────────────────────────────────────────────────────────────┘
```

The canvas with device frame is the dominant region. The timeline sits in a
resizable bottom panel. The Layers panel lists nodes; the inspector shows the
selected node's motion properties.

## Region contract

The region set is closed per page; the DOM audit already fails a surface
outside it. Every control has exactly one home, named here before it exists.

| Page | Region | Role | Admits now | Arrives later |
|------|--------|------|------------|---------------|
| all | bottom rail | page switch + publish | four labelled icons · Publish at trailing edge | hidden-page preference |
| all | status strip | what is true now | part count · selection count · frame ms · kernel refusal text | sync state (ship) |
| all | popover (transient) | rows under a verb | URL grade rows · `Copy link` | remix/app grades (ship) |
| Design | toolbar | identity + tools | creation name · device preset dropdown · Insert button · panel toggles · Publish | golem prompt (D21) |
| Design | layers panel | structure as rows | one row per node · selection rendering | row reorder, add/delete (edit) |
| Design | canvas | creation in a device frame | live render · device frame chrome · presses · grammar-token highlight | direct manipulation ≤100ms (edit) |
| Design | inspector panel | properties of selection | read-only values · creation fallback | editable fields (edit) |
| Logic | toolbar | identity + controls | creation name · device preset · Run ▶ · panel toggles | step/breakpoint (edit) |
| Logic | palette panel | node types | named node category rows | drag-to-add (edit) |
| Logic | node graph | behaviors as graph | read-only node positions + wires | full graph editor (edit) |
| Logic | device preview | live output in frame | small device frame showing running app | size toggles |
| Logic | inspector panel | properties of selected node | read-only properties | editable fields (edit) |
| Motion | toolbar | identity + controls | creation name · device preset · Play ▶ · panel toggles | scrubber, speed control |
| Motion | layers panel | structure as rows | one row per node · selection | keyframe visibility |
| Motion | canvas | creation in a device frame | live render · device frame | scrubbed state |
| Motion | inspector panel | properties of selected | read-only motion properties | editable keyframes |
| Motion | timeline | time + tracks | time ruler · track rows (zero tracks = structure) | track editing, keyframe placement |

Undo/redo are commands in the registry (⌘Z/⇧⌘Z, edit wave) — commands own
no region.

## Goals / Non-Goals

**Goals:**
- Bottom rail switches three purpose-built pages (Design / Logic / Motion).
- Each page has its own toolbar, panel set, and dominant region.
- Side panels collapse via labeled toolbar toggles; panels have half-height
  toggle.
- Canvas always shows a device frame (one pre-placed on new creation).
- Device preset dropdown in the toolbar (Phone / Tablet / Desktop).
- The Logic page is a node graph (read-only v0, full editor wave 4).
- The Motion page has a timeline (read-only v0, full editor wave 4).
- DISTRIBUTE is a toolbar verb (`Publish`) with a popover — never a page.
- Selection stays one value rendered three ways per page.
- Every control's rest/hover/pressed/focused state legible from tokens.
- Acceptance = scan test: alignment lines, consistent spacing, one dominant
  region per page, most important action identifiable in a screenshot.

**Non-Goals:**
- No node-graph editing, no wire drawing, no timeline editing — v0 is
  read-only projections; editors are wave-4 changes.
- No publish/sync backend (ship), no IR editing (edit), no token-value
  changes (D16 waits in `face`), no UI library (D20 open).
- No custom page layouts or user-definable panels — fixed per-page layouts
  with collapsible toggles; custom layouts are a post-1.0 goal.

## Decisions

1. **Bottom rail, not a segmented control in the toolbar.** Resolve's page
   bar is at the bottom edge, always visible, thin, and switches the entire
   workspace — not one slot. The rail is the primary navigation; the toolbar
   is per-page (READINGS: *DaVinci Resolve — page model & panel system*).
   Alternative — keep the toolbar switcher — keeps the shell static;
   rejected per user verdict.
2. **Three pages, not N slots.** Design / Logic / Motion are three complete
   layouts. A future fourth page (e.g. a dedicated Data/Bindings page) adds
   a rail icon and its own layout; the region set scales by page, not by
   slot occupant (READINGS: *DaVinci Resolve — page model*: 7 pages, each
   a complete workspace). Alternative — N interchangeable slots — is the
   vetoed D19; rejected.
3. **Side panels toggle from the toolbar, not from a menu.** Resolve's
   interface toolbar has show/hide toggles for every panel, per page.
   Toggles are labeled icons, not bare glyphs (Resolve: "Show Icons and
   Labels" vs "Show Icons Only" via right-click). Panels collapse to
   half-height via a toolbar button before hiding (READINGS: *DaVinci
   Resolve — page model*). Alternative — menus or keyboard-only — fails
   discoverability; rejected.
4. **Device frame on every page.** The frame is the primary signifier that
   this is a production-app design tool. New creation pre-places a desktop
   frame (1200px, Framer model). Presets in the toolbar dropdown. Frame
   label on canvas is chrome text, noun ≤32 chars. The three form factors
   (phone/tablet/desktop) are the mandatory set (READINGS: *Figma & Sketch
   — frame presets as a tool mode*; *Device frames*; *Framer*).
   Alternative — bare stage — is the D19/D13 shape; rejected.
5. **Logic page is a node graph, not a row list in a slot.** Fusion's node
   editor is the dominant region of the page; the graph shows nodes and
   wires (read-only v0). A device preview frame shows the running output
   beside the graph. Alternative — rows in a bottom slot — is D19; rejected
   per user's "node-like logic" directive.
6. **Motion page has a timeline, not a slot.** The timeline sits in a
   resizable bottom panel below a device-framed canvas, matching Resolve's
   Edit page layout (timeline at bottom, viewer above). Alternative — rows
   in a slot — is D19; rejected.
7. **Page switch preserves selection and runtime snapshot.** Session state
   (selection, camera) survives page switches (READINGS: *tldraw — selection
   is session state*). The runtime snapshot continues evaluating on every
   page — the app always runs.
8. **Tokens**: `workbench.modes` kept; `workbench.pages` stays removed.
   ADDED: `workbench.rail` (height), `workbench.page.{design,logic,motion}`
   (per-page toolbar, panel dimensions, device-frame sizes).
   `ds/verify_ds.sh` stays green.
9. **Code seam**: `ui/Shell.hx` is replaced (the D19 workspace → D24 page
   model). `ui/Project.hx`, `ui/Backend.hx` and the kernel are untouched.

## Risks / Trade-offs

- [Second face failure at live review] → D20's recorded fallback escalates
  (re-open the chrome-library fork).
- [Three pages is more code than one slot] → each page shares the same
  substrate (backend, projection, evaluator, selection); the added surface
  is chrome-only (toolbar, panel layout, rail). Risk is bounded by the
  canvas substrate standing.
- [Device frames on every page consume canvas space] → the frame is the
  canvas in a design tool; clamping rules ensure the frame scales but never
  exceeds its container. The frame label is chrome, clipped by the frame
  boundary.
- [Node graph at v0 is read-only] → the read-only graph shows real
  structure (positions and wires where they exist, zero nodes = structured
  empty). Face Law: an empty surface shows its real structure, never a
  sentence. Full editor gates on wave 4.
- [Gate re-run binds the review port] → gate re-runs after the live review,
  never during (canvas NOTES N-gate1).

## Migration Plan

1. Student session implements only after the user approves this shape
   (D24 promoted).
2. D19 workspace shell is replaced; rollback = one revert of `ui/Shell.hx`.
3. `canvas` task 10 (live review) retargets to the D24 workspace face;
   the canvas change closes as substrate once its gate re-runs green.

## Open Questions

- D2 (styling) and D20 (library) stay open and untouched.
- D16's token values gate in `face` on the same review sitting.
- Device frame presets as typed IR tokens vs hardcoded sizes — decision
  deferred to the `data` change (D18), which adds the typed-size registry.
  v0 uses hardcoded sizes from a closed enum; the registry is additive.
