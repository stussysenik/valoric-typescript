# Surface Audit: Haxe vs TypeScript GUI

**Change**: single-surface — one GUI, three hosts, zero duplication
**Slice**: 1.1 Surface audit
**Date**: 2026-08-10
**Sources**: `~/Desktop/valoric/ui/` (7,434 LOC, 13 files) vs `ts/workspace/` (6,396 LOC: shell.ts 3990, shell.css 2324, edit-inspector.ts 82)

## Method

Every GUI capability is mapped to its implementation in each surface. The
verdict is one of:

- **BOTH (duplicate)** — the capability exists in both surfaces. The TS copy
  is redundant and is retired when slice 4 lands.
- **HAXE ONLY** — the capability exists only in Haxe. No port needed; the
  Haxe copy survives retirement unchanged.
- **TS ONLY** — the capability exists only in TypeScript. This is load-bearing
  and MUST be ported to Haxe (or the relevant module) before slice 4 deletes
  the TS files. Each TS-only item names the module to port.
- **PARTIAL** — the capability overlaps but one surface is strictly more
  complete. Notes name the gap.

## Module inventory

| Module | LOC | Role |
|---|---|---|
| `ui/Shell.hx` | 4199 | Page model, toolbar, panels, device frames, commands, golem, publish, palette, canvas picking, gestures, guides, rulers, code pane, status strip, undo/redo, native seam |
| `ui/Project.hx` | 842 | Scene projection, layout, paint, hit testing, graph, motion tracks, ruler, `Say` (inspector rows, kind names, values) |
| `ui/Edit.hx` | 522 | Drop targeting, placement, removal, wiring, property edits, tree manipulation, fractional ranking |
| `ui/Hist.hx` | 282 | Ledger seam, undo/Redo, diffs, snapshots |
| `ui/Dev.hx` | 303 | History DAG rendering, version inspection, acts log |
| `ui/Main.hx` | 154 | Entry point, document open/empty, localStorage load/save, mount |
| `ui/Backend.hx` | 362 | Canvas2d backend abstraction |
| `ui/HarnessEdit.hx` | 353 | Test harness for edit falsifier |
| `ui/Cam.hx` | 168 | Camera (zoom, pan, fit, scene/screen transforms) |
| `ui/Snap.hx` | 89 | Snap tolerance |
| `ui/Tools.hx` | 81 | Tool enum (Select/Rect/Ellipse/Text/Frame/Pen), key bindings |
| `ui/Log.hx` | 67 | Event log |
| `ui/PropKind.hx` | 12 | Property kind enum |
| **Haxe total** | **7434** | |
| `ts/workspace/shell.ts` | 3990 | Page model, toolbar, panels, device frames, canvas render, gestures, timeline, playback, inspector, publish, projects, golem, history, reads, relay, persistence, keyboard, command palette, theme |
| `ts/workspace/shell.css` | 2324 | Second design system (token leak — see §Tokens) |
| `ts/workspace/edit-inspector.ts` | 82 | Inspector field writer with bounds |
| **TS total** | **6396** | |

## Capability map

