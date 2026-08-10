# SaaS Reference Mapping (T56)

> Status: research artifact written against the **proposed** T56 `saas-reference`
> spec. Every pattern below is traced to a concrete `Ir.hx` construct, a named
> projection seam (`ts/canvas/render.ts`, `ts/workspace/commands.ts`,
> `ts/canvas/binding.ts`, `sibling/valoric/ui/Shell.hx`), or refused with a
> named rule. No pattern is left "unclear" (the SR-2 falsifier). Traces name
> `file:line`; if a seam does not yet exist, it says so — nothing is invented.

## Stated stance

Valoric's core document (`Ir.App`) is a **single typed tree of 9 closed node
kinds** plus a cell/edge graph. It is NOT a SaaS application model. Large SaaS
products (Linear, Notion, Figma, Vercel, GitHub) are *runtime shells* around a
document; Valoric *is* the document. So most "SaaS patterns" either (a) already
exist as IR primitives (tree, router, repeater, undo), (b) live one layer out in
a projection seam (panels, page nav, commands), or (c) are runtime/ephemeral and
refused from the core document into an **ephemeral projection seam** that never
round-trips through `fold(events)`.

---

## SR-1 / SR-2 — Pattern → seam traces

### 1. Multi-panel workspace — EXPRESSED (shell projection seam)
- **Trace:** `sibling/valoric/ui/Shell.hx:76-79` — `St.lopen`/`St.ropen` (one
  bool per side per page), `lhalf`/`rhalf` for half-height. `Shell.hx:300-304`
  `panes(page)` returns the two side panels a page carries (Design =
  `["Inspector","Layers"]`, Logic = `["Inspector","Palette"]`, Motion =
  `["Inspector","Layers"]`). The toolbar toggle, panel title, and resize
  separator are three renderings of this one pair (`Shell.hx:297-299`).
- **IR note:** The core `App` has no panel concept — `root` is one `Node` tree.
  Panels are chrome state in the Haxe `St`, not document state. This is correct
  by design: the workspace is a projection, the document is the product.

### 2. Sidebar nav — EXPRESSED (shell + command seams), STRESSED (hierarchy)
- **Trace:** Page nav is `Shell.hx:51` `PageKind {PDesign,PLogic,PMotion}` +
  `Shell.hx:179` `go(st,p)`. In TS, `ts/workspace/commands.ts:9-11`
  `page.design|logic|motion` rows + `ts/workspace/navigation.ts:3` `PAGES`
  array drive ⌘1-⌘9 style switching.
