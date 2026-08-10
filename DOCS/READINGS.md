# Readings — the scholar's ledger

The evidence record for this tree. Every entry: **status** (`queued | read |
distilled`), one mechanism-level **takeaway** (the decision and the why, never
marketing), and a **spec-impact** line naming what it feeds here. Specs and
proposals cite entries by heading; a claim with no reachable entry is a defect
(FACTORY.md — the trace). Sources are the sibling Haxe tree's own records
(`~/Desktop/valoric/openspec`), mined read-only — the kernel authority, crossed
over as text.

Mined in one scholar pass, 2026-08-07: 31 change proposals, 7 living specs,
3 archived changes. The kernel's laws are the source; this repo restates them
for its own tree so a decision is re-read, never re-derived.

---

## The kernel: one closed algebra (feeds: core, durable, golem)

- **kernel — the IR is the load-bearing decision** — `distilled 2026-08-07`
  Takeaway: the architecture never changed across six languages — only its host
  did. The IR is the smallest closed algebra in which an app is representable,
  an invalid app is unrepresentable, and evaluation is a pure deterministic
  function; everything downstream (canvas, ledger, golem, runtime) is a
  projection of it. The two-gate parser (gate 1 schema shape, gate 2 graph
  meaning) refuses with path-qualified plain-language refusals; canonical
  serialization is reused, never re-invented; evaluation is glitch-free
  (topological order fixed at init, each edge at most once per pulse),
  ≤5ms/pulse measured; actions are data, never closures. `CLAUDE.md` §4 and the
  Rust core here (`core/src/grammar.rs`, `fold.rs`) are this law's local
  instance.
  Spec-impact: the closed-set / positive-space discipline in CLAUDE §4 — the
  Rust grammar's refusals are the same two gates; anything a later change adds
  to the core must be additive (same bytes in, same bytes out) or it is a new
  model of the document.

- **ledger — the serialized format is the revenue contract** — `distilled 2026-08-07`
  Takeaway: the paid tier *is* the ledger replicated, so its format is the one
  artifact that may never require a breaking rewrite once paying data exists.
  Append-only, keystroke-granular typed events coalesced into named reversible
  ops; a version DAG over the log (immutable versions, head pointer, branching
  emergent — editing from a non-leaf head *is* a branch); canonical RFC
  8785-style serialization with round-trip byte-identity as a gate; uniform
  writer discipline (human, golem, import commit through one op path). Gates
  print what they did not prove.
  Spec-impact: this repo's append-only log + `fold(events)` (CLAUDE §3) and the
  durable/relay changes port the same contract; undo is a read of the log,
  never a stack — `history.rs` here is the DAG read.

- **expr — the IR learns to compute, as one type not a language** —
  `distilled 2026-08-07`
  Takeaway: the missing capability was not arithmetic machinery — `Operand`
  was already an expression algebra missing its recursive constructor. Adding
  `XBin`/`XFn` widened one existing type; the three existing wire shapes stayed
  byte-identical, so every committed fixture survived. The load-bearing parts
  are the *constraints*: a cell states `init` *or* `from`, never both (a
  derived cell is never written — so it never enters an event and costs the
  ledger zero); a cycle check appears for the first time (derived cells break
  the bipartite-dependency argument that made cycles unrepresentable); Haxe
  arithmetic saturates at 32-bit bounds because `cpp` wraps and `js` promotes,
  and target-identical semantics is the law. `read-int` is the input boundary.
  Spec-impact: the Rust core's `expr` module and any later `from`-cell
  addition must keep the "derived is never written" rule and the parity
  discipline; saturation semantics, not wrapping or refusal.

- **data — collections in the algebra, keyed not indexed** —
  `distilled 2026-08-07`
  Takeaway: a list of anything was unrepresentable, and every target-class app
  is a list app. The fix is additive constructors on closed enums (`TList`,
  `TRec`, `VList`, `VRec`), with the instrument the change installs: a corpus
  gate — five reference documents that must parse, fold, evaluate, render and
  round-trip byte-identically, or be refused with a path-qualified message
  naming the missing constructor. Item identity is a **key, never an index**:
  index-addressed mutation is what makes reorder, undo and replication
  disagree, so the algebra removes the possibility. Cross-list move is one
  action (Trello's gesture must be a single op — two ops admit an intermediate
  state where the card exists in neither list). λs become typing rules
  (`check(f, inn): Ty or refusal`), not fixed signatures.
  Spec-impact: any collection support in the Rust core inherits keyed identity
  and the corpus gate as the honest measure of representability; a refusal is
  a passing outcome, a silent truncation is not.

- **clock — time becomes a value: one optional field, injected, never read** —
  `distilled 2026-08-07`
  Takeaway: `Play` claimed to start time and instead incremented every integer
  in the document — a D44 facade (a control that renders and does something
  other than what it names is a defect, not an unbuilt feature). The finding:
  no engine was needed. `Eval.pulse` already re-derives dependent slots, edges
  are one-hop reads, coalescing already collapses runs — the one genuinely
  missing fact was *which cell is the clock*. So `App.clock: Null<CellId>`,
  optional (absent field ⇒ byte-identical round-trips, goldens untouched); the
  shell injects elapsed ms (the kernel never reads a wall clock — same op
  sequence in, same state out); a document with no clock has no `Play` at all
  (D44: no control that cannot act); motion-carrying is derived from edges, not
  declared.
  Spec-impact: the surface's Play transport (ts/workspace/play.ts) journals
  `kind: 3` clock writes; a real clock cell in the core must be injected-time
  only and absent-clock documents must round-trip byte-identically.

- **nav — screens as blocks, navigation as the `set` action that already
  exists** — `distilled 2026-08-07`
  Takeaway: the Nim reference put screens in a top-level array; this change
  refused that — a screen has a node's shape and wants a node's machinery
  (fractional ordering, stable identity, drag, inspector), and a top-level
  array would break every fixture for nothing. So one `NodeKind` (`NScreen`),
  and the route name is the child's id. Navigation is the existing `ASet`
  action — the current screen is state, so it folds through the ledger and
  sync needs no new field; **back is ⌘Z already built** (a nav is one op, undo
  of a navigation *is* going back); a link to a nonexistent screen is a
  static gate-2 refusal, never a silent runtime no-op. Named limits recorded:
  no history stack, no nested routers.
  Spec-impact: routing in this tree must be data (a cell), not a second state
  channel; dead links refused at generation, and undo-is-back comes free.

