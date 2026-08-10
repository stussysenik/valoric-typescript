# Showcase Scope Recommendation (SR-5)

> The smallest SaaS-shaped app that exercises Valoric's **EXPRESSED** seams and
> avoids the **REFUSED** ones. Recommendation only — the domain choice is the
> user's (REVIEW sitting, T56 NOT PROVEN).

## Recommended shape: a single-workspace Task Board (Linear-lite)

A **task/project board** with a list view, a detail inspector, and a settings
screen — three routes, no rich text, no presence, no billing, no RBAC. It is
the smallest app that still reads like a SaaS product: a user opens it, sees a
list of records, drills into one, edits fields, undoes, and (offline) it all
works.

### Why this shape

| SaaS pattern | Status in this app | Seam used |
|---|---|---|
| Multi-panel workspace | EXPRESSED | `Shell.hx` `St` + `panes()` (toolbar + inspector) |
| Sidebar nav | EXPRESSED | `PageKind` + `NEach`-driven project list |
| Command palette | EXPRESSED | `commands.ts` registry (`edit.undo`, `publish`, view toggle) |
| Component/entity tree | EXPRESSED | `NodeKind` tree + `ChildEntry` |
| Routing / multi-screen | EXPRESSED | `NScreen` router — Board / Item / Settings screens |
| Undo history | EXPRESSED | `HistoryEngine` + `edit.undo`/`edit.redo` |
| List (small N) | EXPRESSED | `NEach` over a `TRec` list cell |
| Settings | EXPRESSED | `NStack` of `NInput` + `NButton`, `TRec` cell |
| Rich text | AVOIDED | no `NText` editing surface; single-line `NInput` only |
| Real-time presence | AVOIDED | no cursors, no avatars |
| Billing / RBAC | AVOIDED | no members screen, no plan, no roles |
| List virtualization | AVOIDED | small seed list (tens of rows), not thousands |

### Concrete spec

- **3 routes** (`NScreen` kids): `board` (default), `item/:key`, `settings`.
- **Data:** one `Cell` of `Ty.TList(TRec(...))` seeded with ~20 tasks; fields
  `key`, `title` (TStr), `status` (TStr: Todo/Doing/Done), `priority` (TInt).
- **Board screen:** an `NEach` over the task cell rendering rows; a `NGrid`
  header with a status filter (`FFilter` edge) and a sort control (`FSort`
  edge on `priority`). Tapping a row routes to `item/:key` (sets the router
  `at` cell).
- **Item screen:** `NText` title + `NInput` bound to the row's `title`/`status`
  via `APatch`/`ASet` actions; `NButton` "Done" → `AToggle`/`ASet`; delete →
  `ADrop`.
- **Settings screen:** `NStack` of `NInput` fields (workspace name, theme
  tokens) writing to a `TRec` cell; `NButton` "Reset" → restore `init`.
- **Left pane:** project list (`NEach`, 3-5 items) + New button (`AAppend`).
- **Right pane:** inspector reflecting the selected row's fields (read-only
  `NText` + `EdgeData` `project`/`count` lambdas — exercises `FProject`,
  `FCount`).

### Component count

~**14 top-level nodes** across 3 screens (within the `<100 LOC per unit`
budget when split by screen): 3 `NScreen`s, ~4 `NStack`/`NGrid` containers,
~4 `NEach` repeaters, ~8 `NText`/`NButton`, ~5 `NInput`. Plus ~6 `Cell`s,
~8 `EdgeData` wires (using `FSort`, `FFilter`, `FProject`, `FCount`, `FShowInt`),
and the `HistoryEngine` for undo.

### IR features exercised

`NodeKind` (all 9: stack/text/button/input/each/img/grid/screen + grid cols),
`ChildEntry` fractional `pos`, `Role` (RHead/RItem/RBody), `Ty.TRec` +
`TList`, `Cell` `init`+`from`, `EdgeData` with 4 `Fn` variants, `ActionData`
(`ASet`, `AToggle`, `AAppend`, `ADrop`, `APatch`, `AMove` for reordering),
`NScreen` router, `App.clock` (optional micro-motion on route transition),
and `HistoryEngine` undo.

### What this deliberately does NOT prove

- Rich/collaborative text, presence, billing, RBAC, or thousand-row
  virtualization — those are the REFUSED/STRESSED patterns this spec pushes to
  follow-on specs, not the showcase.

### Falsifier

Build it (the `generative-showcase` spec). If it renders the board, routes to
an item, edits a field, and the edit survives undo/redo — EXPRESSED seams are
adequate for a SaaS-shaped app at this scale. If any step needs a new
`NodeKind` or a second document model, that is a gap to rank in `gap-ranking.md`.
