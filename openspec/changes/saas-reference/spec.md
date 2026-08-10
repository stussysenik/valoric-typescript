# Spec: saas-reference

> Status: proposed. A research + mapping spec: how do large SaaS products
> (Linear, Notion, Figma, Vercel, GitHub) map onto Valoric's IR and verbs —
> and which seams already express them vs. which stress them. This spec does
> not build the SaaS product; it produces the evidence (`tasks/saas-reference/`)
> that tells the next specs (showcase app scope, code-editor scale,
> virtualization, ephemeral state) what to build and what to refuse.

## Traceability

- Vision: VISION-LOCK "one typed document, three verbs"; "relationships are
  first-class data"; "presentation is a namespace in the same document".
- Governing rules: SR-2 (closed `NodeKind` enum vs. open catalogs),
  SR-3 (gen/runtime — presence/settings are runtime/ephemeral, not IR),
  SR-8 (constructive modeling of SaaS domain entities).
- Consumes: `valoric/kernel/ir/Ir.hx` (node kinds, edges, cells, actions),
  `ts/canvas/render.ts` (render projection), `ui/Shell.hx` (pages/panels),
  `ts/workspace/commands.ts` (command seam).
- Produces: `tasks/saas-reference/mapping.md` (the evidence); a ranked list of
  IR gaps with named refusal rules for the ones Valoric will NOT express in the
  core document; a recommended showcase-app scope for `generative-showcase`.
- Falsifier: a mapping where every canonical SaaS pattern is traced to a Valoric
  seam or a named refusal with a reason — no pattern left as "unclear".

## Definitions

- **mapping** — for each canonical SaaS pattern, one of: EXPRESSED (which seam),
  STRESSED (which seam bends, how), REFUSED (which new seam or why it stays
  outside the core document).
- **ephemeral projection** — state that does NOT round-trip through `App`:
  presence, sessions, authz, billing, multiplayer cursors. Distinct from the
  document (SR-1).

## Requirements

- [ ] SR-1 The mapping MUST cover, at minimum, these SaaS patterns (drawn from
      Linear/Notion/Figma/Vercel/GitHub): multi-panel workspace; sidebar nav;
      command palette (⌘K); component/entity tree; typed relationship graph;
      routing/multi-screen; rich/collaborative text; settings; member
      management + RBAC; billing/subscriptions; real-time presence; undo
      history; list virtualization at data scale.
      Verify: `grep` `tasks/saas-reference/mapping.md` for each pattern; each
      tagged EXPRESSED / STRESSED / REFUSED.

- [ ] SR-2 Each pattern MUST be traced to the specific `Ir.hx` construct or
      projection seam that expresses it, or refused with a named rule and a one
      sentence reason. Example traces (grounded, from current code):
      - Component tree → `NodeKind` tree + fractional `ChildEntry.pos`.
      - Relationship graph → `edges: Array<EdgeData>`, typed, gate-2 refused.
      - Command palette → `ts/workspace/commands.ts` registry + Cmd+K.
      - Routing → `NScreen` + router cell.
      - Presence → REFUSED from core `App`; belongs to an ephemeral projection
        (SR-1); rule `projection_ephemeral_not_document`.
      Verify: `node tasks/saas-reference/check-mapping.mjs` — every pattern has
      a trace or a named refusal; exits 0. A pattern with no trace and no
      refusal fails the check (`loop_unmechanized` analogue for research).

- [ ] SR-3 The mapping MUST name the closed-enum tension (SR-2): Linear/Figma/
      GitHub have user-extensible component types; Valoric has 9 closed
      `NodeKind` constructors. The mapping states whether the core document
      stays closed (and extensibility lives in the projection) or opens, with
      the falsifier for the chosen stance.
      Verify: mapping contains a `## Closed vs open component catalogs` section
      with a named stance + falsifier.

- [ ] SR-4 The mapping MUST distinguish document state from ephemeral
      projection state (SR-1/SR-3): presence, sessions, authz, billing, and
      multiplayer cursors are runtime/ephemeral, NOT IR. The mapping proposes
      the ephemeral projection seam (distinct from `App`) these attach to, so
      they never round-trip through the document.
      Verify: mapping's REFUSED entries for presence/authz/billing name the
      ephemeral seam, not just "not in IR".

- [ ] SR-5 The mapping MUST produce a recommended scope for the
      `generative-showcase` spec: the smallest SaaS-shaped app that exercises
      the EXPRESSED seams and avoids the REFUSED ones (e.g. a task board or a
      settings+list+detail app — not a collaborative rich-text editor).
      Verify: `tasks/saas-reference/showcase-scope.md` exists with a concrete
      app shape, component count, and the IR features it exercises.

- [ ] SR-6 The mapping MUST rank the IR gaps by impact on "a builder can import
      or create, inspect, change, undo, and publish a SaaS-shaped app offline"
      (the VISION-LOCK value event). Top-ranked gap becomes the next spec after
      `ir-optimization` + `generative-showcase`.
      Verify: `tasks/saas-reference/gap-ranking.md` — ranked list, each gap
      traceable to a SR-2 REFUSED/STRESSED entry.

## NOT PROVEN

- That the chosen showcase scope (SR-5) is the *best* demonstration — domain
  choice is the user's (REVIEW sitting); this spec recommends, the user
  confirms.
- That the ephemeral projection seam (SR-4) is correctly bounded — it is a
  hypothesis until a follow-on spec (presence/settings) builds it and a bridge
  test proves it does not leak into the document.
- That the 9 `NodeKind` constructors are sufficient for the recommended
  showcase — adequacy is falsified by building the showcase, not by this
  research.
- That a real SaaS team would structure their product this way — this maps
  *Valoric's* seams, not an industry template; the evidence is internal.
