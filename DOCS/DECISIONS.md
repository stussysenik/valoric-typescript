# DECISIONS

Status vocabulary: `proposed` (an agent's recommendation), `contested` (the user has
pushed back; blocks any spec that depends on it), `agreed` (**user-promoted only**).

A decision here is re-read, never re-derived. If a session finds itself re-arguing an
`agreed` entry, that is the defect.

---

### T1 — Languages: TypeScript + Rust, closed set
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** The runtime languages are TypeScript (strict) and Rust. The set is
  closed. Not Go, Python, Gleam, Scala, Clojure, Lisp, or a new language.
- **Why:** Every added language is a second definition of the document and a second
  place for it to drift. The three verbs (point, wire, animate) are only one product if
  they are one document, and one document wants one core.
- **On fault tolerance (the Gleam/BEAM question):** fault tolerance here is bought with
  a durable append-only log and a pure replay function, not with a supervision runtime.
  An OTP supervisor restarts a *process*; it does not restore a *document*. If the log
  is on disk and `state = fold(events)` is pure, a crashed server loses nothing that
  matters. Revisit only if the server grows long-lived stateful sessions that cannot be
  reconstructed by replay.
- **On a bespoke language:** the grammar this product needs is a typed document algebra,
  which is a library, not a language. Writing a language would spend the one scarce
  resource (T4) on a layer nobody is asking to buy.
- **Supersedes:** the Haxe D1 in `~/Desktop/valoric` **for this repo only**. That
  decision stands unchanged in its own tree.

### T2 — Haxe is the kernel authority, not a dependency of this repo
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** `~/Desktop/valoric` is read-only from here. This repo does not import,
  compile, or vendor Haxe. Where the Haxe tree has already proved a law (weld order,
  parity goldens, coalescing, the version DAG), that law is *restated as a requirement*
  here and re-proved by this repo's own gates against this repo's own implementation.
- **Why:** a cross-language build dependency on day one is the slowest possible start,
  and the value in the Haxe tree is the **laws**, which are portable as text. Haxe's
  multi-target emit becomes interesting again later, when there are legs to emit to.

### T3 — Local-first: append-only log, `state = fold(events)`
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** The document lives on the user's disk. All mutation is an append-only
  event log. State is a pure fold. The server is a relay and a cache, never the source
  of truth. Offline is the default path, not a degraded mode.
- **Why:** it makes undo, replay, branch, diff, analysis, and sync all be *reads of one
  structure* instead of six subsystems. Inherited directly from the `ledger` proposal in
  the Haxe tree, which sized the same structure as the day-one revenue contract.

### T4 — The moat is developer velocity
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** The concept is copyable and will be copied. Optimize every decision for
  *how fast the next change lands safely*. A feature that slows the next ten features
  down is negative value even if it demos well.
- **Why:** what is not copyable in a quarter is the document model that makes three
  verbs one document, the gate discipline that allows fast change without breakage, and
  the local-first log that is correct offline. None of those are secrets; all of them
  are compounding.

### T5 — Wall time is data, logical order is truth
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** Every event carries both a monotonic sequence number and an injected
  wall-clock timestamp in integer milliseconds. **The fold reads the sequence and never
  reads the timestamp.** Timing is therefore analysis-grade without ever being
  correctness-relevant.
- **Why:** this is what lets the product have Redux-DevTools-grade instrumentation —
  per-action latency, gesture duration, a real flamegraph of a session — while keeping
  replay bit-deterministic. Follows the `clock` proposal's finding in the Haxe tree:
  time is injected, never read by the kernel.
- **NOT PROVEN:** that the analysis surface is useful to anyone but us. No user has
  seen it.

### T6 — The composite: four layers, dependencies point downward only
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** `EDGE → DATA → ALGEBRA → SHELL`, depended on downward only.
  **DATA** is values with zero behavior. **ALGEBRA** is pure functions with zero state,
  and is the *only* home for business logic. **SHELL** renders data and dispatches
  intents and holds no rule about what the document permits. A layer that reaches
  upward is the defect. See `DOCS/VISION.md` §2.
- **The mechanical test:** every product rule must be runnable headless with no browser.
  If a rule can only be evaluated in the shell, it has leaked and gets moved.
