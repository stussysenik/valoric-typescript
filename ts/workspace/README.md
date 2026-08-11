# ts/workspace/ — the GUI shell / product face (car-part: studio)

OWNS:
The Resolve-style page model (D24) and product face. `shell.ts` is the shell:
three purpose-built pages (Design/Logic/Motion) switched by a bottom rail, each
with its own toolbar/panels/canvas-with-device-frame; owns the document DAG, the
`WorkspaceState`, all edit writers (the edit wave's seven modules:
`edit-direct.ts` `DirectDrag`, `edit-inspector.ts` `commitField`,
`edit-layers.ts`, `edit-graph.ts` `addNodeOp`/`wireOp`, `edit-timeline.ts`,
`edit-motion.ts` `scrub`/`setSpeed`, `edit-undo.ts`), the read docks
(timing/golem), the play clock, the relay/sync seam, and the publish/Flutter/React
emit paths. `statechart.ts` owns the one state machine (`class`-less:
`transition`, `dup`, `WorkspaceState`, `ShellEvent`, `PageKind`, `PanelState`) —
the only writer of the four panel arrays and the page/frame/region fields.
`commands.ts` owns the command registry (`registryForPage`, `resolveCommand`,
`pageIdFor`, `panelIdsForPage`, `COMMON`, `CommandId`, `CommandRow`).
`history.ts` owns the history dock (`createHistoryDock`, `HistoryView`, `HistoryApi`).
`graph.ts` owns the Logic graph projection (`graphNodes`, `parseEndpoint`,
`GraphNode`). `representations.ts` owns the treatment workbench view-model seam
(`phaseRailView`, `treatmentBoardView`, `handoffView` — pure projections).
`gate.ts` owns the workspace gate criteria (`runWorkspaceGate`, `gateLines`,
`GateCheck`).

REFUSES:
- Will not mutate a region field in place — `dup`/`transition` are the one copy
  literal and one writer (proven by the gate).
- Will not carry a command a page doesn't own (`resolveCommand` refuses unknown
  ids/labels).
- Will not let the page move the parallel panel regions or view toggles
  (page-swap stability, proven).
- Will not certify first render <100ms, visual quality, or the kid-bar scenarios —
  these are printed `NOT PROVEN`, never green-gated.
- Will not write document state in the shell — the shell reads the DAG, never the
  raw log for edits; the seven edit writers journal, nothing is re-derived.

INTERFACE:
Neighbors import from `ts/workspace/statechart.ts`: `transition`, `dup`,
`WorkspaceState`, `ShellEvent`, `PageKind`, `PanelState`, `ViewToggle`. From
`ts/workspace/commands.ts`: `registryForPage`, `resolveCommand`, `pageIdFor`,
`panelIdsForPage`, `COMMON`, `CommandId`, `CommandRow`. From
`ts/workspace/history.ts`: `createHistoryDock`, `HistoryView`, `HistoryApi`. From
`ts/workspace/graph.ts`: `graphNodes`, `parseEndpoint`, `GraphNode`. From
`ts/workspace/representations.ts`: `phaseRailView`, `treatmentBoardView`,
`handoffView`. From `ts/workspace/gate.ts`: `runWorkspaceGate`, `gateLines`. The
shell itself is the consumer of `ts/canvas/*` and the edit-wave modules.

DONE-LIST:
Mechanically proven, with gates:
- `node --experimental-strip-types --test ts/workspace/test-gate.ts` — workspace
  gate (13 criteria: rail switcher, page-swap stability, toolbar controls, panel
  toggle, device frame, frame-label Face Law, graph empty structure, timeline
  ruler, publish two-homes, four-state CSS, Face Law strings, view states, scan
  test; plus 3 `NOT PROVEN` lines).
- `node --experimental-strip-types --test ts/workspace/test-statechart.ts` — the
  machine's copy literal is the one writer, refuses no declared event, never
  mutates in place.
- `node --experimental-strip-types --test ts/workspace/test-commands.ts` —
  registry rows, id uniqueness, resolve-by-label, refusal of foreign commands.
- Plus the edit-wave tests: `test-edit-direct.ts`, `test-edit-graph.ts`,
  `test-edit-inspector.ts`, `test-edit-layers.ts`, `test-edit-motion.ts`,
  `test-edit-timeline.ts`, `test-edit-undo.ts`; and `test-fit.ts`,
  `test-navigation.ts`, `test-play.ts`, `test-persist-seam.ts`,
  `test-read-golem.ts`, `test-read-timing.ts`, `test-representations.ts`,
  `test-scan.ts`, `test-sync-adopt.ts`, `test-timeline.ts`, `test-view-state.ts`,
  `test-hot-reload-gate.ts` (all under `ts/workspace/`).