- **justify — two parameters and one override, the whole distance to a nav** —
  `distilled 2026-08-07`
  Takeaway: measured in the source: `justify-content` appeared zero times,
  `flex-grow` zero times — a nav (mark at one end, links at the other) and a
  footer held down were inexpressible. The change is deliberately small:
  `Style.justify` (four closed members), `Style.grow` (Bool — emits both
  min-axis zeroes because `Scale.paint` cannot know the parent's direction and
  the classic flexbox overflow is inert on the axis that does not apply), and
  `Style.text` as a cascade-order *override* that leaves existing bytes
  untouched. Every property is `(name, type, closed domain, value)` — D127's
  shape. Explicit non-goals: no grid spans, no `space-around`, no constraint
  solver.
  Spec-impact: property additions to the Rust core or the canvas emitter must
  follow the D127 shape and stay additive; growth in the closed domain later
  is additive, never a new kind.

- **scale — taste becomes a lower bound: if a margin isn't on the scale, it
  doesn't compile** — `distilled 2026-08-07`
  Takeaway: closed enums over the Face Law token sets make the worst
  representable design still coherent — unrepresentable output is unbillable
  output. The parser refuses numbers-where-tokens-belong with path-qualified
  messages that *teach* ("13 is not a space rank; nearest: group-pad(12)…");
  hex is refused with the roles-only law. Composition closure: the only style
  derivations are total, saturating, enum-to-enum functions, so derived style
  stays on-scale by construction. Theme is a total mapping over roles, and the
  kernel is theme-blind — dark arrives as a second mapping in `ds` with zero
  IR change (a zero-diff claim printed NOT PROVEN until it exists).
  Spec-impact: the design-system change here (theme.rs token set) is this
  law's port; a theme node in the core must carry closed token fields with
  in-domain values (invalid states unrepresentable, CLAUDE §4).

- **range — seven more style properties, a display register, two node kinds** —
  `distilled 2026-08-07`
  Takeaway: `scale` closed the style algebra but did not make it *wide* — six
  properties, type capped at 24px, and not one of the four reference design
  directions (essential/brutal/clay/editorial) was representable; the 21-file
  theme×locale test matrix was twenty-one renders of one page. The widening
  keeps the closed-enum law and inverts the outcome: the best representable
  design becomes a Cargo-class page. Emission order is typographic (fixed and
  total, so deterministic); `theme` becomes `mode` — a total token mapping
  that co-varies family/weight/stroke/radius/elevation together, not a palette
  swap.
  Spec-impact: the canvas tokens (ts/design) must emit `var()` references
  only, never numerics; a mode is a total mapping, not a palette of colors.

- **palette — a creation has colour of its own: one closed sum replaces one
  enum reference** — `distilled 2026-08-07`
  Takeaway: the artboard had no colour to be — `ColorRole`'s ten members were
  all chrome semantics, so a creation could only paint itself in the
  vocabulary the chrome uses to mark its own state. The ramps already existed
  in `tokens.json`, unreachable. The fix is a vocabulary widening in one enum:
  `Paint = PRole | PInk | PPaper | PBlue | PAmber | PGreen | PRed`, each hue
  carrying its own tone enum listing only the keys `tokens.json` defines — a
  tone the design system does not have is **unrepresentable rather than
  refused** (no gate-1 check, nothing to test: `PGreen(T40)` does not
  compile). Chrome keeps its ten roles and gains nothing; the crayons keep
  their meanings — a creation painted `PGreen(T60)` resembling `CrAlive` is a
  coincidence of the ramp, not a claim of aliveness.
  Spec-impact: the theme.rs token fields here are the same discipline: payload
  carries its own type, unknown tokens unrepresentable at the type level, and
  the chrome paints only `PRole` (a gate for it is proposed, not assumed).

- **morph — changing your mind does not cost what you already did** —
  `distilled 2026-08-07`
  Takeaway: the moat stated as the only claim a user can feel. Every
  competitor regenerates *files* (destroying runtime state); Valoric
  regenerates a *document* and remounts, carrying overlapping state forward.
  Mount vs remount: a later generation keeps the current value of every cell
  whose id survives and whose type is unchanged (`eqTy` structural — field
  order is not meaning); a type-changed or absent cell starts at `init`; a
  value is never reinterpreted across types. Morph is a ledger event — undo
  returns the previous document *and* the previous values, one undo not a
  regeneration. The new document faces both gates before any state is carried;
  a refused morph leaves the running app untouched.
  Spec-impact: the golem/launch-loop accept path in this tree must implement
  remount (state survival computed, not guessed) and morph-as-one-reversible-
  step; anything else is file regeneration wearing a new name.

- **sect — a section is a document, welding is a total function** —
  `distilled 2026-08-07`
  Takeaway: the thing a small-business-site builder does is add a hero, then
  features, then pricing, then a footer — four asks, four reversible steps —
  and the corpus had no part-sized vocabulary. The essentialist move: a
  section is a complete valid `App` whose root is one `NStack` — zero new
  kernel type, zero new format, it parses/serializes/round-trips through the
  gates that already exist. `Sect.weld(host, guest, at)` is a total function
  over two documents returning a new App or a named refusal — an id in both is
  a refusal by name, never a silent rename, so the mid-weld state is a value
  the face can render. An accepted section welds as **one** reversible ledger
  step; four undos take the page apart in reverse. Black-and-white is the
  corpus (ink/paper roles only), not a mode toggle.
  Spec-impact: rung/launch demos building pages by parts must model a section
  as the existing document type and weld as a named total function — no
  sidecar format, no silent id renames.

---

## The golem: generation proposes, the grammar disposes (feeds: golem, launch, relay)