- **Why:** this is what makes the surface disposable. Layer 4 is fashion and will be
  rewritten; layers 2–3 are what the product *is* and must survive that.

### T7 — Homoiconic document instead of an embedded scripting runtime
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** User-authored logic inside a document — layout rules, motion curves,
  generated structure — is expressed as a **pure expression tree that is itself document
  data**, evaluated by the algebra. No embedded Lua, Ruby, JS, or other scripting
  runtime is added to the core.
- **Why:** a script holds state the log cannot see, so a document containing one is no
  longer replayable — and replay is the foundation undo, branch, sync, and analysis all
  stand on. The instinct behind the temptation ("lisp-out", user-programmable layout) is
  correct and is *better* served by homoiconicity: once ops, layout rules, and motion
  curves are the same kind of data, macros, generation, diffing, and transformation are
  one mechanism — a pure function from document to document.
- **Refused with reason, so it is not re-argued:** Lua (state escapes the log), Ruby
  (second definition of the document, second ecosystem), a bespoke language (spends T4
  velocity on a layer nobody buys).
- **Revisit if:** a case appears where user logic genuinely must be Turing-complete
  *and* need not be replayable. Sandbox it at the edge, never in the core.

### T8 — State is locked to disk, never to a conversation
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** `tasks/state.json` is the single board of record for where the build
  stands; `tasks/session.log` is the ordered narrative, one line per commit. Both are
  written before a session ends. `next` holds only units an agent can close; open
  questions go to `parked`, filed by sitting (`DEVICE`, `REVIEW`, `DECIDE`, `SCHOLAR`).
- **Why:** conversation history is assumed lost between sessions. A verdict is written
  once with its date and re-read; re-deriving a settled verdict is how a queue turns
  into a stream of questions.

### T9 — A gate's own reach is part of the gate
- **Date:** 2026-08-02
- **Status:** `agreed`
- **Decision:** every gate SHALL prove it can see the sources it claims to check. A
  guard that decides *whether* to run a check is itself a check and gets the same
  scrutiny as the check it guards. `verify.sh` uses `find` rather than a shell glob to
  discover sources, because `ts/**/*.ts` does not match `ts/index.ts` without `globstar`.
- **Why:** found the hard way. `ledger` §10 was implemented, `pnpm check` and the TS
  binding test both passed when run by hand, and `verify.sh` still printed
  `TypeScript: no source under ts/ — pnpm check not run` and exited 0. `tasks/state.json`
  meanwhile recorded `pnpm check` as a step the gate *ran*. Every individual claim was
  made in good faith and the composite was false: a green gate, a NOT PROVEN line
  describing a state that was no longer true, and a board entry crediting a run that
  never happened. This is exactly the failure `CLAUDE.md` §5 names — a gate that passes
  because of something other than the thing it tests.
- **How to apply:** when a gate reports a leg as absent, verify the absence before
  believing it. `find`-based discovery over globs. A `NOT PROVEN` line that is *stale* is
  worse than one that is true, because it reads as diligence.
- **Revisit if:** never — this one only tightens.

### T10 — expr v0.4.0: the IR is document data, and how it is evaluated
- **Date:** 2026-08-02
- **Status:** `proposed` — adopted from the approved `expr` spec text and implemented;
  promotion to `agreed` is the user's act, alongside the other proposed entries.