- **STRESSED:** Navigation is a flat 3-page enum — there is no hierarchical/
  nested sidebar nav tree in the IR or shell. A SaaS product with grouped nav
  sections (Linear's workspace → project → initiative) has no seam to stretch
  here; it would have to be modeled as a document-internal `RNav` tree
  (`Ir.hx:115`) or a new shell construct.

### 3. Command palette (⌘K) — EXPRESSED (command seam)
- **Trace:** `ts/workspace/commands.ts:75` `registryForPage(page)` is the one
  command table per page; `:110` `resolveCommand(page, idOrLabel)` dispatches by
  id or by title through one seam (D38). `COMMON` (`:65`) carries undo/redo/
  zoom/fit/rulers/publish across pages.
- **STRESSED/REFUSED (extensibility):** The registry is a closed `CommandId`
  union (`:8-25`). Adding a command is a code change, not data. A plugin-style
  palette (Vercel/Linear ship hundreds of commands) bends this closed union.

### 4. Component / entity tree — EXPRESSED (IR core)
- **Trace:** The document IS a tree. `Ir.hx:131-142` `NodeKind` nests via
  `ChildEntry` (`Ir.hx:123-129`: `id`, fractional `pos`, `k`, `role`).
  `Ir.hx:165-170` `Node {id,k,style,role}`. Walk/copy is total: `copyKind`
  (`:1140`), `firstText` (`:654`). A SaaS "component tree" (Figma layers,
  Linear sidebar list) maps directly to this `Node` tree.

### 5. Typed relationship graph — STRESSED
- **Trace:** `Ir.hx:158-163` `EdgeData {src, fn, dst, slot}` is a typed, gated
  graph (`Gate.G2Graph`, `:184`). `src` is `SCell|SField`, `dst` is a `NodeId`,
  `fn` is a closed `Fn`, `slot` is `SText|SLabel`.
- **STRESSED:** Edges are **data bindings** (cell→node slot), not general
  entity↔entity relationships. A Figma "component A variant-of component B" or
  GitHub "issue X blocks issue Y" is a relationship between two document
  entities — Valoric edges instead bind a *value* to a *rendering*. The graph
  exists; the relationship semantics do not. Modeling entity relationships
  requires either repurposing edges (bends their type contract) or a new
  first-class relationship construct.

### 6. Routing / multi-screen — EXPRESSED (IR core + render projection)
- **Trace:** `Ir.hx:140-141` `NScreen(at: CellId, kids)` — kids are screens in
  fractional order, `at` names a `TStr` cell holding the shown screen's id.
  `ts/canvas/render.ts:218-240` `getActiveScreenPrefix` reads router nodes
  (tag:7, `:222`) and `renderScene` (`:203`) filters to the active screen's
  descendants only.
- **STRESSED:** Routing is a flat string-id switch — no parametric routes
  (`/issue/:id`), no nested routes, no URL sync, no route guards. A SaaS with
  deep-linked screens bends this.

### 7. Rich / collaborative text — REFUSED (collaborative) / EXPRESSED (static)
- **EXPRESSED (static text):** `Ir.hx:133` `NText(content)` is a plain string.
  `ts/canvas/render.ts` draws any box with x/y/w/h — text is just a box the
  projection fills.
- **REFUSED (rich + collaborative):** There is no block model, no inline
  formatting, no spans. Collaborative text (multiplayer cursors, concurrent
  editing, CRDT) is **runtime/ephemeral** — it does not round-trip through
  `App`. Rule: **`projection_ephemeral_not_document`** (SR-4). Seam: ephemeral
  projection (see §SR-4). NText stays a single authored string; live collab
  layers above it in the projection, never in the document.

### 8. Settings — EXPRESSED (as a screen) / STRESSED (as typed schema)
- **EXPRESSED (UI):** A settings screen is an `NStack` of `NText` labels +
  `NInput(cell)` fields + `NButton` actions — all IR primitives. The data
  layer is a `Cell` with `Ty.TRec` (`Ir.hx:26`, `:78`).
- **STRESSED:** There is no settings-*specific* seam, no typed schema registry
  for "preferences," no per-user settings scope. Settings are just cells; the
  SaaS notions of "user vs. workspace settings," "feature flags," and
  "secret/env values" have no IR representation and belong to a projection or
  the ephemeral seam.

### 9. Member management + RBAC — REFUSED
- **Trace (data only):** A member list is an `NEach` over a `TRec` list cell —
  structurally expressible.
- **REFUSED (RBAC/authz):** Roles, permissions, sessions, and access decisions
  are runtime/ephemeral. They MUST NOT round-trip through `App`. Rule:
  **`projection_ephemeral_not_document`** (SR-4). Seam: ephemeral projection.
  Authz is a server/relay concern; putting it in the document would make the
  document carry security state that offline replay must never evaluate.

### 10. Billing / subscriptions — REFUSED
- **Trace:** None in IR. No plan/entitlement/invoice/subscription concept.
- **REFUSED:** Billing is external state (Stripe, usage metering) plus runtime
  entitlements. It is not document state. Rule:
  **`projection_ephemeral_not_document`** (SR-4). Seam: ephemeral projection,
  which may read an external billing service. Putting entitlements in the
  document would make offline forks carry billing state they must not act on.

### 11. Real-time presence — REFUSED
- **Trace:** None in IR. `App.clock` (`Ir.hx:181`) is a *document* clock
  (animation time, caller-supplied), not a presence channel.
- **REFUSED:** Presence (who is online, cursor positions, live avatars) is the
  canonical ephemeral state — it is meaningless to replay from a log. Rule:
  **`projection_ephemeral_not_document`** (SR-4). Seam: ephemeral projection.

### 12. Undo history — EXPRESSED (binding seam)
- **Trace:** `ts/canvas/binding.ts:164-230` `HistoryEngine` — `commit`/`undo`/
  `redo` over a version DAG, `branch()` (oldest-first `[id,label,op]`),
  `stateAt(head)` reads a prior folded state without moving the head.
  `ts/workspace/commands.ts:89-90` `edit.undo`/`edit.redo` are first-class
  command rows.
- **IR note:** Undo is a projection/log concern (the version DAG sits in the
  `HistoryEngine`, not in `App.v`), which is correct: undo is a reading of the
  append-only log (VISION-LOCK §3), and the document carries no undo stack.

### 13. List virtualization at data scale — REFUSED
- **Trace:** `Ir.hx:136` `NEach(src, kids)` repeats a template per item.
  `ts/canvas/render.ts:190-207` `renderScene` draws **every** box in the active
  screen — there is no viewport windowing, no mount/unmount, no recycling.
- **REFUSED (at scale):** A SaaS list of thousands of rows (Linear issues,
  GitHub repos) drawn naively janks or OOMs. Virtualization is a *projection*
  optimization that the current render seam does not perform. Rule:
  **`projection_virtualization_required`** — the IR `NEach` is the data source,
  but the render projection MUST window it; the document stays total.

---

## SR-3 — Closed vs open component catalogs

Valoric has **9 closed `NodeKind` constructors** (`Ir.hx:131-142`: NStack,
NText, NButton, NInput, NEach, NImg, NGrid, NScreen) and **9 closed `Role`**
values (`Ir.hx:114-116`). Linear, Figma, and GitHub expose *user-extensible*
component/block/issue types (Figma components, Notion blocks, GitHub issue
templates, Linear custom views).

**Stance: the core document stays closed. Extensibility lives in the
projection, not the IR.**

- **Why closed (Primitive Law, D107/D108/D53):** A closed `NodeKind` makes
  `Emit` an exhaustive match with no default branch — a constructor no target
  can walk is a compile error, not an opinion. The closed lexicon (~100 words)
  is what lets one tree render to every target and back. Every widening of the
  primitive set is a withdrawal from that account.
- **Where extensibility goes instead:**
  - **Composition:** a "custom component" is a `NodeKind` subtree (an `NStack`
    with a stable `id`) reused via the tree — no new kind needed.
  - **Projection:** target-specific widgets (a Figma "sticky note", a GitHub
  - "PR review") are rows in a target's registry, exactly as D108 says React/
    Svelte/Vue are rows in `Target.registry()`, not new kernel types.
  - **`Role`:** `Ir.hx:114-116` `RHead|RSub|RBody|RNote|RNav|RItem|RMedia|RVal`
    lets a projection read a node's *semantic part* without a new kind.
- **Falsifier for this stance:** if a follow-on spec adds a 10th `NodeKind`
  constructor *in the same change* as the target that wanted it, that is the
  D108 defect (a kernel type that exists because one target made it
  convenient) — refuse it. Extensibility that cannot be expressed as
  composition + projection is the legitimate case for a *new spec widening the
  lexicon*, never a silent addition.

---

## SR-4 — The ephemeral projection seam

Presence, sessions, authz, billing, and multiplayer cursors share one property:
**they are meaningless (or dangerous) to fold into the document and replay from
a log.** The seam they attach to is the **ephemeral projection** — a runtime
layer distinct from `Ir.App`, analogous to how:

- `sibling/valoric/ui/Shell.hx:72-90` `St` (page, panels, cameras, guides) is
  chrome state that does not round-trip through the document, and
- `ts/canvas/app.ts:26` `selection` is "ephemeral view state, named as such,
  never read back into an op."

The ephemeral projection:
1. Reads folded document state (the same `State`/`App` the canvas renders).
2. Adds runtime-only channels: presence, authz decisions, billing
   entitlements, live cursors.
3. **Never appends to `fold(events)`.** Refusal rule:
   **`projection_ephemeral_not_document`** — any state that would change the
   folded document is rejected at this boundary.

| REFUSED pattern | Why refused from `App` | Ephemeral seam entry point |
|---|---|---|
| Real-time presence | Not replayable; meaningless offline | presence channel reads `App`, renders avatars |
| Authz / RBAC | Security state must not live in an offline-replaying document | authz service decides; document carries none |
| Billing / subscriptions | External state; offline forks must not carry entitlements | billing service + entitlement cache above `App` |
| Multiplayer cursors | Ephemeral by definition | cursor overlay in the projection |
| Sessions | Runtime scope, not document | session token at the projection edge |

This seam is a **hypothesis** (T56 NOT PROVEN) until a follow-on spec
(presence/settings) builds it and a bridge test proves document state does not
leak into it.

---

## Sources (web-grounded)

Each SR-1 pattern was verified against current product behavior, not training
cutoff. URLs fetched 2026-08-10:

- **Linear** — sidebar/nav structure (Inbox, Cycles, Projects, Views, Teams,
  Issue properties, Initiatives, Find and filter):
  https://linear.app/docs
- **Notion** — database views (table, board, timeline, calendar, list, gallery,
  chart) and sidebar view nesting:
  https://www.notion.com/help/views-filters-and-sorts
- **Vercel** — projects list, project overview, deployments, settings, members,
  billing, sidebar nav:
  https://vercel.com/docs/projects and https://vercel.com/docs/deployments
- **GitHub** — project RBAC: base roles (No access/Read/Write/Admin), org/team/
  individual access, repository roles:
  https://github.com/docs/docs/blob/main/content/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects.md
- **Figma** — real-time simultaneous multiplayer editing (collaborative web
  design); note: the "2026 canvas cursors" SEO results were unverifiable
  (404s, hallucinated URLs like "Ffabric"/"2033"), so presence is grounded on
  the established real-time-collaboration fact:
  https://en.wikipedia.org/wiki/Figma_(software)

---

## NOT PROVEN (this mapping)

- That the ephemeral projection seam is correctly bounded — hypothesis until a
  follow-on spec builds it and a bridge test proves no document leak.
- That 9 `NodeKind` constructors suffice for the recommended showcase —
  adequacy is falsified by building the showcase, not by this research.
- That the traces above match how a real SaaS team structures their product —
  this maps *Valoric's* seams, not an industry template; the evidence is
  internal (file:line references above).