- **golem — the proposer seam: bytes, never an App** — `distilled 2026-08-07`
  Takeaway: the socket already existed — `Proposer = String→Refusal→String`,
  the repair loop bounded at two invocations, the refusal trail in encounter
  order, 17/0 green. The provider is the statistical process touching the
  product, and the fence is built: a provider returns **bytes**, never a
  parsed value, and those bytes face the same two gates as human bytes — it
  cannot widen the algebra, cannot suppress a refusal, cannot make an invalid
  document valid, it can only propose. The one real design decision: the
  synchronous `Proposer` cannot hold a network provider on the JS target, so
  the loop's *policy* (attempt count, identical-bytes stop, trail) is
  extracted into a pure step function driven by both a sync and an async
  driver — the bound lives in exactly one place. The provider key is session
  state, never document state, enforced by a grep gate. Failure is a refusal,
  never an exception; at most two calls per parse; an identical proposal
  spends nothing further. Gates never touch the network.
  Spec-impact: this tree's golem leg (model provider, launch-loop propose)
  inherits the byte-interface, the two-attempt bound in one place, the key-in-
  session-only gate, and refusal-not-exception; a provider that returns a
  parsed value is a defect.

- **summon — the golem in the face: one registry row, three phases** —
  `distilled 2026-08-07`
  Takeaway: the golem existed and no hand could reach it — the thesis sentence
  was demonstrable only in a terminal. The change is plumbing and surface
  only: `golem` joins the one command registry (which already yields menu row,
  palette row and chord from a single entry); the ask is one closed value with
  three phases (idle, waiting, holding) and the registry derives from the
  phase — Accept/Reject exist as commands only while a proposal stands (D44).
  **The key lives in the daemon**: a browser page cannot hold a provider
  secret, so the face reaches the provider only through `valoricd`, which
  relays the body verbatim and adds the Authorization header from its own
  environment — the key exists in exactly one process. An accepted proposal
  goes through `Doc.morph` and the same seam every editor gesture uses: one
  `Op` with forward and inverse patches, riding the existing undo with zero
  new undo code. The user's prompt is content, not chrome.
  Spec-impact: the launch-loop accept/refuse in this tree must journal an
  Accept/Reject verdict as a ledger event with writer Human, and the key must
  never cross the surface seam.

- **intake — the interview is the front door: a form, not a prompt box** —
  `distilled 2026-08-07`
  Takeaway: the artifact shown to a customer is a conversation that ends in a
  running app. A free text box fails all three gulf-of-envisioning gaps at
  once; a **form** closes the capability gap by construction — the fields that
  exist are the things that can be said. The form must be *generated*, not
  scripted: a fixed questionnaire is a template, and template matching is safe
  as a proposal and fatal the moment it is load-bearing — each answer
  conditions the next field set, conditioned on the project's ledger history.
  The lifecycle: `Ask → Draft → Ghost → Kept` — a candidate renders *over*
  the live artifact (feedforward, no `Thinking…` pill, the artifact never
  stops being live), and acceptance is **per node, not per document** — a
  proposal that is 80% right is kept at 80%, closing regeneration-roulette at
  the interaction layer. The face lint runs over every proposal as a third
  gate, and a proposal refused by it costs nothing — unbillable. Images are
  input as typed asset nodes, never a raster pipeline.
  Spec-impact: the launch journey here (prompt → preview → edit → accept) must
  be generated-conditional fields, ghost-over-live preview, per-node keep, and
  a third gate for design-law compliance; a spinner-only wait is a defect.

- **studio — durable execution is a ledger projection, not a new engine** —
  `distilled 2026-08-07`
  Takeaway: the user asked for "effect/temporal but in haxe" — and Temporal's
  mechanism (append-only completed-steps history + deterministic replay) is
  exactly the ledger already built. So studio adds no effect system: one
  event family and one replay rule — a generation that dies mid-flight resumes
  by reading its own trail. "Change one line" and "change larger blocks" are
  the same operation at two scopes: a proposal is bytes over a span, and the
  span is a parameter. The proposal's own correction is the honest half: the
  claimed new event family already existed (`EventKind.Accept`/`Reject` with
  writer `Golem`), so only the replay rule was missing — "the estimate was
  named as the claim most likely to be wrong. It was."
  Spec-impact: the golem/launch legs here must resume a killed generation by
  replaying its ledger trail, and must not invent event kinds that already
  exist — a kernel type beside the thing that wanted it is the failure (D108).

- **emit — one typed document, three targets, zero new cases per target** —
  `distilled 2026-08-07`
  Takeaway: one target is a claim, two is a coincidence, three is an
  architecture. The claim is not "we generate React" — it is that the stack is
  a choice made *after* the app exists. A target registry (name, extension,
  the seven-plus-seven renderings it owns) plus one walk parameterised by
  target: cells become the target's state primitive, edges its reactive read,
  actions its handlers, nodes its elements. **Exhaustiveness is the gate**: the
  walk matches every constructor without a default branch, so a target that
  fails to render a constructor is a compile error, never a silently dropped
  feature — the property a template-based generator cannot have. Golden bytes
  per target; round-trip of meaning asserted cell-for-cell. Open and named:
  the emitted app has not been run in a browser under gate — that is the
  owner's visual review.
  Spec-impact: this tree's emit lanes (rung-06 multi-surface) inherit the
  registry-plus-one-walk shape and exhaustiveness-as-gate; the browser-run
  verdict stays the user's.

- **proof — Lean 4 as the proof channel: model, not extraction** —
  `distilled 2026-08-07`
  Takeaway: gates verify instances; nothing closed a law for all inputs. D66
  admits Lean 4 in exactly the shape that buys the missing certainty: laws
  proven once offline, proofs carried as registry provenance — never a
  per-generation proof loop. The decisions: theorems over a small hand-kept
  Lean *model* of kernel semantics, not extracted Haxe (extraction is a
  research project; a silently stale theorem is a flagged defect); an opt-in
  gate that prints one greppable `SKIP` line when the toolchain is absent
  (Lean must never break a two-day startup posture); a three-state provenance
  field (`verified | unchecked | refused`) so no surface says "proven" when it
  means "declared"; `.lean` bounded to `proof/` by the same boundary gate as
  `.m` under `mac/` — a fourth language admitted by the same mechanism as the
  third.
  Spec-impact: the property tests in this tree (convergence, replay) are the
  sampling half; a proof channel would be the closed half, opt-in and
  provenance-carrying, never in a runtime path.

