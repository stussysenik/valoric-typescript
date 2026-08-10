# IR Gap Ranking (SR-6)

> Ranked by impact on the VISION-LOCK value event: **a builder can import or
> create, inspect, change, undo, and publish a SaaS-shaped app offline.** Each
> gap traces to a SR-2 REFUSED/STRESSED entry in `mapping.md`. The top-ranked
> gap is the recommended next spec after `ir-optimization` +
> `generative-showcase`.

## Ranking

### 1. (TOP) State⇄App converter + canonical emitter is orphaned — the two-IR gap
- **Traces:** `mapping.md` §SR-4 boundary; `ir-optimization` spec (IR-1..IR-6).
- **Impact:** Without a `State → App` converter, the running product's flat
  `State` and the canonical `Ir.App` never meet; the Haxe `Emit` pipeline is
  orphaned from the running surface. A builder cannot **inspect** or
  **publish** the *same* document the canvas folds from — there are two IRs.
  This blocks every downstream target (React/Flutter/Svelte/Vue/Haxe) from
  consuming one canonical seam. It is the prerequisite for "publish offline."
- **Note:** This is already the `ir-optimization` spec. It is ranked #1 as a
  reminder that no SaaS-mapping work lands until the two-IR gap closes.

### 2. List virtualization at data scale
- **Traces:** `mapping.md` pattern 13 (REFUSED, rule
  `projection_virtualization_required`).
- **Impact:** `NEach` + `renderScene` draw **every** row. A Linear issues list,
  a GitHub repo table, or a Notion database past a few hundred rows janks or
  OOMs. A builder cannot **create** a real SaaS data view that runs. This is
  the single biggest *rendering* gap for SaaS-shaped apps.
- **Nature:** a **projection** optimization (windowing), not an IR change —
  `NEach` stays the data source; the render seam must window. The next spec
  proves virtualization without touching `Ir.hx`.

### 3. Rich / block text
- **Traces:** `mapping.md` pattern 7 (REFUSED).
- **Impact:** `NText` is a flat string with no blocks, spans, or inline
  formatting. Notion, Linear descriptions, GitHub issue bodies, and Figma
  sticky notes all need structured rich text. A builder cannot **create** the
  primary content surface of most SaaS products.
- **Risk:** rich text + collaboration is the hardest seam (CRDT/OT); the gap
  splits into (a) a block-model IR extension and (b) ephemeral collab — the
  latter belongs to the SR-4 seam, not the document.

### 4. Ephemeral projection seam (presence / authz / billing)
- **Traces:** `mapping.md` patterns 9–11 (REFUSED, rule
  `projection_ephemeral_not_document`), §SR-4.
- **Impact:** Until the seam is built and a bridge test proves document state
  does not leak into it, a builder cannot add login, roles, billing, or live
  presence — i.e. anything that makes a SaaS a *product* and not a document.
- **Nature:** a new projection boundary, not a document change. Lower urgency
  than #2/#3 because it is explicitly *outside* the document by design.

### 5. General entity↔entity relationship graph
- **Traces:** `mapping.md` pattern 5 (STRESSED).
- **Impact:** `EdgeData` binds values to rendering slots; it does not model
  "issue blocks issue" or "component variant-of component." A builder modeling
  relational SaaS domains bends the edge type contract. Lower urgency: most
  SaaS apps can model relationships as `TRec` fields + `NEach` filtering for
  now.

### 6. Extensible component / block catalog
- **Traces:** `mapping.md` §SR-3 (closed `NodeKind`).
- **Impact:** A builder cannot add a 10th node kind without an IR change.
  Lower urgency by design: the stance is that extensibility lives in
  composition + projection (D108), and widening the lexicon requires a spec +
  decision. Falsified only if a needed showcase widget cannot be composed from
  the 9 kinds.

## Recommended next spec

After `ir-optimization` + `generative-showcase`: **list virtualization**
(gap #2). It is the highest-impact gap that (a) is not already a spec
(`ir-optimization` covers #1), (b) does not require an IR widening (#3, #6),
and (c) unblocks the most SaaS views at once — any app with a list, table, or
feed. It is also safely a *projection* change, so it cannot break the document
model the way a rich-text IR extension could.