- **Decision:**
  - The expression tree is document data: `Lit | Ref | Call | Clock` nodes stored as
    paths and fields, with **no new event `Kind`** and no change to the canonical
    format. A v0.1.0 log must still parse and fold to the same bytes.
  - `eval(state, expr, clock) -> Result<i64, EvalError>` is a **second pure pass beside
    the fold**, never inside it — the fold stays the raw state and its capacity bound
    survives.
  - A **fixed depth bound of 64** terminates reference cycles with a named `Cycle`
    error. Chosen over cycle detection as the proposal recommended: cheaper, total, and
    the error is more useful.
  - Integer `div` **truncates toward zero** (`div(-7, 2) == -3`), stated in
    `DOCS/FORMAT.md` §4.2.
  - The operator set is closed at `add sub mul div min max lerp`; arithmetic is checked
    `i64`, so overflow and division by zero are named errors, never panics and never
    wrong numbers.
  - **Refinement over the proposal's sketch:** `lerp` takes four arguments
    `(start, end, clock, duration)` rather than three. The proposal's
    `Call(lerp, [start, end, Clock])` cannot know the duration, which the motion re-read
    supplies from the motion node's own `duration` field. A three-argument lerp would
    need a magic scale, which is worse.
  - Wires and motion are **re-read, never rewritten**: an active v0.3.0 `wire:` node
    propagates its `to` from its `from` through `eval`, with no propagation machinery
    and no observer; an active v0.3.0 `motion:` node evaluates as its own fields'
    `lerp(start, end, clock, duration)`. The stored bytes are the v0.3.0 bytes.
  - The clock is an input to `eval`, never a read: nothing under `core/src/` consults a
    wall clock, enforced by a grep gate whose needles live outside the sources.
- **Why:** `VISION.md` §3 and T7 — a computation that lives in the document stays
  replayable, and the emit targets (v0.5.0, v0.6.0) can only be honest projections of a
  document that already *contains* expression graphs, not merely rectangles.
- **NOT PROVEN:** that the closed node/operator set is the set real documents need —
  that verdict arrives with the emitters, which are the honest test of the IR claim.

### T12 — merge v1.0.0: the format freezes; the merge law is LWW
- **Date:** 2026-08-03
- **Status:** `proposed` — the user approved proceeding with the three open
  questions' recommendations; promotion to `agreed` is the user's act.
- **Decision:**
  - **Winner rule — accept.** Same-field conflicts resolve by last-write-wins on
    `(t, w, kind, canonical payload)`: greater `t` wins; ties by `w` (wire
    spelling), then by canonical payload bytes. Two events with the same
    `t`, writer, kind, and payload are the same event (dedupe). The losing
    write is **not deleted** — it stays in the merged log as replayable history.
  - **`seq` is density, not identity.** A machine's `seq` is local numbering
    (`durable` re-derives it from the file length). Merge therefore dedupes by
    *content* — `(t, w, kind, payload)` — never by caller-provided id or by
    `seq`; it re-hashes every event it is handed. Two offline machines that
    each wrote the same bytes produce one event, not two.
  - **The sort key is total.** Equal content keys dedupe away; among the copies
    the deterministic pick is the smallest original `seq` (order-independent, so
    `merge(a,b)` and `merge(b,a)` are byte-identical). The merged log is
    renumbered densely from 0 in sorted order, so the merged bytes are a pure
    function of the union's content — commutativity, idempotence, and
    associativity hold at the byte level, asserted by property tests on both
    legs.
  - **The I/O seam is TS-side — accept.** `core/src/store.rs` is a pure
    in-memory store (append, snapshot, load, no file I/O). `ts/store.ts` owns
    read/write: node fs in tests, Tauri's fs in the app. The wasm leg gets no
    file API.
  - **The freeze is a fixture, not a sentence — accept.**
    `core/tests/fixtures/v0.1.0.log` (a real mixed-writer gesture: human drag,
    golem proposal, import) plus a pinned SHA-256 literal asserted by both
    legs, plus `fixture == serialize_log(same events)` so drift in either
    direction fails the gate. Re-pinning is a decision, never an edit.
- **Why:** this is the v1.0.0 roadmap gate — "a document authored offline on
  two machines converges without a server round-trip, under a property test".
  The merged log is the same bytes a relay would carry; nothing here
  forecloses the later server tier.
- **NOT PROVEN, and printed by the gate:** multi-process concurrent appenders
  to one file (one writer per file is the offline-machine model), a
  server/relay round trip, any automatic conflict UI.