---

## The face and the workbench (feeds: design-system, workspace, canvas)

- **face — the visual gate moves from mockup review to law + live review** —
  `distilled 2026-08-07`
  Takeaway: agents building UI are a stochastic process; the Face Law is the
  grammar that disposes of their proposals. The mockup's token layer survived
  as evidence; its composition was slop — so tokens become closed data,
  composition becomes named archetype constraints, and both are gate-enforced
  on human and agent code identically. Off-law pixels do not pass `verify.sh`,
  so slop is unrepresentable, not reviewed away. The four-crayon law
  (blue=grammar, amber=golem-only, green=alive, red=refusal-only), type
  triples, the 8u lattice, Card-Moran-Newell-aligned motion. CSS is an
  emission target, never an authoring surface. The lint prints `NOT PROVEN:`
  for what it cannot check mechanically (crayon-meaning misuse, element-count
  laws).
  Spec-impact: DESIGN.md and the design-system change here are this law's
  port; the canvas painter must paint tokens only, and the lint gate must
  print what it did not prove.

- **workspace — the Resolve page model replaces the one-slot workspace** —
  `distilled 2026-08-07`
  Takeaway: the one-slot workspace failed its live review: "experimental
  interface, not somewhere I would design full apps" — one swappable slot kept
  the shell static, so no page ever committed to its purpose. The replacement
  is DaVinci Resolve's page model: a bottom rail (≤32px, icons+labels or
  icons-only via right-click) switching between completely purpose-built
  layouts, each with one dominant region, per-page toolbars, collapsible side
  panels via *labeled* toolbar toggles, and a canvas that declares "you are
  designing an app" on sight — device frames (one desktop frame pre-placed,
  never a blank void), the frame label a single noun ≤32 chars doing the whole
  signaling. The Logic page is a Fusion-class node graph with an always-live
  preview frame. v0 page contents are structural: real rows/columns, zero rows
  where there is no data, never a sentence.
  Spec-impact: the ts/workspace shell here (rail, pages, shelf) is this
  change's port; empty regions must show structure, never prose.

- **canvas — the read-only projection: one swappable backend interface** —
  `distilled 2026-08-07`
  Takeaway: M11 proved one artifact can be *viewed* before it can be *touched*.
  The renderer-agnostic seam is a day-one decision, not polish: all drawing
  routes through one closed `Backend` interface taking a data-only `Frame` of
  draw commands (token-colored, integer geometry); `BackendKind` is a closed
  enum — adding a member touches the backend registry only, no call site
  changes (provably closed extension). The projection is a pure deterministic
  fold: `project(doc, selection, viewport, measure) → Frame`; selection is
  view state, the IR is never mutated. Chrome is built exclusively from token
  constants — no numeric or hex literal outside token lookups. Accessibility
  is a second projection of the same document: render tree and accessibility
  tree, chrome keyboard-reachable, stage nodes exposed as an accessible DOM
  list. Non-goals were hard: no editing, no golem, no persistence — the
  golden document a committed read-only fixture.
  Spec-impact: the canvas painter/render here (ts/canvas) inherits the
  frame-as-data and selection-is-view-state laws; chrome tokens only.

- **tile — the workbench is an initial algebra: a layout cannot describe an
  overlap** — `distilled 2026-08-07`
  Takeaway: D40 says any block can be dragged and re-docked under a tiling
  algebra, D68 says geometry changes only on an explicit act — both law,
  neither built. The layout is an initial algebra of the same shape as the
  document: `Pane = PLeaf | PSplit(dir, ratio, a, b)`, and rendered geometry
  is the catamorphism from `Pane` into rectangles — a total fold, so free-form
  overlap is not forbidden by a rule, it is **unrepresentable**, exactly as an
  off-scale margin is under `scale`. `Ratio` is a closed enum (1/2, 1/3, 2/3,
  …); a seam drags continuously and *lands* on a member with a detent, never
  between — every released layout is one a re-run reproduces byte-for-byte,
  which is what makes a workspace saveable ledger data. Layout is ledger data:
  saved, restored, undone through the same seam as an edit. The Teenage
  Engineering register: exposed structure, numerics as ornament (ratios shown
  as monospace values — state, not decoration), discrete over continuous,
  `MoFast` 80ms default.
  Spec-impact: the ts/workspace shell's frame fit/rail/shelf must be
  ledger-saveable layout (closed ratios, byte-reproducible), not pixel piles.

- **place — the canvas gets a camera: one value, one mapping, three
  instruments** — `distilled 2026-08-07`
  Takeaway: a display scale on a DOM box is not a view transform — there was
  no scene-to-screen mapping, therefore no pan, no anchor, no scene
  coordinate. Two coordinate mappings existed, neither aware of the other; the
  zoom ladder (25% steps) had no step in the range people actually wireframe
  in; precision had exactly one instrument and it was the coarse one. The
  change: one camera value `Cam = {x, y, z}` (pan in scene px, `z` in
  per-mille — an integer scale on a closed range is a legal value set, needs
  no float, resolves to 0.1%), one mapping pair (the only pair), and the acts
  as one command registry. The invariant that makes zoom feel correct: for a
  zoom anchored at a screen point, the scene point under it is unchanged — a
  testable equation, not a feel. Snap threshold is measured in **screen**
  pixels, so snap strength is constant at every zoom. The camera is session
  state, never document — tldraw's law.
  Spec-impact: ts/canvas viewport work inherits camera-as-session-state, one
  mapping pair, integer per-mille zoom, screen-px snapping.