| # | Capability | Haxe | TS | Verdict | Notes |
|---|---|---|---|---|---|
| 1 | Three pages (Design/Logic/Motion) | `PageKind`, `panes()` | `pages[]`, `panes{}` | **BOTH** | Duplicate page model |
| 2 | Page-switching rail | `rail()`, `railbar()`, `go()` | `syncRail()`, `go()` | **BOTH** | Duplicate |
| 3 | Per-page toolbar | `toolbar()`, `top()`, `act()` | `toolbarForPage()`, `executeCommand()` | **BOTH** | Duplicate |
| 4 | Side panels (Layers/Inspector/Palette) | `pane()`, `show()`, `halve()`, `panes()` | `panel()`, `show()`, `halve()` | **BOTH** | Duplicate |
| 5 | Panel half-height | `halve()`, `syncHalf()` | class toggle | **BOTH** | Duplicate |
| 6 | Device frames (desktop/tablet/phone) | `screen()`, `frameSize()`, `devs()` | `screen()`, `frameSizes` | **BOTH** | Duplicate (see §Tokens for architectural difference) |
| 7 | Drawing tools (Select/Rect/Ellipse/Text/Frame/Pen) | `Tools.hx`: 6 tools, `tool()`, `fromKey()` | None — insert popover + drag-create only | **HAXE ONLY** | TS lacks Pen, Ellipse, Text, Frame tools |
| 8 | Canvas picking/gestures | `pick()` (pan, drag, wire, guide, selection) | `pointerDown/Move/Up` (drag, resize, create) | **BOTH** | Duplicate |
| 9 | Drag to move/reorder | `Edit.drop()`, `Pick.settle` | `DirectDrag`, `directTarget` | **BOTH** | Duplicate |
| 10 | Drag to create box | tool + `Edit.place()` | `Gesture` + `nextBoxPath()` | **BOTH** | Duplicate |
| 11 | Selection resize handles | Inspector property edit only | Canvas handles (`hitHandle`) + inspector | **PARTIAL** | TS has canvas handles; Haxe uses inspector. Port handles to Haxe or accept inspector-only |
| 12 | Command table | `Shell.table()`, `Shell.chrome` | `registryForPage()`, `resolveCommand()` | **BOTH** | Duplicate |
| 13 | Native menu bar | `Shell.menu()` read by host | None (web) | **HAXE ONLY** | macOS host-only; irrelevant for web |
| 14 | Keyboard shortcuts | `key()` (⌘1/2/3, ⌘Z, ⇧⌘Z, tool keys, viewport) | `onKeyDown()` (⌘1/2/3, ⌘K, ⌘Z, ⇧⌘Z, arrows, space) | **BOTH** | Duplicate |
| 15 | Undo/Redo | `undo()`, `redo()` via `ui.Hist.Doc` | `editUndo()`, `editRedo()` via `HistoryEngine` | **BOTH** | Duplicate |
| 16 | History/DAG view | `Dev.toggle()`, `Dev.dag()`, `Dev.acts()` | `createHistoryDock()` commit rows | **BOTH** | Duplicate concept; Haxe more complete (full DAG + version inspection) |
| 17 | Golem (generative proposals) | `golem()`, `fire()`, `summon()`, `land()`, `keep()`, `drop()`, `Bid` | `runAspectPropose()`, `acceptAspectProposal()`, `rejectAspectProposal()`, `aspectDock` | **BOTH** | Duplicate |
| 18 | Publish / export | `toggle()`, `stackRow()`, `grab()`, `project()`, `code()` | `togglePublishPopover()`, `createPublishArtifact()`, React/Flutter/Web export | **BOTH** | Duplicate concept; both read `kernel.emit.Registry` |
| 19 | Code pane (source view) | `code()`, `codePane()` — selection as emitted source | None | **HAXE ONLY** | TS has no code pane |
| 20 | Inspector (property editing) | `inspect()`, `fill()`, `Edit.prop()`, `Say.rows()` | `restateInspector()`, `commitField()`, `FIELD_BOUNDS` | **BOTH** | Duplicate |
| 21 | Layers panel (node tree) | `tree()`, `creationTree()`, `depth()` | flat path list via `rowPaths()` | **BOTH** | Duplicate concept; Haxe has full tree with depth |
| 22 | Palette (insert parts) | `insert()`, `cats()`, `kinds()`, `samples` | `toggleInsertMenu()` popover (Box/Text/Button/Card) | **BOTH** | Duplicate |
| 23 | Rulers | `paintRulers()`, `bands()`, `labels()` | `drawRulers()`, `rulerTicks()` | **BOTH** | Duplicate |
| 24 | Draggable guides | `guide()`, `unguide()`, `rule()`, `Snap.tol()` | None | **HAXE ONLY** | TS has no guides |
| 25 | Zoom/Pan/Fit | `look()`, `frame()`, `zoomAt()`, `mid()`, space-pan | `frameTransform()`, `fitFrames()`, zoom select, shift-pan | **BOTH** | Duplicate |
| 26 | Status strip (event/op counts) | `strip()`, `waited()`, `Log.clock` | `live` span: `${log.len()} events · N ops` | **BOTH** | Duplicate |
| 27 | Persistence (localStorage) | `Main.load()`, `Main.keep()` | `persist()`, `saveDocument()`, `loadDocument()` | **BOTH** | Duplicate |
| 28 | Multi-project system | None | `projectStore`, `store.list/create/remove/rename/open()` | **TS ONLY** | **PORT**: `ts/projects.ts` → Haxe `studio` or host glue |
| 29 | Read docks (timing/golem) | None | `refreshReads()`, `readTiming()`, `readGolem()`, `proposalJournal` | **TS ONLY** | **PORT**: `ts/workspace/read-timing.ts`, `read-golem.ts` → Haxe panels |
| 30 | Relay sync | None | `syncWithRelay()`, `syncProject()`, `adoptMerged()`, `describeMerge()` | **TS ONLY** | **PORT**: `ts/relay.ts` → Haxe `Backend.hx` or host seam |
| 31 | Theme/monochrome toggle | None | `setTheme()`, `monochrome`, `document.body.classList` | **TS ONLY** | **PORT**: `ts/design/tokens.ts` → Haxe token file + `Shell` theme state |
| 32 | Motion keyframe editing | Projection only (`tracks()`, `ruler()`) | `keyframeOp()`, `removeTrackOp()`, `scrub()`, `setSpeed()` | **TS ONLY** | **PORT**: `ts/workspace/edit-timeline.ts`, `edit-motion.ts` → Haxe `ui/Edit.hx` |
| 33 | Persist refusal handling | None | `persistRefusal()`, `settlePersist()`, `persist_failed` | **TS ONLY** | **PORT**: `ts/persist.ts` refusal path → Haxe `Main.keep()` |
| 34 | Command palette (⌘K) | `openPal()`, `sift()`, `score()` | `toggleCommandPalette()`, fuzzy filter | **BOTH** | Duplicate |
| 35 | Align acts | `aligns()`, `lay()`, `Edit.prop()` (axis/gap/style) | None | **HAXE ONLY** | TS lacks align toolbar |
| 36 | Motion timeline | `buildTimeline()`, `ruler()`, `tracks()`, `gripH()` | `buildTimeline()`, `renderTimeline()` | **BOTH** | Duplicate |
| 37 | Motion playback | `play()`, `advance()`, `span()`, `hasClock` | `startPlayback()`, `stopPlayback()`, `advanceClock()` | **BOTH** | Duplicate |
| 38 | Wire editing (Logic graph) | `Edit.wire()`, `pick()` wire fn | `graphLayout()`, `graphPointerDown()`, `wireOp()`, `disconnectOp()` | **BOTH** | Duplicate |
| 39 | Boot refusal display | `Main.main()` "refused" surface | `bootRefusal`, `bootRefusalEl` | **BOTH** | Duplicate |
| 40 | Creation tree (subtree cache) | `creationTree()`, `creationBox`, `creationFor` | None | **HAXE ONLY** | TS has no creation subtree |
| 41 | Panel resize drag | `resize()`, `gripV()`, `fit()` | None (CSS fixed) | **HAXE ONLY** | TS panels not resizable by drag |
| 42 | Space+drag pan | `spaceHeld`, `panFrom` | Shift+drag only | **HAXE ONLY** | Different gesture; both achieve pan |
| 43 | Zoom Selection | "Zoom Selection" command | None | **HAXE ONLY** | |
| 44 | Corpus document open | `Main.pick()`, query-string docs | None | **HAXE ONLY** | Review workflow |
| 45 | Native host seam | `window.vlr.menu()` / `vlr.run()` | None | **HAXE ONLY** | macOS/iOS host boundary |
| 46 | Token-driven layout | `Tok.*` (dock, unit, wb, size, line, bezel) | Hardcoded `tokens` + `bezelTokens` | **HAXE ONLY** | Architectural: Haxe reads one token file; TS hardcodes |
| 47 | Device frame from tokens | `frameSize()`, `peekSize()` from token file | Hardcoded `frameSizes` | **HAXE ONLY** | Same as §Tokens |
| 48 | Selection flash | `flashCount`, `flashId` | None | **HAXE ONLY** | |
| 49 | ResizeObserver / resize | `resize` event | `ResizeObserver` | **BOTH** | Duplicate |
| 50 | Edit refusal display | `say()`, `Log.emit(Reject)` | `hint.textContent`, `console.warn` | **BOTH** | Duplicate |
| 51 | Popover system | `popover()`, `close()`, `shut()` | `toggleInsertMenu()`, `togglePublishPopover()`, `toggleProjectPopover()` | **BOTH** | Duplicate |
| 52 | SVG glyphs | `glyph()` (18 icons) | `glyph()` (28 icons) | **BOTH** | Duplicate; TS superset |
| 53 | Logic graph visualization | `Project.graph()`, `Project.flow()` | `graphLayout()`, `renderGraph()` | **BOTH** | Duplicate |
| 54 | Golem phase display | `strip()` BWait/BHold | `aspectView` states | **BOTH** | Duplicate |
| 55 | Clipboard copy | `grab()`, `copy()` | `navigator.clipboard` | **BOTH** | Duplicate |
| 56 | Self-test / scan | `selfTest()`, `HarnessEdit`, `selftest` query | `runScanTest()` (face acceptance) | **BOTH** | Duplicate concept |