### T11 — emit-flutter v0.6.0: second target and layout mapping
- **Date:** 2026-08-02
- **Status:** `proposed` — implemented and verified; promotion to `agreed` is the user's act.
- **Decision:**
  - **The core is target-blind:** Neither the core codebase (`core/src/`, `core/tests/`) nor the adapter interfaces know about Flutter/React platform vocabularies (`flutter`, `widget`, `jsx`, `react`). Enproved by updated grep gate assertions.
  - **Layout mapping via Stack + Positioned:** Since the document represents layout elements with absolute coordinates (`x`, `y`, `w`, `h` or `left`, `top`, `width`, `height`), we map child widgets to `Positioned` widgets. These are placed inside a `Stack` returned by the parent widget.
  - **Divergences and Dart Types:** Flutter widget offsets and dimensions require `double` parameters. We evaluate and output these values as `.0` double literals (e.g. `left: 240.0`).
  - **Top-Level Root Context:** The top-level root widget has no parent `Stack` to receive a `Positioned`. The root widget class `FlutterRoot` therefore returns a styled `Container` directly instead of a `Positioned`.
  - **Projection metadata:** React emits wire/motion data as DOM `data-*` attributes (runtime-accessible). Flutter emits them as Dart comments (compile-time only). Both carry the same document paths and values.
- **Why:** To test the intermediate representation (IR) hypothesis: a single model must drive two completely distinct widget trees and runtimes (React DOM vs. Flutter widget tree) without target-specific adjustments inside the core engine.


### T13 — removal: the delete verb in the event format (additive kind)
- **Date:** 2026-08-07
- **Status:** `proposed` — implemented and verified; promotion to `agreed` is the user's act.
- **Decision:**
  - **The format gains `kind: "remove"` — accept.** The closed kind set grows
    from {set, mark_open, mark_close} to include remove. Payload shape
    unchanged: `{path, fields}`, with `null` values naming the fields to
    delete. An empty `fields` map deletes the whole node. The kernel's ledger
    verb set is `set | insert | remove` (sibling ledger spec), so the verb
    itself is inherited; the null spelling is ours.
  - **No `old` values journaled — accept, deviation from the kernel.** The
    kernel's `remove` carries `old`; ours derives the inverse patch at
    coalesce from the running state (the same way a set's `inv` is derived).
    Journaling `old` adds bytes and splits merge's content-dedupe.
  - **Parse law — accept:** a `set` event must carry only integers; a `remove`
    event only nulls (or empty). One spelling per fact; enforced at every
    event-constructing boundary.
  - **The freeze holds — accept.** The v0.1.0 fixture contains no remove
    events and its SHA-256 pin is untouched. An additive kind is the argued
    format decision T12 requires, not a re-pin.
  - **Undo/redo are journaled with `w: "human"` — accept.** Undone edits are
    replayed by a reload as undone, closing the mvp NOT PROVEN line.
  - **`MERGE_FINGERPRINT` re-pinned — accept, recorded.** The merge generator
    now emits removals; the law is unchanged, the generator is harder. The
    re-pin is this change's decision (T12: re-pinning is a decision, never an
    edit).
- **Why:** the mvp change (§2.3) refused removal-bearing proposals by name
  because the format could not journal them. Two consequences: a model
  proposal cannot replace a document, and an undone edit does not survive
  reload. This is the deliberate format change the mvp session's bookkeeping
  called for.
- **NOT PROVEN, and printed by the gate:** structural delete semantics
  (removal does not cascade; orphaned subtrees are refused, model retries).

### T14 — responsive by construction: layout belongs to the IR
- **Date:** 2026-08-07
- **Status:** `proposed` — the user explicitly requested this direction; promotion to
  `agreed` is the user's act.
- **Decision:** Responsive behavior is part of the typed document and its layout
  algebra, not a shell-only CSS pass. Every layout node and emitted target must carry
  enough constraints to produce a usable result across phone, tablet, and desktop
  contexts. Fixed coordinates remain valid document data, but they are not sufficient
  as the only layout vocabulary.
- **Implementation law:** the layout layer SHALL model container context, minimum and
  maximum sizes, flow or stack relationships, alignment, and breakpoint-independent
  constraints. Emitters SHALL map those constraints to native responsive primitives
  rather than stamping a desktop screenshot into each target. The shell may provide
  interaction-specific adaptation, but it must not invent a second responsive model.
- **Inspiration and boundary:** Tachyons' composable, constraint-oriented utility
  vocabulary is a reference for the ergonomics, not a dependency and not the document
  model. The IR remains typed, canonical, replayable, and target-blind.