- **grain — the intent continuum: a dial, not a mode** — `distilled 2026-08-07`
  Takeaway: every shipped generative design tool carries the same five
  discontinuities (language/manipulation split, dead-record intent, modal
  wait, leaf results, rollback-list history) — and none is an unsolved
  research problem; incumbents replaced all of it with one text box because
  their artifact is a string. Valoric's artifact is a typed graph, so every
  mechanism is a projection it can afford. One instrument carries every act,
  and the user holds a dial that says how much of the document the next act
  may touch: property, part, branch, whole document. The typed gap grip is the
  signature: drag between two children and the gap steps through the seven
  closed ranks — **no illegal value exists along the drag**, nothing to
  validate or undo; canon 1 under a finger. The cuff/inspector division: the
  cuff carries *acts*, the inspector carries *values* — a row that shows a
  value belongs to the inspector, a button that runs a command belongs to the
  cuff, gated by name. Lexicon: `grain`, `cuff`, `grip` — `handle` rejected,
  it collides with event handling.
  Spec-impact: the launch-loop preview/edit leg inherits the grain dial and
  the acts/values split; a control that cannot write is a dead control (D44).

- **graft — placement and attachment are the same event** —
  `distilled 2026-08-07`
  Takeaway: the workbench rendered and refused to be used — a D44 violation,
  measured in the source: the Logic graph bound no pointer handler (a rendered
  image of a direct-manipulation surface), the palette held no control by
  construction, text entry was unreachable from where the work was, and the
  document was a compiled-in fixture named after a golden test. One act, named
  once: **a part is placed and it joins the tree** — no loose parts, because
  a node with no parent is not a document with an orphan, it is
  unrepresentable. Three surfaces, one derivation: pick (the artboard's
  hit-test, unchanged in shape), place (a palette row dispatches `Insert`
  carrying the kind it names), wire (a drag proposes an edge, gate 2 accepts
  or refuses — an illegal wire never becomes an edge). A part is reachable by
  typing its name — ids are the closed flat lexicon, so a name is a sufficient
  address. Risk with a falsifier: if the shared pointer handler cannot be
  extracted without a per-canvas special case, the surfaces are not the same
  kind and the proposal is wrong.
  Spec-impact: any graph/canvas surface in this tree must be a direct-
  manipulation surface with a live hit-test, and a part without a parent must
  be unrepresentable, not an orphan state.

- **console — the line that talks to the running app: zero new verbs** —
  `distilled 2026-08-07`
  Takeaway: user direction verbatim — "it's good to have a terminal talking to
  the application itself". The load-bearing decision is what the console *is
  not*: not a debug hatch (a surface that exists to be looked at is a D44
  violation), not a shell (a second language and a process boundary), not a
  second command implementation. The console gets zero new verbs — it gets
  the verbs that already exist, plus **typed closed-set arguments** (the
  argument set is the type; an illegal argument is refused before dispatch,
  never coerced), plus the ability to answer (reading becomes a command kind:
  entries that mutate nothing and return `{name, value}` rows). Every
  mutating submission is one ledger op, undoable by the same mark-gesture
  undo; the palette and the console become two renderings of one registry,
  mechanically equal in the gate. No natural language: the console parses a
  closed grammar and refuses everything else — the golem may *propose* a line
  into the console, it may never be the console.
  Spec-impact: any command surface in this tree (palette, shortcuts, console)
  must be one registry, N renderings, ledger-op-per-write, zero-op-per-read.

- **swap — interchangeable systems, one surface: a node carries a role** —
  `distilled 2026-08-07`
  Takeaway: four complaints, one cause — the compiler had one registry where
  it needs three, and one of them had no key to sort by. The emitted code was
  div-and-span soup because nothing carried *what the bytes are*; style had no
  second option to be interchangeable with; the wrong GUI was the front door;
  deployment was not modelled. The fix is one parameter: a node carries a
  `role` — a name, a declared domain, a value, exactly as the Parametric Law
  says every property is; no new NodeKind, because a parameter beside `style`
  and `pos` costs the grammar one word list, not one case per target. Three
  registries become possible and orthogonal: frame (the component language —
  exists), skin (where a declaration lives — new), ship (what a host needs —
  new); a creation names one row of each, and the walk does not learn a single
  one of their names — five frames × three skins is fifteen renderings from
  one document and zero new cases. A skin is where a declaration is *written*,
  never what it says — Scale remains the single source of every value. The
  front door becomes one nested list (creations → files → nodes → parameters),
  one row shape at every depth, one selection value.
  Spec-impact: the multi-surface emit lanes (rung-06) inherit role-as-
  parameter and the three-registry orthogonality; a target that needs a new
  constructor has misread the grammar.

---

## The value tier (feeds: relay, server, rung-07)

- **ship — the paid tier is the ledger replicated: push is deploy** —
  `distilled 2026-08-07`
  Takeaway: revenue object = data object: hosted sync plus one-click deploy at
  a flat $40/mo, no credits, no metering — because a failed generation is
  unrepresentable and therefore unbillable. Replication protocol over the
  append-only ledger: client offers its version-DAG frontier (leaf hashes),
  server answers with what it lacks, client sends missing content-addressed
  packs; idempotent by construction (storing a record whose hash exists is a
  no-op). **CRDT-shaped, not CRDT-implemented**: append-only + DAG means no
  conflict is representable — divergent heads coexist as sibling branches by
  the ledger's emergent-branch law; no vector clocks, no multi-writer merge.
  One-click deploy = push: the ledger arriving at the server makes the URL
  live; nothing exists between "created" and "deployed". The server is
  loopback-bound by law — public hosting is a blocking user gate. No TLS, no
  HTTP/2, no chunked transfer: the smallest HTTP/1.1 the gate exercises.
  Spec-impact: the relay/server changes here (axum, whole-log exchange, manual
  sync trigger, T20) are this law's port; full-log exchange with idempotence
  by hash, loopback default, public binding a user gate.

- **mac — the first shipped artifact is a thin native host** —
  `distilled 2026-08-07`
  Takeaway: the face was reachable only by starting a Python server and typing
  a localhost URL — held beside Figma or Resolve, a URL in a browser tab reads
  as a web page, which is precisely the failure the Face Law names. "Native
  app" read as *rebuild the chrome natively* would discard the entire face —
  the chrome is DOM by law, so the Mac app is a thin NSApplication hosting the
  existing face in a WKWebView from a `file:` URL: no server, no network, no
  localhost. The native menu bar is a **rendering of the command registry**,
  never a second implementation — a command that exists in the rail exists in
  the menu with its ⌘ shortcut, by construction. The bundle is generated
  output, never authored, never tracked. No code signing, notarisation or DMG:
  a bundle that runs on this machine is the whole deliverable; shipping is a
  user-gated decision.
  Spec-impact: the Tauri seam in this tree (src-tauri, default_log_path,
  save_log/load_log) is the same thin-host law — desktop persistence end-to-
  end stays NOT PROVEN until a real session runs.