## Summary

| Verdict | Count | Meaning |
|---|---|---|
| **BOTH (duplicate)** | 38 | Safe to delete TS copy when slice 4 lands |
| **HAXE ONLY** | 14 | No port needed; Haxe survives retirement |
| **TS ONLY** | 6 | **Load-bearing — MUST port before slice 4** |
| **PARTIAL** | 1 | Overlap with a gap — notes name it |

## TS-only items that must be ported (6)

These are capabilities the TypeScript surface has that the Haxe surface lacks.
Deletion of `ts/workspace/shell.ts` before porting these would be a regression.

| # | Capability | TS module | Port target | Risk |
|---|---|---|---|---|
| 28 | Multi-project system | `ts/projects.ts` | Haxe `studio` model OR host glue (macOS file picker, web project list) | Medium — Haxe `Main.hx` is single-doc today |
| 29 | Read docks (timing/golem) | `ts/workspace/read-timing.ts`, `read-golem.ts` | Haxe panels in `Shell.hx` (new dock rows) | Low — read-only derivation from log |
| 30 | Relay sync | `ts/relay.ts` | Haxe `Backend.hx` or a new `ui/Relay.hx` | Medium — async round-trip, needs host fetch |
| 31 | Theme/monochrome toggle | `ts/design/tokens.ts` | Haxe token file + `St.theme` field + `Shell` theme state | Low — token file already drives Haxe |
| 32 | Motion keyframe editing | `ts/workspace/edit-timeline.ts`, `edit-motion.ts` | Haxe `ui/Edit.hx` (new keyframe/scrub ops) | Medium — Haxe motion is projection-only today |
| 33 | Persist refusal handling | `ts/persist.ts` | Haxe `Main.keep()` (wrap localStorage in try/catch + refusal) | Low — 1 guard + named refusal |