- **Acceptance:** one fixture is rendered at 320px, 768px, and 1440px; the preview and
  each supported emitter preserve readable content, reachable controls, and no
  horizontal overflow. A refusal is named when a source layout cannot satisfy its
  constraints; silent clipping is not a valid output.
- **Why:** responsiveness is a correctness property of generated work. Treating it as
  polish makes every importer, emitter, and future agent proposal repeat the same
  solved problem and guarantees drift between preview and output.
- **NOT PROVEN:** the final constraint vocabulary and the first brownfield fixture.

### T15 — the wire graph is typed: self, orphan, and duplicate connections are refused before append
- **Date:** 2026-08-07
- **Status:** `proposed` — promotion to `agreed` is the user's act.
- **Decision:** A wire is a graph edge, not a free-form ref. The grammar owns its
  endpoints: an active wire may not self-loop (`self_wire`), may not dangle
  (`orphan_wire` — endpoint node missing, endpoint field missing, or the endpoint is
  itself a wire/motion/expression node), and a connect to an already-active wire is a
  duplicate (`duplicate_wire`). Inactive wires are tombstones and carry no graph
  claim. Refusals are byte-neutral and named.
- **Why duplicate_wire exists:** the first version of this change had no duplicate
  rule. A second `active=1` write on a live wire coalesces into a no-op op
  (fwd == inv), which the DAG's undo can only re-apply — the wire survived undo in a
  real browser session. The rule makes the invalid state unrepresentable instead.
- **Compat note:** the v0.3.0 verb tests wired to fields that did not exist; they now
  wire between existing fields of one node (feedback is legal). The expr cycle
  fixture (`wire:a.x->b.x` / `wire:b.x->a.x` without nodes) is eval-only and now
  explicitly grammar-illegal.
- **NOT PROVEN:** wires drawn from a source pin to a target pin in the browser are
  verified mechanically (pixel probe + status text); the visual verdict on the Logic
  graph is the user's (CLAUDE.md §9).

### T16 — the motion timeline is typed: trigger, curve, and endpoints are closed tokens
- **Date:** 2026-08-07
- **Status:** `proposed` — promotion to `agreed` is the user's act.
- **Decision:** A motion node keeps its v0.3.0 bytes and gains two optional integer
  tokens: `at` (the trigger — a clock offset; the value holds at `start` before it)
  and `curve` (the easing, a closed set: 0 linear, 1 ease_in, 2 ease_out,
  3 ease_in_out). Easing is exact fixed-point integer arithmetic (scale 4096) so the
  timeline is deterministic and byte-identical on every leg; floats stay
  unrepresentable in the document model. `end` is the transition target: editing it
  edits the state transition, `at + duration` is the settle point, and the value
  holds there.
- **Why closed tokens:** a stringly-typed motion vocabulary would let every emitter
  invent its own easing grammar and drift apart (the product-horizon risk table names
  "Motion becomes stringly typed" as a failure mode). An integer code from a
  grammar-enforced closed set is the same law as every other document token, and a
  target emitter can map it to GSAP/Origami/Motion names at its own boundary.
- **Why noop_motion exists:** the same no-op op failure class that hit wires — a
  byte-identical active write coalesces into fwd == inv, which the DAG's undo can
  only re-apply. A no-change motion edit is refused before append.
- **Compat note:** absent `at`/`curve` evaluate as 0, so every pre-existing v0.3.0
  motion evaluates exactly as before. Keyframes, springs, loops, and playback rate
  remain out of scope (sibling clock spec names the same bounds).
- **NOT PROVEN:** the browser timeline inspector edits (typed controls, refusal
  naming) are verified mechanically; the visual verdict on the Motion page is the
  user's (CLAUDE.md §9).