---

## The process and the body (feeds: factory, session records)

- **body — one body, many renderings: four registers, one home each** —
  `distilled 2026-08-07`
  Takeaway: the factory kept its memory in nine places; every session paid to
  reconstruct where it was, and nothing could be shown to a person who was not
  building it. Rails' coherence was never in the tooling — it was one obvious
  place for each thing. The law: **one body, many renderings** — already
  load-bearing in the build tooling, extended from numbers to the whole body.
  Four registers, one home each: `direction` (what we build and why), `record`
  (what was decided or learned, append-only and dated), `state` (what is true
  now — derived, never authored), `demo` (what can be shown — built artifacts
  with URLs). Derived is never authored: a hand-typed count is a lint failure.
  Capability status is closed and enforced (`built | specced | open`) — sales
  may speak only to `built`. Displayed means ready, extended: a stale artifact
  fails the gate rather than shipping a dead link into a customer call.
  Spec-impact: this tree's tasks/state.json + session.log + SESSION records
  are the `record` register; a fact living in two registers is the defect this
  removes.

---

## Archived and superseded (feeds: decisions, not code)

- **edit (superseded by editor) — the thesis-bearing wall, framed before the
  retarget** — `distilled 2026-08-07`
  Takeaway: projectional direct manipulation — hand-editing the IR spatially —
  is the one mechanism no ancestor ever attempted across seven attempts and
  nine repos, and the milestone existed to produce one binary answer: can a
  human edit the IR through the canvas and feel the edit land in under 100ms
  (p95), with every keystroke and pointer stroke flowing through the same
  typed ledger path as golem and import? A measured no is a successful outcome
  — it triggers thesis rework, not workarounds. Refusal is a first-class
  outcome recorded as a `reject` event. The change was superseded by `editor`
  when D1 promoted Haxe; its one surviving asset — the 500-step latency
  harness and stop condition — was carried across. The banner records the
  process law: a superseded proposal is kept as the record of how the wall was
  framed, and reverts on a user veto.
  Spec-impact: the launch-loop's latency claim in this tree is the same
  harness shape; a sub-100ms feel must be measured under gate, never asserted.

- **golem (archived) — the same seam, before the registry was named** —
  `distilled 2026-08-07`
  Takeaway: the archived golem proposal is the same seam as the live `golem`
  change (bytes not Apps, two gates, ≤2-attempt repair, key as session state,
  refusal-not-exception) — the archive records the pre-registry framing and
  the same four open questions; the live change absorbed all of them. The
  archive's own closing line stands as the honest record: *"until a surface
  exists a golem is reachable only from a test and from run.sh"* — which is
  exactly what `summon` closed.
  Spec-impact: none new; the live golem/launch changes supersede it.

- **typed-scale (parked) — the first proof of the closed-scale idea, parked by
  its own note** — `distilled 2026-08-07`
  Takeaway: the idea that became `scale` was first proven as a standalone pure
  TypeScript package: closed token algebras as branded literal unions,
  arbitrary numbers rejected at the type level, typography as coupled valid
  triples, roles-not-hex, composition rules typed as functions with
  `@ts-expect-error` proof tests. It was parked — "re-derive from this text
  once D1 is promoted; do not implement as written" — because the standalone
  package was the wrong home: the typed scale belongs inside the IR's type
  layer, so the same two gates that refuse an ill-typed edge refuse an
  off-scale margin. The parking note itself is the process lesson: a proven
  idea is re-derived where it always belonged, not implemented where it was
  first proven.
  Spec-impact: the theme.rs/design-system work in this tree is that
  re-derivation; the closed-set discipline must live in the core type layer,
  not in a standalone design package.

---

## The living specs (feeds: core gates, canvas, editor behavior)

- **gesture-undo — a Mark event bounds every gesture; undo is a DAG read** —
  `distilled 2026-08-07`
  Takeaway: `Mark` is emitted at pointer-down and commits at pointer-up; every
  event between coalesces into exactly one `Op` (same writer, same path, gap
  <12ms) — a drag of N moves is one `Set` patch with the final values. Undo
  applies the inverted op and moves the head to the version's parent; redo
  applies the original op; **no undo stack exists anywhere** — history
  capacity is unbounded because it is the ledger, and correctness is tested
  using DAG reads alone. A Mark is the only coalescing break: programmatic ops
  and golem proposals carry no mark. The stack-not-existing is a gated
  scenario, not a style preference.
  Spec-impact: this tree's history/undo (ts/workspace undo/redo) must be DAG
  reads; a grep-shape test proving no undo stack is the honest gate.
  Deeper archive (NOTES 5.1/4.1/4.3/6.1/4.2/7.3/10.x, mined 2026-08-07): five
  findings that the surface law does not say, each landing in this tree:
  1. **The wall was the ledger, not the pointer** (5.1). The drag defect that
     started the change was two defects: a drag committed nothing because the
     history seam recorded *cell values only* — a structural edit had nothing
     to patch, no op could exist for a move. `snap` now carries the document
     as canonical bytes beside the cells; `diff` emits one `app` Set patch
     before the value patches; `restore` parses the document back. A history
     seam over values alone cannot carry structural edits — undo needs the
     document, not a value projection.
  2. **What a drop can mean is fixed by the IR, not by taste** (5.1). No node
     carries a coordinate, so free-form drag to arbitrary pixels is unsayable;
     the only thing a release can say is which stack holds the part and where
     among its siblings. One rule covers reorder and reparent: the innermost
     stack under the pointer receives it. A gesture law that the model cannot
     express is a model gap, not a taste gap.
  3. **Press moved to release** (5.1/4.3). With a drag starting on first press,
     a pointer that never moved is a press, one that moved is a move — read on
     release, measured from the press point (not the last frame), so a tremor
     that crosses a boundary and returns is still a press. Below one lattice
     unit the drop lands where the part already stands, so reading it as a
     press loses nothing the document could have said.
  4. **A refusal must leave a trace** (6.1/4.2/7.3). The event path was added
     because a refusal leaves no version — by construction — and therefore
     left no trace anywhere; the corpus records every act: `Pointer` in tap
     (the hand landed, whether or not the document moved), `Mark` at
     pointer-down, `Key` on input carrying the value on either side, `Struct`
     in commit *only when the head advanced*, `Reject` in the refusal seam
     taking the `Refusal` itself, not its rendering. The strip gets the
     sentence; the corpus gets the path the sentence only says.
  5. **The strict grep stayed strict** (6.1). The corpus's `Log.ops()` returned
     `Array<Op>` and tripped "a history collection exists outside the ledger"
     — the fix was to delete the method, not widen the gate: coalescing is the
     kernel's derivation, so no op collection exists in `ui/` at all. And the
     check found a defect in itself: re-selecting the part to read a field
     back is itself a `tap`, which presses a pressable part — a check that
     drives the surface must know which of its own moves are acts.
  6. **Latency is measured on a real clock, and the harness is a leg** (10.x).
     The 500-step falsifier measured p95 = 4.3ms over 499 steps (23× margin
     under the 100ms thesis); `--virtual-time-budget` skips the idle gap
     before the next frame, which is part of what a hand waits for, so this
     leg runs on a real clock; a synthetic pointer *can* take capture when it
     carries a real `pointerId` (a `MouseEvent` cannot) — the older NOT PROVEN
     line said otherwise and was wrong. A feel claim (sub-100ms) is measured
     under gate, never asserted; the number is reported, never laundered.