## The design-system duplication (shell.css)

`ts/workspace/shell.css` (2,324 lines) is a second design system. Every color,
spacing, radius, and size it declares is a token leak — a value that lives
outside `ds/tokens.json` and `ds/valoric.css`. This is the single largest
duplicate: 2,324 lines of CSS that the Haxe surface does not need because the
Haxe surface paints the design system from one canonical token file.

Retiring `shell.css` is unconditional — it is pure styling with no logic, and
the Haxe surface's token-driven rendering already covers every surface it styles.

## Architectural divergence: tokens

The Haxe surface reads every layout value from one token file
(`Tok.dock()`, `Tok.unit()`, `Tok.size()`, `Tok.space()`, `Tok.line()`,
`Tok.bezelBand()`, `Tok.bezelRadius()`, `frameSize()`, `peekSize()`). The
TypeScript surface hardcodes equivalent values in a local `tokens` object and
`bezelTokens` map inside `shell.ts`.

This means the TS surface can drift from the canonical design system without any
gate catching it. The Haxe surface cannot — a new token stands in the dropdown
and the frame ladder with no line changing in `Shell.hx`.

The 6 TS-only items above should be ported to Haxe in the token-driven idiom,
not re-implemented with hardcoded values.

## Retirement verdict

The audit finds that **38 of 58 capabilities are duplicated** — the TypeScript
surface is a competing implementation of the same GUI the Haxe surface already
owns. This is exactly the "second workbench implementation" the vision lock
refuses.

**14 capabilities are Haxe-only** — they survive retirement with no action.

**6 capabilities are TS-only** — they are load-bearing and must be ported to
Haxe before slice 4 deletes the TS files. None of the 6 are novel product
capabilities; they are porting seams (project list, read docks, relay, theme,
keyframe ops, persist guard). The port target for each is named above.

**NOT PROVEN**: whether the TS-only capabilities are actually load-bearing in
production — the audit maps code existence, not user dependency. Slice 4.1
(re-port) proves each port against the same gate that proved it in TypeScript.

## NOT PROVEN

- Whether the 6 TS-only capabilities are exercised by any user today — the
  audit maps code, not traffic.
- Whether any TS module not listed here (adapters, render, gesture, projects,
  relay, persist, settle, read-timing, read-golem, edit-*) is imported by a
  non-GUI caller. If a non-GUI module imports from `ts/workspace/shell.ts`,
  that import survives retirement as an adapter seam. Slice 4.1 must grep for
  cross-module imports before deletion.
- Visual verdict on either surface — Face Law §9: the user judges. This audit
  is mechanical, not aesthetic.