### T17 — the adversarial corpus lives in one file; its budget is per-leg and calibrated
- **Date:** 2026-08-07
- **Status:** `proposed` — promotion to `agreed` is the user's act.
- **Decision:** The adversarial-corpus acceptance (product-horizon: "bounded
  computation and explicit sandbox seam") lives in exactly one file,
  `core/tests/adversarial.rs`. A parallel-session draft (`zz_timing.rs`) duplicated
  the same four tests and was retired; its two `zz_time_*` diagnostics were folded
  into the one file, native-only. The wall-clock budget is per-leg, calibrated to
  measured baselines: native debug ~2s → 10s bound; wasm32 debug ~12s idle / ~25s
  under parallel load → 60s bound. The wasm leg measures with `Date.now()` through a
  `wasm_bindgen` seam because the wasm32 runtime has no `SystemTime`
  (`SystemTime::now()` panics — that panic was the gate red, not a benchmark).
- **Why one file:** the same acceptance proved twice is two places to drift. The
  duplicate was already drifting (5s vs 10s budget, all-paths vs sampled cycle
  checks) before it broke the gate. DRY is a gate property: `zz_timing.rs` carried
  four clippy `-D warnings` failures that `adversarial.rs` had already fixed.
- **Why per-leg budgets:** one bound calibrated to native fails forever on wasm
  (12-25s > 10s); one loose enough for wasm would gut the native guard. The budget's
  job is turning a hang into a named failure on both legs, with documented headroom.
  A comment claiming "~6s on wasm32" without a measurement was a sentence, not a
  gate — the gate caught the lie the first time it ran (12.2s, 24.8s).
- **Why Date.now():** the core never reads a clock (surface.rs proves it on both
  legs); a test file reading the wall clock to time its own corpus is measurement of
  the gate, not document state. The system-clock absence rule is about the model.

### T18 — structural sharing in fold: node maps are Rc-backed, copy-on-write
- **Date:** 2026-08-07
- **Status:** `proposed` — implemented and verified; promotion to `agreed` is the user's act.
- **Decision:** `State`'s node maps become `Rc<BTreeMap<String, i64>>` (fold.rs).
  Deriving a state from another state — `apply_op`, the incremental `fold_from`, or
  a plain clone — bumps the shared handles and clones only the nodes the new
  events or op actually touch (`Rc::make_mut`). Untouched nodes are the same
  allocation in both states, observed mechanically via a doc-hidden
  `State::node_sharing` instrument (2 handles = one map, two states). The law is
  unchanged and proven: `fold_from(fold(prefix), suffix)` is byte-identical to
  `fold(prefix + suffix)`, removals included; apply-op/fold/replay bytes are
  untouched, so no fingerprint or fixture re-pin (merge/expr/canonical all green
  on both legs).
- **Why Rc and not a different structure:** the ledger refuses a document
  schema, so the node map is the sharing unit. `BTreeMap` clone is deep; `Rc`
  clone is a bump. The wasm32 leg is single-threaded, so `Rc` is sound there
  too — the wasm leg runs the identical sharing tests.
- **Why an instrument on State:** the gate (verify.sh "structural sharing" leg,
  core/tests/sharing.rs) must observe sharing to prove it; a strong-count read is
  the observation. It is read-only and doc-hidden — not part of the document model.

### T19 — the history surface reads the DAG, never moves it
- **Date:** 2026-08-07
- **Status:** `proposed` — implemented and verified; promotion to `agreed` is the user's act.
- **Decision:** the workbench face gains a history surface (product-horizon
  "Finish the professional workbench face"): one dominant action (Undo) beside
  the active branch, with click-to-inspect prior heads. The seam is pure reads:
  `History::branch()` lists the active branch (version id, commit label, op
  name, oldest first) and `History::state_at(head)` folds a prior head from
  genesis without moving the DAG — undo/redo state, the redo tip, and the
  current head are untouched by inspection. Commit labels are stored in a
  side map (`History.names`), never in `Version`, so the pinned version hashes
  and every fingerprint stay byte-identical. The dock is dumb
  (ts/workspace/history.ts renders a view and fires api calls); the shell owns
  the DAG and journals undo/redo through the one journaling law (`journalOp`,
  removal §4.2) — the keyboard path and the dock path share `undoJournaled`/
  `redoJournaled`.
- **Why a dock and not a pane:** the panes are per-page pairs (Layers/
  Inspector, Palette/Inspector); history is a cross-page surface like the
  Aspect dock, toggled from every page toolbar, and rides the right edge on
  narrow viewports (same fixed-position rule as Aspect).
- **Why reads only:** "inspect prior heads" is a read (product-horizon spec,
  infinite history); restoring a prior head would be a new op on the log, which
  is a different feature and stays unspecified.