- **fractional-index — stable child identity: reorder changes one position** —
  `distilled 2026-08-07`
  Takeaway: each child carries a stable `NodeId` and a `pos` string
  (lexicographically comparable base-64 fraction); render order is `pos`
  ascending; on reorder only the moved child's `pos` changes — one `Set`
  patch on the IR. The `mid(a, b)` algebra is total with named edge cases
  (empty `a`: halve `b`'s first digit; empty `b`: `a + "5"`), and precision
  exhaustion triggers a rebalance of all children to evenly-spaced positions
  (N patches, one per child). Serialization sorts `kids` by `pos` — canonical
  byte-stability is a gate. An empty stack renders zero rows: an empty
  container shows its structure.
  Spec-impact: child ordering in the core's graph/merge must be fractional-
  indexed and keyed, never index-addressed; reorder is one patch.

- **overlay-canvas — two frames per render: content cached, overlay live** —
  `distilled 2026-08-07`
  Takeaway: the backend accepts two frames per cycle — a content frame (scene
  graph projection) and an overlay frame (selection chrome, handles, drag
  ghost), composited above it; an empty overlay means content only. The
  content frame is re-projected only when the IR mutates — pointer moves,
  hovers and selection changes never dirty it; only the overlay updates. The
  overlay carries the selection rect (grammar crayon hairline, 4px radius),
  eight 8×8 filled handles at corners and edge midpoints, and a 50%-opacity
  drag ghost snapped to the lattice. On release the ghost disappears and the
  content re-projects with one `Set` patch at `x` and `y`.
  Spec-impact: the canvas painter here must keep the content/overlay split —
  selection chrome never re-projects the scene; the cheapest honest perf law
  in the tree.

- **property-edit — the inspector projects the IR schema; edits commit as one
  op** — `distilled 2026-08-07`
  Takeaway: the inspector projects a selected node's properties from the IR
  schema by type — closed enum → fixed option set (only values that exist are
  offered, closed at compile time), integer → numeric stepper, string → text
  field. Typing emits one `key` event per keystroke; commit emits one `struct`
  with the `Set` patch, then `mark` — the run coalesces to exactly one
  reversible op (14 keystrokes, one op). An off-scale value refuses at commit:
  field reverts, one plain-language refusal sentence, exactly one `reject`
  event. Live state survives property edits (the morph law): the runtime
  state map is keyed by stable node identity and held outside the IR snapshot.
  Spec-impact: inspector/editor work in this tree inherits schema-projected
  fields, one-op commits, refusal-with-reject-event, and state survival.

- **selection — one value, session state, never the document** —
  `distilled 2026-08-07`
  Takeaway: clicking a rendered node selects it; at most one node in v0; the
  selected node renders in the grammar crayon; **selection is session state —
  it never appears in the IR snapshot**. Clicking empty space deselects and
  appends nothing; a pure selection appends exactly one `pointer` event and
  creates zero ops (the DAG does not advance). Selection survives page
  switches — the inspector and layers reflect it on every page. Hit-testing
  returns the topmost node at the pointer (painter's order, children before
  parents), over the laid-out bounding box.
  Spec-impact: the canvas selection here must be view state with zero-op
  clicks and cross-page survival — selection in the document is the defect.

- **golem-seam — one mutation path for all writers** — `distilled 2026-08-07`
  Takeaway: the editor exposes exactly one write entry point for IR mutation
  (`Ops.applyOp`); human, golem and import all submit `Op` values through it,
  and a compile-time test proves no other ledger-writing symbol is referenced.
  The golem proposes property-grain ops — the same `Set`/`Insert`/`Remove`
  patches as human pointer edits, byte-identical ignoring id and writer — never
  raw AST or code strings. Invalid golem proposals enter the budgeted repair
  loop (2 invocations, refusal trail) and the invalid state is never
  committed; the refusal is returned and a `reject` event (writer Golem) is
  appended. The golem's read access is a snapshot — never blocking writes.
  Spec-impact: this tree's core mutation path must be a single seam with a
  compile-time proof; a second write path is the defect.

- **golem-proposer — two call shapes, one byte interface, policy in one
  place** — `distilled 2026-08-07`
  Takeaway: the live spec of the golem seam: exactly two entry points (`create`
  prompt→bytes, `repair` bytes+refusal→bytes, signature unchanged); neither
  returns a parsed value — the judge stays the parser. Provider is a closed
  registry entry (adding one is one enum branch; the compiler enumerates every
  call site). The loop policy (attempt count, identical-bytes stop, trail
  accumulation) is a pure step function held in exactly one place, driven by
  both a sync and an async driver — proven behaviour-preserving by the 17/0
  gate passing byte-identically. Failure is a refusal never an exception; at
  most two provider calls per parse. The key never leaves session state —
  gated by grep, not promise. Gates never touch the network.
  Spec-impact: the golem legs here inherit two-shapes-one-interface, the
  single-location bound, and network-free gates against recorded transcripts.

---

## Queued from the investor sync (feeds: the founder's scholar queue, 2026-08-08)

Source: the user's investor sync (INVESTOR-SYNC-01), whose opening counsel is a
functional-programming learning path. Status `queued` — nothing here is read
or distilled yet; the entries record the recommended path and its stated
reason so the founder's queue is re-readable, not re-derived.

- **SICP — "Structure and Interpretation of Computer Programs"** — `queued
  2026-08-08` — the sync names it the gold standard for understanding how
  languages are constructed and how complex logic is expressed through simple
  building blocks. Queued, not yet read.

- **Category Theory for Programmers (Bartosz Milewski)** — `queued
  2026-08-08` — the sync names it as the mathematical basis for Monads and
  Functors, the patterns governing how data flows through composed functions.
  Queued, not yet read.

- **Elixir official getting-started guide + Elixir School** — `queued
  2026-08-08` — the sync's recommended Elixir entry points; the loaded
  concepts are the pipe operator `|>` (chains that read as data pipelines)
  and pattern matching (replacing conditionals). Queued, not yet read.
  Relevance note: Elixir/BEAM stays vocabulary, never a compiler here (T1,
  T25) — the queue is the founder's, not the product's.

- **BEAM experiments (GenServer chat server, distributed counter,
  fault-tolerant pipeline, turn-based game server)** — `queued 2026-08-08` —
  the sync's four practice builds for the Actor Model: `GenServer` state and
  per-user processes, distributed Erlang clustering, supervision-tree
  restarts ("let it crash"), and one lightweight process per game session.
  Queued, not yet built. The fault-tolerance lesson is the one the tree
  already answers with the log, not a supervisor (T1 note, T27 L5).

---

## The generation model: spec → synthesize → prove (feeds: golem, factory, emit)

- **peterman-pod — "Creator of Lean" with Leonardo de Moura (Lean + Z3 creator)** —
  `distilled 2026-08-10` — Ryan Peterman's pod (developing.dev, ex-Staff engineer
  Instagram) interviewing Leonardo de Moura on how Lean + AI change software and
  math. The load-bearing takeaway for Valoric: **Lean is "a programming language
  where you can write code and also write proofs"** — and the model that makes it
  industrial is specification-first generation with AI as proof maintainer.

  Takeaways, each a mechanism, not a metaphor:

  1. **Spec-first, then synthesize + prove.** You write what you want
     mathematically (the spec); the AI synthesizes code *and* a proof that the
     code meets the spec. "If you can express in math what you care about in your
     program, you can verify using Lean." The IR is Valoric's spec language; the
     gate is the proof checker; the pipeline is the synthesizer.
  2. **Inefficient program as specification.** A naive implementation is itself a
     correct spec. "Write a very 'this is what I want' in a very naive way. Ask
     AI: generate the efficient version and prove equivalence to my inefficient
     one." Kim Morrison translated zlib to Lean and proved compress→decompress
     correctness in one week — "science fiction" six months prior.
  3. **Proofs over tests.** Dijkstra: testing shows presence of bugs, never their
     absence. A proof covers all cases. "With a well-written specification,
     there's no point testing anymore." Tests remain for the unformalizable
     (latency, feel, target gaps). AlphaProof's IMO silver and OpenAI's frontier
     math both rely on Lean's machine-checkable proofs, not sampled tests.
  4. **AI as proof maintainer.** The real cost of formal verification was never
     writing the proof — it was *maintaining* proofs as code changes ("you don't
     remember why anymore"). AI eliminates this: "I asked AI to rewrite these
     proofs... it came up with the new proofs for me." Previously formal
     verification took 10× the time of writing the program; "AI eliminates this
     pain." Proof maintenance is the factory's job, automated.
  5. **Proof checking = type checking.** The kernel that checks proofs is small
     and trustable (~5,000 lines). Valoric's equivalent: the Rust fold + gate
     scripts are the small deterministic trust base; everything above is
     regenerable.
  6. **Human = spec author.** "People love to write prototypes. Transforming it
     into a product is never fun." The factory owns the transformation; the human
     owns the intent. People define *what*; AI implements + proves. Formalizing
     also forces understanding: "Anybody that formalizes something understands the
     subject way better after."
  7. **Dependent types as invariants.** A type may depend on a *value* (a field
     whose type is a proof that `index < len`). Illegal states unrepresentable by
     construction. With AI, "the AI can synthesize the proofs for you." This is
     constructive data modeling made machine-checkable — the reason de Moura chose
     dependent type theory over higher-order logic ("I would never attract serious
     mathematicians with HOL").
  8. **Lean as a real programming language.** Half a million lines of Lean power
     an AWS AI compiler; proofs are "a bonus." So Haxe is Valoric's Lean: a real
     language that is simultaneously the GUI, the workbench, the IR output, and a
     projection target — not a toy that only proves things.
  9. **Extensibility without asking.** Users build extensions (Lean Verbose, Veil,
     visualizations) without consulting the core team. Generated applications
     must be similarly extensible at the projection boundary.
  10. **People skills are load-bearing.** De Moura's advice to his younger self:
      "work on your people skills because it helps a lot" — even for the most
      technical work. The factory's scholar/teacher/student roles exist to
      prevent exactly the isolation that technical depth encourages.

  Spec-impact: `CLAUDE.md` §4 (spec-first generation, the Lean model) and §5
  (proofs over tests); `FACTORY.md` (the generation model: spec → synthesize →
  prove → maintain); `VISION-LOCK.md` (the one-language thesis, Haxe-as-Lean);
  `DESIGN.md` (outcome-based generation, the Ivan Zhao bar). The inefficient-
  program-as-spec pattern is the default generation strategy: naive spec → AI
  optimizes + proves equivalence.
