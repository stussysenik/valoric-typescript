# DECISIONS

Status vocabulary: `proposed` (an agent's recommendation), `contested` (the user has
pushed back; blocks any spec that depends on it), `agreed` (**user-promoted only**).

A decision here is re-read, never re-derived. If a session finds itself re-arguing an
`agreed` entry, that is the defect.

---

### T13 — One product: Haxe GUI, Rust kernel, TypeScript seams
- **Date:** 2026-08-09
- **Status:** `agreed` — user-promoted in session
- **Decision:** Valoric is one product, not separate Haxe and TypeScript applications.
  Haxe is the canonical GUI/workbench direction; Rust owns the durable document kernel;
  TypeScript owns browser, adapter, generated-runtime, CLI, and provider seams. Inertia
  is the first generated application target. The migration is not yet built.
- **Why:** The Haxe tree already expresses the intended native workbench and its design
  language. The TypeScript/Rust tree already proves deterministic document and adapter
  laws. Keeping them as competing products loses the vision; merging them without a
  boundary loses the gates. One product with explicit ownership preserves both.
- **Borrowed ideas:** MoonBit, OTP, Gleam, LiveView, Nim, Ruby, and Lua may influence
  designs or tooling, but enter production only through a named boundary and gate.
- **Fork rule:** Origami, Penpot, Onlook, and similar projects require a license,
  capability, boundary, maintenance, exit, and compatibility packet before import.
- **Revisit if:** the Haxe workbench cannot meet the native/web benchmark against the
  Rust kernel, or a measured requirement proves a different production boundary.

### T13b — Spec-first generation model + one-language thesis (the Lean-level standard)
- **Date:** 2026-08-10
- **Status:** `agreed` — user-promoted in session
- **Decision:** Adopt the Lean model (de Moura, Peterman Pod 2026-08-10) as Valoric's
  generation paradigm: **spec → synthesize → prove → maintain**. The IR is the
  specification language; the gate is the proof checker; the pipeline is the
  synthesizer; AI is the proof maintainer. Default generation strategy: the
  inefficient/naive program *is* the spec — AI optimizes and proves equivalence.
  Proofs over tests where a spec exists; tests guard the unformalizable residual.
  Separately, adopt the **one-language thesis**: a builder's project is created in
  one manageable language (Haxe) and that is enough — one spec, every target,
  native-quality projections. Haxe is Valoric's Lean: GUI + workbench + IR output +
  projection target. The quality bar is Ivan Zhao / Notion (outcome-based: the AI is
  judged on the outcome, not the artifact) and Meta's native-mastery bar (native
  fluency is the product, not web-wrapped quality). Greenfield and brownfield held
  to the same bar.
- **Why:** Lean proved one language can be spec language + proof assistant + real
  language (500k lines at AWS). Valoric's IR→generate→gate pipeline is the same shape.
  The podcast's mechanism-level takeaways (spec-first, AI proof maintenance,
  dependent-type invariants, human-as-spec-author) map onto existing architecture
  and sharpen it. The one-language thesis is the sell: "describe once, get a
  provably-correct Haxe projection today, ship native everywhere tomorrow."
- **Evidence:** `DOCS/READINGS.md` — peterman-pod entry (distilled 2026-08-10).
- **Spec-impact:** `CLAUDE.md` §4, §5; `FACTORY.md` generation model; `VISION-LOCK.md`
  one-language thesis; `DESIGN.md` outcome-based generation.
- **Revisit if:** spec-first generation proves slower than prompt-to-code for the
  target classes that matter, or the one-language thesis fails to produce native-
  quality output on a required platform.

### T14 — Haxe-first cross-platform projection and layered learning
- **Date:** 2026-08-09
- **Status:** `agreed` — user-promoted in session
- **Decision:** Generation is IR-first and Haxe-first: brief -> canonical IR ->
  cross-platform wireframe/Haxe projection -> replaceable target projections -> runtime
  evidence. Every generated application carries the Haxe projection or a named refusal.
  React, Flutter, Svelte, Vue, Inertia, and future outputs are variables after that seam.
  Atomic IR learning lands in Rust/specs/gates; workbench treatment learning lands in the
  versioned Haxe surface; runtime learning lands in the corpus and runtime gates, then
  changes prompts, specs, refusal rules, or projection policies through traced diffs.
- **Why:** A Haxe-first projection makes styles and relationships understandable before a
  stack is selected, so switching targets is a projection change instead of a rewrite. The
  layered learning boundary prevents books, model behavior, or target-specific runtime
  quirks from becoming hidden canonical semantics.
- **Revisit if:** a measured cross-platform wireframe benchmark shows Haxe cannot explain
  the same folded document across the required native and web surfaces, or a target requires
  document semantics that cannot be represented by the existing IR.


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

### T20 — relay open questions ruled: full-log, axum, manual sync, no attribution
- **Date:** 2026-08-07
- **Status:** `agreed by user ruling` — the four open questions in
  openspec/changes/relay/proposal.md were answered by the user in-session
  (2026-08-07); the build proceeds on these answers.
- **Decision:** (1) **Full-log exchange** — the client sends its whole log and
  the server answers its whole merged log; no diff protocol, no cursor (seq is
  renumbered by every merge, so a cursor would have to be content-based).
  (2) **axum** for the HTTP surface — one `POST /sync/<project>` endpoint; the
  standard stack lands safely (T4) and adds one well-audited dependency.
  (3) **Manual sync trigger only** — a Sync command in the status strip; the
  editor never waits on the network and offline stays the default path.
  (4) **No device attribution** — `w` stays `human | golem | import`; the
  conflict UI names byte counts and LWW outcomes, never device names.
- **Why full-log:** merge is commutative and idempotent, so the response can
  never be stale and a re-sync can never diverge; a diff protocol saves
  bandwidth at the cost of a content-addressed cursor design.
- **Why axum over a hand-rolled std listener:** a hand-rolled HTTP/1.1
  surface is more code and more risk for zero benefit at this scale; axum's
  routing + body handling is the smallest correct transport. The pure
  `handle`-style function still exists so tests exercise bytes without a port.
- **Why manual:** a background auto-sync would put network waits in the boot
  path; sync is an explicit user act, like save in an offline-first editor.
- **Why no attribution:** the frozen v0.1.0 format has no device identity;
  attribution is a client-side side map or nothing, and can be added later
  without touching the format.

### T21 — one session, one hard cap: 150k tokens
- **Date:** 2026-08-07
- **Status:** `proposed` — ordered by the user as a hard rule for every session in this project.
- **Decision:** no session in this repo may cross 150k tokens of cumulative context/effort. A session that sees the budget approaching stops, records state (`SESSION.md`, `SESSION.json`, `tasks/session.log`, `tasks/state.json`), and hands off — it does not push to completion. This is the same discipline as the task budget (CLAUDE.md §6, GEMINI.md §1): a session that overreaches burns the user's usage; stopping early and splitting is always cheaper than finishing one oversized session. The rule applies to every agent (A–Z) and every tool (Gemini, Codex, Opencode, Claude) that works this tree.

### T22 — svelte/vue entries emit: one deterministic single-file component per node path
- **Date:** 2026-08-07
- **Status:** `proposed` — implemented and verified; promotion to `agreed` is the user's act.
- **Decision:** the `svelte` and `vue` registry entries are implemented emitters (product-horizon "Svelte/Vue importers behind the registered entry points"). `emitSvelteFiles`/`emitVueFiles` (ts/adapters/{svelte,vue}/emit.ts) emit one deterministic single-file component (`.svelte`/`.vue`) per node path from the folded state, children imported relative to the emitting file, geometry as inline px style strings — the state's `x/y/w/h` (or `left/top/width/height`) fields map to `left/top/width/height` CSS. The import side is the parallel dialect reader (ts/adapters/markup/read.ts): svelte spells `{#...}` blocks/`on:` directives/single braces, vue spells `v-`/`:`/`@` directives/double braces/a transparent `<template>`; refusals are named by construct (`element:`, `component:`, `directive:`, `expression`, `block`, `text`, `style.`, `attr.`). The round trip is honest and proven (ts/test-svelte-vue.ts, 7 tests + verify.sh leg): a brownfield fixture imports with zero refusals, folds grammar-valid, emits deterministically; a representable leaf's emitted markup re-imports through the registry importer to the same document events; an emitted tree names its component references instead of dropping them. The implemented-emitter pin grew to react/flutter/svelte/vue (ts/test-registry.ts).
- **Why single-file per node:** the contract is per-path determinism "as react and flutter"; one component per node path with relative imports is the svelte/vue idiom and keeps each emitted file independently re-importable.
- **Why the leaf-only round trip:** an emitted tree references its children as components (`<Node0 />`), which the dialect reader refuses by name — so the full-tree re-import is impossible by construction, and the gate says so instead of papering over it.

### T23 — a replay refusal is named and the face survives it
- **Date:** 2026-08-07
- **Status:** `proposed` — implemented and browser-verified; promotion to `agreed` is the user's act.
- **Decision:** a document whose log the grammar refuses boots with the valid prefix committed and the refusal named on every page toolbar (`replay refused <rule>: <path>`); it never throws, and the log is byte-neutral. `rebuildDag` (ts/persist.ts) returns the refusal instead of letting `HistoryEngine::commit` throw; the shell renders it and keeps the face alive. Found by a live Launch walk: the face's own Play transport and playhead-drag journaled `expr/clock {value}` without the `kind: 3` the grammar requires (`validate_clock` → `missing_kind`), so the first committed clock op refused, the events stayed in the log, and every later boot died with an uncaught `RefusalError` — a corrupt-but-persisted document the face itself wrote. The writer half: the transport's clock writes now carry `kind: 3` whenever the node lacks it (`clockFields`, shell.ts), so a tick on a clock-less document creates a valid clock. Proven red-first (ts/test-persist.ts: a kind-less clock log boots with a named refusal, valid prefix in the DAG, log byte-neutral), then in the served browser: the corrupt doc boots alive with `replay refused missing_kind: expr/clock`; a fresh doc journals `{"kind":3,"value":…}` on the first tick, commits valid, and reloads clean.
- **Why named refusal over repair:** the log is the authority (T12); silently healing a refused log is hidden mutation. The name, the valid prefix, and the untouched log are the honest contract — the user decides what to do with a refused document.
- **Why kind in the writer:** the grammar already demanded it (v0.9.0 clock law); the transports simply never wrote it. Golem templates did. One missing field was the whole defect chain.

### T24 — closed set, amended: auxiliary surfaces pick their stack by contract
- **Date:** 2026-08-07
- **Status:** `proposed` — the user's order of intent (session 2026-08-07); promotion to `agreed` is the user's act.
- **Decision:** T1's closed set is amended, not loosened. The document core — grammar, algebra, fold, event log, server edge — stays TypeScript (strict) + Rust, and nothing else. The surfaces *around* the product (game clients, Unreal-side rendering pipelines, commerce backends, marketing sites, studio tooling) are free to use any stack, but only across a named contract: they may read emitted artifacts and speak the documented sync protocol; they never define the document. A surface that must add a node type, a rule, or a refusal reason to the core has lost the boundary and is rejected until the core says it can.
- **Why by contract:** every added language is still a second definition of the document and a second place for it to drift (T1's why holds unchanged). The amendment buys the studio width without letting auxiliary work rename the moat — one model, gate discipline, offline log. This is the reconciliation of "the document stays one" with "the studio builds wide": wide happens outside the boundary, cheap and fast; the boundary itself stays narrow and gated.
- **Why not a looser set:** the ambition (24/7 design studio, commerce with Unreal-class rendering, mobile games) is exactly the pressure that drifts cores — each surface asks for "one small change in the document." The contract form names the refusal point in advance so those asks are answered with the boundary, not with a schema edit.

### T25 — Effect.ts as the installed effect system, TS surface only
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** the inspiration list (Haxe, Nim, OCaml, Scala, ScyllaDB/SQLite, Elixir, Gleam) is vocabulary, not new compilers. Where those languages encode: ML-grade exhaustiveness (OCaml/Haxe — already the refusal culture of the grammar), explicit errors with no hidden state (Gleam — already Constructive Modeling), effect systems and structured concurrency (Scala/ZIO, Elixir/OTP) — the installed TS-native form is Effect.ts, and it is a candidate only for the TypeScript surface layer (transports, shell, adapters, session orchestration), never the Rust core. Adoption is gated: a proposed seam must show the pure function it replaces, a red-first test, and a `pnpm check`-clean diff; Effect is not added speculatively. Fault tolerance is still bought with the append-only log and pure replay (T1's note unchanged) — Effect does not become a second supervisor.
- **Why the surface and not the core:** the Rust core's whole value is one deterministic implementation; an effect system inside it would add a second execution model where the log already answers failure. The TS layer is where concurrency, retries, and cancellation actually live, and where Effect's compile-checked plumbing pays.
- **Why gated:** the repo's runtime dependency posture is near-zero on purpose (package.json ships only Tauri plugins). Every Effect module added is borrowed discipline; it must earn its place per seam, not arrive as a framework blanket.

### T26 — the factory's database seam: PocketBase; the document never touches it
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** three stores, one choice. (1) The document's memory stays the append-only log — Rust on disk (Tauri fs) and IndexedDB (Dexie.js) in browser; the relay store stays the Rust ledger (T20). (2) The factory's business database — accounts, project metadata, the corpus of accepted/refused proposals, eval records, agent sessions, tier/billing — is **PocketBase** (single binary: SQLite + auth + realtime + files, self-hosted), an auxiliary surface under T24. Not Python (second runtime, no gain), not a hosted multi-tenant DB (pulls hosting and config into the launch slice). Heavy corpus compute, when needed, lives in Rust/TS workers; the store stays SQLite. (3) Vercel hosts the publish lane and the day-pass demo face — the front door, never the foundation.
- **Why PocketBase:** the "medium butcher shop" test — one binary replaces framework + DB + auth + storage; schema is files; realtime is free; self-hosted keeps the factory offline-friendly and the data in the owner's hands. Fast because it is boring.
- **Why the separation is the law, not an opinion:** the document is the product; a business database that ever becomes canonical for the document is a second definition of it. The seam is named so the boundary holds when the factory grows.

### T27 — the self-healing law: the log never heals itself; everything else does by replay, proposal, or platform
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** fault tolerance is bought with the append-only log and pure replay (T1 note), extended into five healing layers. L0: the log never heals itself — no hidden mutation (T12), the refusal name is the diagnosis. L1: projections (canvas, code view, emitted output, viewports) heal by replay — flush a register and recompute from memory; repair is a recompute and is free. L2: the face survives refusal (T23, built). L3: convergence heals divergence — full-log exchange (T20), LWW, losing writes stay journaled; a stale replica heals by pulling the whole log. L4: agentic repair — the farm proposes repairs as typed events, accepted/refused by the same system; healing is a proposal, never a mutation. L5: platform uptime — Erlang-style supervision applies to the farm's runtime (agent workers, transports), never the document; boring platforms (PocketBase backups, Vercel redeploys, valoricd health checks) carry the rest.
- **Uptime doctrine (SRE translated):** the error budget, not 100% uptime — "100% to the client" means determinism of output, not infinite availability; red gates spend the budget, the ladder earns it back. Monitoring has three outputs: alerts (human acts now, rare), tickets (the farm triages), logging (nobody reads; the product is a log, so this is free). On-call is the farm's; a human is paged only past the budget. Playbooks are the named-refusal list (~3x MTTR improvement, SRE-measured). Postmortems are typed documents with logs, blame-free, action items journaled. MTTR is replay.
- **Why the layers and not a supervisor:** an OTP supervisor restarts a process; it does not restore a document. The document's memory is healed by replay (L1–L3) and by proposal (L4); only the farm's *runtime* gets process supervision (L5). The distinction keeps the document canonical and the healing honest — nothing ever fixes the log except a journaled, refused-or-accepted proposal.

### T28 — repo topology: three independent repos, sync by contract, never submodules
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** `valoric-typescript` is the ship and the only repo the factory works in full-time. `~/Desktop/valoric` (Haxe) remains the kernel authority and demo forest — read-only from the ship by law. `~/Desktop/clojure-valoric` remains the lab — visited only for a named R&D question (Lean verification venue, constraint-solver prototype); proven ideas land in the ship as Rust/TS and nothing flows back. **No git submodules between them, ever** — the three trees share a direction, not truth; submodule mechanics are a merge ritual that creates a second definition (T1's drift machine). Sync is by contract (T24/T25), never by git plumbing. An umbrella repo, if ever wanted, holds three independent dirs with no pointers — optics, not architecture.
- **Resource allocation (user):** time goes to judgment windows (morning/evening), decisions (fuel, patient, pricing), and the face. Not to parallel codebase maintenance.
- **Supermemory:** the product includes the corpus venue — log as memory, document DAG as the network graph, cross-project accepted/refused corpus with just-in-time semantic retrieval (Anthropic context-engineering doctrine applied to the factory). Lives in the factory DB seam (T26), far side of the ladder.

### T29 — MCP-everything doctrine + the gated agent stack (Zod yes, LangGraph at rung 08)
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** every venue ships as an MCP server: `valoric-mcp` (the document: read/propose/refuse/replay events, drive the three verbs — agents touch the log, not a canvas), `corpus-mcp` (supermemory retrieval over accepted/refused history), `factory-mcp` (consultations, Braintrust, capacity), `gates-mcp` (status, evals, public ledger). Any agent (Claude, Codex, Cursor, Windsurf) plugs in over one standard protocol; the deep tool — the log — is the surface none of them can expose.
- **Zod: adopted now** at every TS boundary (MCP tool schemas, import payloads, eval outputs) — the constructive-modeling parse boundary in library form; strict-TS native, closed-set clean.
- **LangChain/LangGraph: rung-gated, not adopted now.** The document log is the graph (built); XState is the process (mandated). LangGraph-js enters only if rung 08's red test (agent builds an app from a prompt) proves the raw log+FSM+Effect-seam discipline insufficient for multi-agent orchestration — then under T25's gate: replaces a pure function, red-first, pnpm check-clean. Nothing from "and all of that" enters before a rung needs it.
- **Provenance: native, not installed** — the append-only log already is the provenance; every proposal carries its history; the corpus remembers; gates print what they proved.
- **Why MCP and not a custom protocol:** agents already speak MCP; a custom API would be a second protocol and a second definition of the same surface. Speak the standard, expose the document.

### T30 — the projection doctrine: the document is data; every format is a projection
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** the document is one kind of thing — typed, replayable, deterministic data — and every external format is a projection across a named contract, never the storage. Refusals, so they are not re-argued: **MDX as storage** (embedded JSX is code the log cannot see — T7's refusal in a trench coat; MDX is at most an emit target and an import patient whose unmappable JSX is refused by name); **YAML in the log or wire** (config format, not data format; would break RFC 8785 byte-determinism; allowed only where a boring tool demands it — CI, Vercel); **gRPC/proto** (a second schema language describing the same events is a second definition of the document — T1; the wire stays NDJSON over HTTP, T20); **Pydantic** (Python twin of the Zod boundary, second runtime for a validator the set already has, T29); **LangChain/LangGraph before rung 08** (T29 gate stands). The obligation rides on any future text-in-IR decision: old bytes must fold to the same state (T10/T12).
- **Why:** "the document is data; formats are projections" is the same law as T24 applied to file formats instead of stacks — every format is a surface, and a surface that becomes canonical is a second definition of the document.

### T31 — the swarm protocol: 12 lanes, one tree, a 150k hard cap by construction
- **Date:** 2026-08-07
- **Status:** `proposed` — recommendation; promotion to `agreed` is the user's act.
- **Decision:** the factory may run 12 parallel agent lanes on one tree, under `tasks/swarm/` (MANIFEST.md = the board, PROTOCOL.md = the law, BOOTSTRAP.md = the launch phrase, gen.mjs regenerates dossiers/budgets from the manifest, check-swarm.mjs is the mechanical gate wired into `verify.sh`). Each lane owns named paths (single writer per file; `pnpm factory close` is the one sanctioned shared writer); dependencies are acyclic; every open or parked openspec change has a custodian; a lane that must touch an unowned file files an ownership note in its checkpoint and stops. The **150,000-token session cap is a hard limit enforced by construction**: bounded reads (dossier + budget + own change docs + owned paths only), one slice per session (one unchecked task, red-first, ≤100 LOC), stop-and-checkpoint always, the budget ledger records every session and `check-swarm.mjs` asserts `cap: 150000` on all 12 budgets. A killed session resumes its open slice, never starts a new one. Commits follow T45 (a closed, gate-green slice is committed by the lane; in-flight churn never is); decision promotions and face verdicts remain the user's acts (law §7, §9).
- **Why 12 and not "as many as wanted":** twelve lanes cover specification, core,
  relay, TypeScript, applications, desktop, shell, tests, cumulative gates, records,
  dispatch, and scholarship without turning every roadmap item into a permanent
  process. More lanes increase collision and coordination cost before product value is
  proven.
- **Why the cap by construction and not by meter:** no agent can count its own tokens truthfully; a session shaped to fit inside the cap does not need to. The ledger makes the shape auditable, and the gate makes the ledger honest.

### T32 — production is the first domain wedge, not the document boundary
- **Date:** 2026-08-07
- **Status:** `proposed` — the founder's domain advantage; promotion to `agreed` is the user's act.
- **Decision:** The first customer-shaped venue is film, television, and performance production, with production-management tools as the first practical wedge. Valoric remains a universal typed document underneath: production vocabulary is a venue schema and workflow surface, never a second document core.
- **Why:** a solo founder cannot win a feature-count race against a larger design-tool team. The defensible advantage is lived fluency in filmmaking arts and the people around production management: call sheets, schedules, departments, assets, approvals, continuity, takes, rehearsals, and handoffs can become native product concepts instead of generic cards and prompts. This lets the studio build tools that feel correct to practitioners while the event log, typed refusals, replay, and agent loop compound underneath.
- **Scope law:** build the first real patient from a production workflow; do not build a generic project-management clone. A production surface may propose new domain concepts only through a named contract and a rung gate. If it needs a new core rule, it stops at the boundary until the document model accepts it.
- **NOT PROVEN:** that production teams will adopt a Valoric-built tool, which workflow has the highest pull, and whether the first patient is scheduling, continuity, asset tracking, or another production-management seam.

### T33 — the production pipeline is a living document, not a chain of handoffs
- **Date:** 2026-08-07
- **Status:** `proposed` — the founder's product principle; promotion to `agreed` is the user's act.
- **Decision:** Valoric is a superset of handoff. A production pipeline is one connectable document whose stages, intermediaries, artifacts, decisions, and tools remain linked. A person may leave at any intermediary, inspect or edit the current state, branch a new tool or workflow, and rejoin the pipeline without flattening the history into an exported file.
- **Why:** ordinary handoff transfers an artifact and drops the reasoning, dependencies, partial work, and future editability around it. A typed event log can preserve those relationships while projecting each stage into the most useful surface: brief, schedule, call sheet, rehearsal board, take record, edit decision, delivery package, or a purpose-built helper app. The software keeps building because each accepted step adds a reusable, replayable capability to the document and the corpus.
- **Scope law:** connectability means typed edges and named contracts, not an uncontrolled integration marketplace. A stage that cannot be represented, replayed, or refused by name is a boundary to investigate, not a hidden sync.
- **NOT PROVEN:** the first end-to-end pipeline, the right intermediary contracts, and whether production teams prefer joining an existing flow or creating a helper at a stage boundary.

### T34 — Valoric is the modern Quantel: one media manufacturing document
- **Date:** 2026-08-07
- **Status:** `proposed` — the founder's product ambition; promotion to `agreed` is the user's act.
- **Decision:** Valoric's long-term production venue is an integrated media-manufacturing system: ingest, asset management, editorial, edit, graphics, audio, review, newsroom and production coordination, playout, archive, rights, quality control, and delivery are connected projections of one typed document. The system is not a collection of apps joined by export and handoff.
- **Why:** Quantel's important idea was the integrated media workflow, not any one editing surface. The modern version adds local-first provenance, agents, typed contracts, replayable history, live intermediaries, and software that can be created at any stage of the pipeline. The event log is the connective tissue; each tool is a projection with a named seam.
- **Scope law:** “all tools” is the destination architecture, not a launch checklist. Build one complete production round trip first, then add adjacent surfaces only when a real workflow needs them. No fake breadth, silent sync, or second source of truth.
- **NOT PROVEN:** the first media patient, the media storage and codec boundaries, real-time performance requirements, rights model, and the minimum surface set that proves the modern Quantel claim.

### T35 — generation sessions are the first media-factory round trip
- **Date:** 2026-08-07
- **Status:** `proposed` — the founder's clarified launch shape; promotion to `agreed` is the user's act.
- **Decision:** The first complete production round trip is `chat brief -> typed generation -> live document view -> inspect/edit -> review -> publish -> reopen`. Generated projects and apps are the first patient. Individual agent sessions are bounded proposals against a named document head, never alternate document stores.
- **Why:** This gives the factory a repeatable unit of progress. Each session can be run independently, judged in the GUI, accepted or refused by the type system, and reused as the source for the next session. The corpus compounds through accepted work, refusals, provenance, remixes, and review outcomes rather than through one unbounded generation call.
- **Scope law:** Model quality, including DeepSeek V4 Flash or any successor, is not a correctness claim. The core still proves validation, zero-byte refusal, append-only history, deterministic publish, and replay. No new language runtime or second schema is introduced for session work.
- **NOT PROVEN:** which model performs best, how much critical design/development data is required, the first real media patient after generated projects and apps, and the production surfaces needed beyond this loop. See `DOCS/MEDIA-FACTORY.md` and `openspec/changes/media-factory/`.

### T36 — production applications are projections of the universal builder
- **Date:** 2026-08-07
- **Status:** `proposed` — the founder's strategic extension; promotion to `agreed` is the user's act.
- **Decision:** Valoric should build and operate Notion-, Airtable-, newsroom-, asset-, review-, scheduling-, and coordination-class production applications from the same typed document substrate. The Xcode-like environment is the product: structure, resources, views, behavior, live preview, tests, review, and delivery meet without export handoffs.
- **Why:** The surface can compound capability instead of accumulating disconnected apps. A tool created for one stage becomes a reusable projection for another, and an agent can create a helper at any named boundary while the core preserves provenance and replay.
- **Scope law:** “Swallow everyone” is a strategic direction, not a feature-count claim. Each application family must earn support through a complete edit -> run -> review -> publish -> reopen round trip and a named typed contract. No incumbent is replaced by rhetoric, and no second document model is introduced to fake breadth.
- **NOT PROVEN:** which application family follows generated projects and apps, the minimum resource/query model for Airtable-class systems, the collaboration and permissions model, and whether one universal surface can meet specialist production expectations. See `DOCS/MEDIA-FACTORY.md`.

### T37 — model-contract is the sole executable product truth; SPEC-CONTRACT.md governs every future change
- **Date:** 2026-08-07
- **Status:** `proposed` — the operating-model correction; promotion to `agreed` is the user's act.
- **Decision:** For model-assisted building, `openspec/changes/model-contract/` is the only executable product specification — the provider seam, the typed proposal packet, staged work orders, human approval, byte-neutral refusals, bounded repair, corpus evidence, and economics gates. `openspec/SPEC-CONTRACT.md` is the authoring contract for every future change: proposal with the strongest objection and NOT PROVEN claims, `specs/<capability>/spec.md` with ADDED Requirements and one Scenario per requirement, and `tasks.md` with one headless `Verify:` command per task. A conflict between a vision or roadmap document and these two files is a stop condition: record it, resolve it in the change, then build.
- **Why:** the factory proved it can generate machinery faster than it can prove a person finishes useful work with it. Freezing one executable truth ends the ambiguity over what model-assisted building must be, and the spec contract keeps every future change implementable, headless-gated, and reviewable without chat context.
- **Gate:** `node tasks/check-spec-contract.mjs model-contract` PASS; the spec-contract leg in `verify.sh` requires model-contract and prints every other open change's contract status honestly (PASS, user-review sitting, or migration backlog).
- **NOT PROVEN:** live-model quality, artifact quality, retention, willingness to pay, gross margin, and the migration of pre-contract changes to the authoring contract.

### T38 — phased commits: a closed phase is committed when it closes, so every agent starts clean
- **Date:** 2026-08-08
- **Status:** `agreed` — user-promoted in session.
- **Decision:** Under `DOCS/GIT-PROTOCOL.md`, a phase (a lane's closed slice of an OpenSpec change) is committed by the agent when its named gates exit 0 on a settled tree — one phase, one conventional commit. The next agent starts a phase on a clean tree. In-flight lane churn is never committed; the agent yields instead. Committing remains the user's act everywhere the protocol does not delegate it.
- **Why:** agents spent the Aug 2–8 arc working on top of a 90-file uncommitted delta, colliding on paths with no checkpoint boundary between them. A phase commit is the boundary between agents — it makes the next session start from the previous session's proven state, and it makes `main` gate-green by construction instead of by hope.
- **Supersedes:** CLAUDE.md §7's blanket "Claude never commits" for the gated case, by the user's explicit request. The default (never commit) still holds outside the protocol — superseded by T45 for finished work.
- **Gate:** the baseline split of the Aug 2–8 delta into the §6 phase commits; each future phase commit is verified the same way.
- **NOT PROVEN:** that phase commits alone end lane collisions (worktree use for multi-agent phases is the complement), and the remote flow (push/PR/release stays the user's act).

### T39 — text-in-document: path-carried content, i64 core format preserved
- **Date:** 2026-08-08
- **Status:** `agreed` — user-promoted in session for the generative pipeline.
- **Decision:** Text is document data. The format stays i64-only (FORMAT.md:59) to preserve the freeze. Text is a path-carried content node: `content:<node-path>/<escaped-text>`, where the text is percent-encoded. The core log stores it as standard integer fields. Emitters decode and render the text. The core grammar enforces a strict 256-character cap and refuses unescaped text before any append.
- **Why:** The generative features and templates (landing pages, etc.) require text. The current IR refuses text, meaning generation stops at dashboards. Path-carried text adds content without changing the v0.1.0 log format or breaking the freeze.
- **Refused:** String fields in the log, text side-tables, unescaped text in paths, rich text.

### T40 — proposed: the edit wave — every edit is a writer on the same log
- **Date:** 2026-08-08
- **Status:** `proposed` (openspec/changes/edit/proposal.md; promotion is the user's act).
- **Decision:** The workspace's read-only regions become writers. Each edit capability (direct drag, inspector field, layer row, graph wire, timeline keyframe, scrubber, undo command) is a lane that journals through the same append → coalesce → commit path a gesture uses — never a second edit model (`edit_not_document_event`), never an edit without undo (each lane's op is one gesture), never a browser-only law (every capability is provable headless). Inspector leaf fields are typed by the field's declared kind; structured rows are a later change. Layers reorder is one remove + add pair, no new op kind (the text precedent, T39). Keyframes carry their own explicit time field; the injected clock `t` is never read by the fold (T5). The ≤100ms budget is measured headless first (the hot-reload falsifier's numbers stand in); the browser half is the user's verdict.
- **Why:** The shell proves it can render the document; without the edit wave it cannot change it, and the falsifiable claim of CLAUDE.md §1 (an edit in any verb is the same event on the same document) has only one writer wired in — the canvas gesture.
- **Refused:** A second edit model, an edit that bypasses the grammar gate, an edit without undo, a browser-only gate, timeline/graph feature creep beyond the wave-4 shape.
- **NOT PROVEN:** the real-browser feel of each edit, the pixel-level canvas affordances, user verdicts on the wave-4 editors.

### T41 — proposed: the time read — history is a pure query beside the fold
- **Date:** 2026-08-08
- **Status:** `proposed` (openspec/changes/read/proposal.md; promotion is the user's act).
- **Decision:** The log answers, as a pure query, how long a gesture took, how many events became one op, where the session stalled, and what the model proposed and got rejected. The timing read derives per-op event counts and durations through the core analysis seam (`analyze_events` — the one analyzer) and defines a stall as an inter-event `t` gap above a stated multiple of the median gap, printed with the actual numbers. The golem read derives accepted/refused/pending outcomes from the journaled ops and the proposal record (refusals are byte-neutral, CLAUDE.md §11), printing the rejection rate with its raw counts. Both reads are deterministic pure derivations — no wall-clock at query time, no second history stored in the shell (`read_second_history`), no invented metric (`read_invented_metric`), and a log the analysis seam refuses refuses by name (`read_timing_unanalyzable` / `read_golem_unanalyzable`).
- **Why:** VISION §5's payoff — "people will change how they work if you show them their own history honestly" — is an unused read today: the log records every `t`, every op, every accept and refusal, and nothing reads it back.
- **Refused:** A second history, a browser-only gate, an estimated or placeholder figure.
- **NOT PROVEN:** the live-browser feel of the panels, the user's verdict on what the read shows.

### T42 — proposed: any codebase is a projection into the document
- **Date:** 2026-08-08
- **Status:** `proposed` (openspec/changes/projections/proposal.md; promotion is the user's act).
- **Decision:** The import side of the projection law (VISION §4) grows to the targets the roadmap already emits: svelte, vue, and design-token files. Each import lane parses its target to `w: "import"` events through the exact path a human's drag takes — never a parallel AST (`projection_second_model`) — and refuses by name what it cannot represent, zero bytes (`import_unmappable`, `import_token_unpackable`, `import_token_non_integer`, `projection_silent_drop`, `projection_too_large`). Every lane's gate is the round trip: import → fold → emit → re-import yields the same document events, and the cap (50k LOC / token-count) refuses before any import begins.
- **Why:** Two import lanes exist (react, markup) and three emit lanes exist (react, svelte, vue) — a svelte or vue file has an emitter but no importer, so it can only be displayed, never edited as a document. The dental procedure (PRODUCT-FULL §8) names the patients; these lanes are the first new ones.
- **Refused:** A second document model, silent drops, a new toolchain, shared-file collisions, a patient beyond the cap.
- **NOT PROVEN:** import fidelity on real-world files beyond the fixtures, user verdicts on imported surfaces.

### T43 — proposed: rules are expr trees — layout and motion as document data
- **Date:** 2026-08-08
- **Status:** `proposed` (openspec/changes/rules/proposal.md; promotion is the user's act).
- **Decision:** Layout rules and motion curves are additive expression trees in the core (`core/src/expr.rs`): kinds Lit/Ref/Call/Clock, the closed op set, no format break (existing logs fold identically — a no-format-break gate), and determinism across native and wasm32. Rules live under `expr:` paths like any other node, so a layout rule or a motion curve is undoable, replayable, and mergeable by construction, and the solver/evaluator read the trees through the document seam. Refusals are `rules_*` by name; an expression the document cannot hold refuses zero bytes.
- **Why:** VISION §3 — rules and curves are the document's behavior; a rule a person cannot read and undo as document data is a rule the product cannot be held accountable for.
- **Refused:** A second rule model outside the log, format changes that break replay, a non-deterministic evaluator, silent rule drops.
- **NOT PROVEN:** solver behavior on hostile trees, the visual feel of rules-driven layout — the user's verdict.

### T44 — proposed: text conflict resolution is the fold's own order, per content anchor

- **Date:** 2026-08-08
- **Status:** `proposed` (the text change's open DECIDE item, FINDING 5 of the
  sweep-13c audit; promotion is the user's act).
- **Decision:** Two devices editing the same text converge by the fold's own
  replay order, per content anchor: the merged log is sorted by
  `(t, w, kind, payload)`, so a `content:` set with a later `t` replaces the
  anchor's prior content node **at fold** — one survivor per anchor, the LWW
  winner, with the losing write staying in the log and history, never
  silently dropped. The landed spec sentence "no special text merge" is
  amended to mean "no second merge machinery": the resolution is the
  existing fold order made explicit for the T39 content path family, not a
  side-table and not a second merge pass. The fold change is additive —
  no pre-existing log carries `content:` paths, so no existing bytes change
  (the no-format-break law holds by construction).
- **Why:** the fold is t-blind by design (the freeze), so the folded state
  of a conflicted headline holds both texts and the emitters render the
  lexicographic winner, not the LWW winner — the landed spec's own scenario
  ("the surviving text is the LWW winner") fails on the tree
  (`scratch/probe-text-lww.mjs` proves the defect). A fold-time per-anchor
  resolution replays the t-sorted merged log and yields exactly one
  survivor — the later writer (`scratch/probe-text-lww-resolution.mjs`,
  a working decision prototype on the repo's own merge + fold + emit).
  The document then shows what the log decided, and the log keeps every
  write.
- **Refused:** a side-table of texts, a second merge pass beside the fold,
  a fold that drops the losing write, rendering the lexicographic winner
  over the t-winner.
- **Gate:** the text merge battery (text_merge) gains the two-device
  conflict fixture: a merged conflict log folds to the LWW winner by name,
  the loser's event survives in the log, and reload replays byte-
  identically (T23). The amendment to the spec's "no special text merge"
  sentence lands with the fold change.
- **NOT PROVEN:** the fold change until the text lane lands it; the user's
  promotion of this decision; visual text rendering (Face Law).

### T45 — agreed: every finished phase is committed by the agent, automatically
- **Date:** 2026-08-08
- **Status:** `agreed` — user-promoted in session ("each time an agent works
  on something and is done, it must also use git automatically").
- **Decision:** Committing is the agent's act, not the user's. An agent that
  finishes its work commits it automatically, without asking and without
  leaving the tree dirty. The protocol is unchanged in shape (`DOCS/
  GIT-PROTOCOL.md`): the phase's named gates exit 0 on a settled tree, one
  phase, one conventional commit, committed at close; a red gate is fixed
  red-first in its own slice; in-flight lane churn is never committed (yield
  instead). Commits stay local and frequent; the remote still receives work
  only on user review or the night loop's gate-green rail. A commit that
  later goes red is repaired by a `fix(scope):` follow-up, never history
  rewrite.
- **Why:** T38 delegated the commit per phase, but the default outside the
  gated case stayed "leave the tree dirty, committing is the user's act."
  Finished work was left uncommitted, the next agent (or the night loop) had
  to re-derive what was done, and uncommitted work blocked clean starts. The
  tree is the transcript (`CLAUDE.md` §11): every finished slice is
  checkpointed at its close, so the next agent starts from the previous
  agent's proven state.
- **Supersedes:** T38's remaining default ("committing stays the user's act
  outside the protocol") and the "leave the tree dirty" moves in
  `CLAUDE.md` §11/§7 and `DOCS/EXECUTION-STYLE.md` move 6 — for finished
  work. Unfinished/refused work still never commits.
- **Refused:** committing in-flight churn, committing red gates, rewriting
  history, pushing without user review.
- **NOT PROVEN:** whether automatic commits alone end lane collisions
  (worktree use is the complement); the remote flow stays the user's act.

### T46 — agreed: the agentic loop — learning is a diff, never prose
- **Date:** 2026-08-08
- **Status:** `agreed` — user-promoted 2026-08-09 (session: "Let's build
  this", walking the harness-spot promotion fork; the lessons delta is
  now a mandatory gate, and the harness product consumes the corpus
  reward).
- **Decision:** The corpus is the replay buffer: every generation and every
  conversation reveal is journaled in `tasks/corpus/` with its reward (gate
  result, named refusals, user verdict) and the mechanism it changes
  (`prompt | gate | spec-requirement | refusal-rule | brief`). A lesson lands
  as a red-first diff to the named mechanism through the openspec machinery;
  prose-only learning is a defect. Sessions read the corpus and the lessons
  delta before acting; `next[]` is proposed from the delta, not from taste.
  The factory builds its own surfaces through the pipeline it governs.
- **Specified in:** `openspec/changes/agentic-loop/proposal.md`; embedded in
  `CLAUDE.md` §15, `CODEX.md`, `GEMINI.md`, and the harness docs.
- **Why:** an open loop whose learning is narrative starts every session as
  smart as the last one. Sutton, The Bitter Lesson: methods that learn from
  outcomes scale with computation. Fei-Fei Li: intelligence is learned by
  acting in an environment and observing the consequence — the environment
  here is the document + gates, queryable at ~1ms, so rollouts are nearly
  free.
- **Falsifier:** ten corpus records across two sessions with a flat refusal
  rate and zero landed lessons means the loop is decoration; that finding
  ships as a decision, not a retune.
- **NOT PROVEN:** that the loop improves per-session throughput (measured
  only after N cycles); that `userVerdict` will be filled (the user's act);
  that evidence-driven planning beats writer-taste ordering; the whole
  flywheel — corpus, delta, rollout, planning policy are all new.

### T47 — agreed: the tree is settled before a job starts and before it finishes

- **Date:** 2026-08-08
- **Status:** `agreed` — user-promoted in session ("make sure to always
  settle the tree before starting a job or finishing it... make sure
  there's a clear rule").
- **Decision:** Every job — a session, a lane slice, a night phase, a
  sweep — starts on a probed tree and finishes on a probed tree. Settled
  is a probe result, never a feeling: `tasks/night/settle-probe.sh`
  (snapshot porcelain + mtimes, wait the window, re-snapshot) exits
  `0 SETTLED` (dirty set stable over the window), `2 LIVE_WRITER`
  (moved), or `3 CLEAN`. **Start gate:** no job writes on an unprobed
  tree and none starts under `LIVE_WRITER` — yield instead; on `SETTLED`
  a job owns only its declared paths, the stable dirt being another
  lane's in-flight work. The sweep/settle job itself is the named
  exception. **Finish gate:** gates green or honest `NOT PROVEN` →
  commit the finished work (T45) → re-probe; the report closes with the
  probe line; on `LIVE_WRITER` the job claims no settled-tree gate,
  reports the collision, and yields with a handoff. Cumulative gates
  (`./verify.sh`, cumulative checks, the night push rail) run only on a
  gate-settled tree — probed-settled *and* no tracked mtime newer than
  the job's start (the night-loop YIELD lesson universalized).
- **Why:** "on a settled tree" was law (T38, T45) but undefined — the
  only probe lived in the night rig, so regular sessions started and
  closed on unmeasured trees, and green lines raced live writers (the
  03:30 close, the 15:0x army FINDINGs). The probe exists; the law
  didn't call it.
- **Specified in:** `CLAUDE.md` §16; mirrored in `DOCS/EXECUTION-STYLE.md`
  (moves 2 and 6 + falsifiers), `DOCS/AGENT-REASONING.md` (git discipline),
  `tasks/swarm/PROTOCOL.md` (session open/close), `DOCS/GIT-PROTOCOL.md`
  (T45's settled tree is the probe), `DOCS/NIGHT.md` (already the night
  pre-flight; now law §16).
- **Refused:** starting under a live writer, claiming a settled-tree gate
  without the probe line, committing another lane's in-flight churn
  (T45), a "settled" verdict from prose instead of the script.
- **NOT PROVEN:** that the probe alone ends collisions (worktree use
  remains the complement, per T38/T45); the remote flow stays the
  user's act.

### T49 — proposed: the thinking stack — technical decisions cite a framework

- **Date:** 2026-08-08
- **Status:** `proposed`
- **Decision:** Every technical decision in this tree is a thesis with a
  confidence, not a verdict. The Farnam Street canon — inversion,
  second-order thinking, premortem, expected value, regret minimization,
  opportunity cost, calibrated confidence, first principles — plus the
  recency read (rules never decay; information has a half-life; stale
  information is not evidence) is the decision procedure. Landed as:
  `.agents/skills/thinking-frameworks/SKILL.md` (the procedure),
  `ts/thinking/decide.ts` + `ts/thinking/test-decide.ts` (the mechanics,
  13/13 green, deterministic, no wall-clock), and the
  `thinking-decision` MCP server (`mcp/thinking-decision/server.ts`,
  9 tools, registered in `.opencode/opencode.json` — requires an opencode
  restart to load). A DECISIONS entry that cannot name its falsifier or
  its framework stays `proposed` (§17).
- **Why:** the user's session directive — "always thesis, and confidence
  building", "distinguish between the rules, the information, and the
  recency of information", "question the status quo" — had no mechanical
  half: decisions were grilling prose with no gated procedure. The
  recency read is the epistemics of the corpus: journaled facts decay,
  laws do not, and the session that cites a stale fact as evidence is
  guessing.
- **Specified in:** `CLAUDE.md` §17; the skill; the gate
  (`ts/thinking/test-decide.ts`); the MCP registration.
- **Falsifier:** if the next five DECISIONS entries cite no framework and
  no falsifier, the stack is decoration and ships as a decision, not a
  retune.
- **Refused:** wall-clock dependence in the gate (tests pass `today`
  explicitly), throwing from the frameworks (total functions, named
  refusals), a framework adopted without its gate.
- **NOT PROVEN:** that framed decisions beat unframed ones (measured
  only after N entries); MCP tool adoption by the agents (requires the
  opencode restart; the library gate is green today); the skill is
  invoked by role, not by mood.

### T48 — proposed: the speed doctrine — development is an optimization over the intention

- **Date:** 2026-08-08
- **Status:** `proposed`
- **Decision:** The fastest development is the product. Landed as
  `CLAUDE.md` §17: every job opens with a thesis and the falsifier that
  would disprove it; the status quo is a re-testable hypothesis (a
  settled decision reopens by named falsifier, never by taste); terms
  derive from root intent (ubiquitous language); distribution is
  web-first and standards-first so nothing buildable is blockable — the
  IR stays target-agnostic, and a new artifact class (page, tool, game,
  app) is a projection lane, never a new document model; the toolchain
  is fixed (oxc lint, strict tsc, effect-ts as the default typed-error
  toolkit of the app-shell and factory orchestration — never the
  document core); skills are the procedures and gates are the
  accountability, with a closed house set (grill-with-docs,
  critical-reasoning, spec-driven-development, tdd,
  code-review-and-quality, testing-harness, performance-optimization,
  ci-cd-and-automation, shipping-and-launch, diagnose,
  improve-codebase-architecture, domain-modeling, ubiquitous-language).
- **Why:** the moat is velocity (§10); the skill contracts existed as
  prose in TEAM.md but nothing in the law told a session to open with a
  falsifiable thesis, to re-test settled decisions by mechanism, or that
  a platform's rules never shape the core. The user's session directive:
  "always thesis, and confidence building"; "question the status quo";
  "standards things that they cannot ban"; "eventually eat mobile games
  and everything" — encoded as the projection-lane clause, not a new
  language or a game-specific core.
- **Reopens nothing:** D1 (TS + Rust closed set) stays `agreed`. The
  language question is exactly the status-quo class §17 covers: it
  reopens only on a named falsifier (TS/Rust cannot express a
  positive-space obligation the product needs, proven red in a real
  gate) — no such evidence exists, and oxc/Rust's open standards are the
  "cannot ban" half of the doctrine.
- **Falsifier:** if the next three changes land slower than the previous
  three per measured gate-to-gate time, the doctrine is decoration and
  ships as a decision, not a retune.
- **NOT PROVEN:** effect-ts adds velocity (zero consumers today — the
  first consumer installs it red-first, per §17); that a game-shaped
  document folds through the canonical grammar without new refusals (the
  games horizon's own gate, unbuilt); the Aug-31 day pass is unchanged
  by this decision.

### T50 — agreed: harness-spot — the agentic infrastructure as a sellable spot

- **Date:** 2026-08-09
- **Status:** `agreed` — user-promoted in session ("Let's build this",
  walking the promotion fork; proposal b97fa2e, spec contract PASS 4
  requirements / 5 tasks, openspec validate --strict valid).
- **Decision:** The harness sells as a spot. A user on the harness
  reaches a verified stage delivery — stage assets plus a gate report
  that prints what it did not prove — and every utterance maps to a
  named intent or a named refusal. The NLPCLI is a boundary parser
  (CLAUDE.md §4) over the existing verb vocabulary (`verify`, `deliver`,
  `review`, `promote`, `status`, `help`), never a second model; any
  utterance outside the vocabulary refuses by name (`intents_unknown`,
  `intents_ambiguous`, `log_readonly`, `mode_unknown`). Slice 1 is the
  seam, `ts/harness/**` (lane 04): intent parser, append-only process
  log, mode contract, dispatch onto existing verbs — no document
  behavior touched. The state queue does not move: haxe-unification 1.3
  stays next[0], rung-04 first patient stays next[1]. Pricing: the
  NLPCLI is the free funnel; the spot sells per verified stage delivery
  — the invoice prints only where the gate printed.
- **Why:** the machinery exists (factory, modes, verify.sh, the
  four-role loop) but has no front door — a user with their own
  inference has no surface where an utterance becomes a named intent,
  no process log to inspect, no stage delivery to hold. The vision lock
  already names the CLI and the agent as consumers; only the seam is
  missing.
- **Specified in:** `openspec/changes/harness-spot/` — proposal.md,
  design.md, tasks.md (lane 04, five red-first slices).
- **Refused:** freeform behavior (no utterance maps outside the closed
  vocabulary); a delivery without its gate report; rewriting the process
  log (`log_readonly`); an undeclared mode (`mode_unknown`).
- **NOT PROVEN:** per-verified-stage pricing economics (until the rung-04
  first patient repeats the value event, model-contract 7.1); freeform
  natural-language parsing (the NL-boundary delta); design-tree
  completeness (until the recipes registry exists); the visual face (the
  user's act, Face Law §9).

### T51 — agreed: SPEC-STANDARD — the specification precision bar

- **Date:** 2026-08-10
- **Status:** `agreed` — user-promoted in session.
- **Decision:** Adopt a meta-specification (`DOCS/SPEC-STANDARD.md`) that holds
  every spec in this repository to a NIST/ISO/IETF-like precision bar: defined
  ubiquitous terms, RFC 2119 conformance language (MUST/SHOULD/MAY), numbered
  individually-falsifiable requirements with a mandatory `Verify:` line and a
  `NOT PROVEN` clause, a vision→rule→spec traceability block, and a precision
  discipline (numbers over adjectives, named files over abstractions, complete
  enumerations over "etc.").
- **Why:** the user asked to "work on the precision and rules so that it has the
  same standard like the national institute for standards." Without a shared
  bar, every spec re-derives its own format and the generative loop cannot
  compare requirements mechanically. This doc is the standing rule that stops
  that drift.
- **Specified in:** `DOCS/SPEC-STANDARD.md`.
- **Refused:** a requirement without a `Verify:` line; a requirement with a
  vague word ("reasonable", "intuitive") unbound to a named test; renumbering a
  retired requirement instead of marking it `WITHDRAWN`.
- **NOT PROVEN:** that following this standard produces better specifications —
  measured by the generative loop's lesson delta over time.

### T52 — agreed: SYSTEM-RULES — the governing invariants, codified

- **Date:** 2026-08-10
- **Status:** `agreed` — user-promoted in session.
- **Decision:** Codify the load-bearing invariants as numbered rules
  (`DOCS/SYSTEM-RULES.md`, `SR-<n>`) so specs trace to them and gates enforce
  them. Nine rule families: SR-1 one-document-many-projections; SR-2 the
  two-IR contract (canonical `Ir.App` vs running `State`, and the known
  `State→App` gap the `ir-optimization` change closes); SR-3 the
  generation-time vs per-project vs runtime contract; SR-4 projection rules
  (Haxe-first, target-replaceable); SR-5 refusal rules (closed families, every
  refusal a `{rule, path}`); SR-6 language ownership (closed production set);
  SR-7 reward + learning loop; SR-8 constructive data modeling; SR-9 gates
  print what they do not prove.
- **Why:** the user asked to "infer and reason what's still missing from the
  software agentic factory." The research surfaced the two-IR disconnect, the
  orphaned Haxe `Emit` stack, the missing `userVerdict` sensory organ, and the
  absent closed refusal taxonomy. Codifying these as rules makes every future
  spec (ir-optimization, generative-showcase, code-editor, saas-reference) hold
  to one shared, falsifiable contract instead of re-deriving invariants.
- **Specified in:** `DOCS/SYSTEM-RULES.md`.
- **Refused:** any projection becoming a second authority (SR-1.1); a refusal
  without a name and path (SR-5.2); TS as a second workbench (SR-6.1).
- **NOT PROVEN:** completeness — new invariants the lesson delta discovers land
  as red-first diffs. The `State→App` converter (SR-2.3) is NOT BUILT until
  `ir-optimization` lands. Per-application Haxe projection (SR-4.1) is NOT
  BUILT until `ir-optimization` IR-5.

### T53 — proposed: ir-optimization spec — close the two-IR defect

- **Date:** 2026-08-10
- **Status:** `proposed`.
- **Decision:** Write the spec that closes the central structural defect: the
  canonical `Ir.App` (Haxe) and the running flat `State` (TS) never meet, so
  the Haxe `Emit` pipeline is orphaned. The spec (6 requirements, IR-1..IR-6)
  adds a `State→App` converter, routes TS adapter emitters through the canonical
  IR, and produces per-application Haxe projection via the canonical `Emit`
  walk.
- **Specified in:** `openspec/changes/ir-optimization/spec.md`.
- **Depends on:** nothing (it IS the dependency the other three product specs
  consume).
- **NOT PROVEN:** visual parity of routed emitters (user verdict, Face Law);
  converter performance at thousand-node scale.

### T54 — proposed: generative-showcase spec — React-first, Cerebras-tested

- **Date:** 2026-08-10
- **Status:** `proposed`.
- **Decision:** Write the spec that builds a real, non-toy React app *through*
  the pipeline (brief → IR → Haxe projection → React emit), runs it on
  Cerebras (`gpt-oss-120b`), and measures quality with a mechanical reward plus
  a mandatory user-verdict slot. Six requirements (GS-1..GS-6); the lever that
  closes the agentic loop's missing `userVerdict` sensory organ.
- **Specified in:** `openspec/changes/generative-showcase/spec.md`.
- **Depends on:** `ir-optimization` (IR-1 converter + IR-5 Haxe projection).
- **NOT PROVEN:** Cerebras output quality vs other models (two runs is a
  baseline, not a trend); the showcase domain choice (user's, REVIEW).

### T55 — proposed: code-editor spec — textual projection of App

- **Date:** 2026-08-10
- **Status:** `proposed`.
- **Decision:** Write the spec for the acknowledged missing code editor, as a
  textual projection of the canonical `App` — not a second document model. Six
  requirements (CE-1..CE-6): typed text form (parse/print round-trip), shared
  command-seam dispatch (the editor and canvas produce the same events),
  parse-on-change diagnostics, and editor↔canvas live parity.
- **Specified in:** `openspec/changes/code-editor/spec.md`.
- **Depends on:** `ir-optimization` (canonical `App`).
- **NOT PROVEN:** Haxe-vs-TS placement (REVIEW); full LSP/language modes
  (follow-on, not slice 1); the face (Face Law).

### T56 — proposed: saas-reference spec — map large SaaS onto Valoric's seams

- **Date:** 2026-08-10
- **Status:** `proposed`.
- **Decision:** Write the research spec that maps canonical SaaS patterns
  (Linear/Notion/Figma/Vercel/GitHub) onto Valoric's IR — which seams express
  them, which stress them, which are refused to an ephemeral projection.
  Produces the evidence (`tasks/saas-reference/`) that scopes the showcase app,
  names the IR gaps, and ranks them by impact on the VISION-LOCK value event.
  Six requirements (SR-1..SR-6).
- **Specified in:** `openspec/changes/saas-reference/spec.md`.
- **Depends on:** nothing (read-only research); informs the others.
- **NOT PROVEN:** that the recommended showcase scope is best (user's, REVIEW);
  that the ephemeral projection seam is correctly bounded (proved by a
  follow-on, not this research).

### T57 — agreed: car-parts decomposition — the Rosen-ideas architecture

- **Date:** 2026-08-10; **promoted to `agreed`:** 2026-08-11 (grilling).
- **Status:** `agreed`. The monorepo-vs-sibling fork (ARCHITECTURE.md §7) stays a
  USER one-way-door decision — do not pre-decide — but the decomposition itself
  is now law, and its higher-order framing lives in `DOCS/CONSTITUTION.md`.
- **Decision:** Adopt the car-parts decomposition as the structural law: every
  system is an independent part with a typed interface, composed in exactly one
  place, no part owning another's work. Five parts + kernel: **kernel** (Rust
  fold, `core/`), **ir** (Haxe-readable primitive vocabulary), **studio** (Haxe
  visual surface — the product face), **codex** (code-output contract),
  **phases** (methodology), **mcp** (agent interface). The "lots of javascript"
  symptom resolves by right-language-right-layer: TS shrinks to adapters only,
  Haxe owns GUI + IR, Rust owns the kernel.
- **Source:** the Rosen-ideas conversation (`/Users/s3nik/Desktop/notion-haxe`,
  transcript `1814de72-…jsonl`); cross-read against VISION-LOCK, FACTORY, and the
  haxe-unification / workbench-product-slice / representation-workbench
  openspecs.
- **Specified in:** `DOCS/ARCHITECTURE.md` (decomposition, interfaces, mapping,
  build order) and **`DOCS/CONSTITUTION.md`** (the higher-order law: ecosystem
  thesis, language boundaries, Lean4 role, folder barriers, Factorio metaphor —
  sits above this entry).
- **First car-part landed:** `ts/ir/primitives.ts` (the pure vocabulary — single
  source of truth, constructive enumerations, exhaustive gate 8/8); `toApp.ts`
  refactored to import it. Committed `6cfd89b`.
- **Depends on:** the monorepo-vs-sibling decision (ARCHITECTURE.md §7) before
  any Haxe GUI work — `studio/canvas` and the TS→GUI migration are gated on it.
- **Build order:** (1) `ir/primitives` DONE → (2) `lean-spec/` (Lean4 spec +
  extraction) → (3) `studio/canvas` → (4) `codex/emit` → (5) `phases/` + `mcp/`.
  Each step is one car-part, one interface, one gate, one commit.
- **NOT PROVEN:** that Haxe can express the vocabulary with Rust-level type
  safety (testable: write `ir/primitives` in Haxe, gate it); that the
  Haxe→native projection hits the Apple/Swift acceptance bar (testable:
  `haxe-frontend-web-ios` gate); that the Lean4 extraction kernel is small enough
  to audit; that the monorepo migration preserves TS GUI history (testable:
  archive in-place, `git log` still resolves).

### T58 — agreed: the live LLM seam is a Haxe transparent OpenAI proxy

- **Date:** 2026-08-13; **promoted to `agreed`:** 2026-08-13 (decoded from source,
  gate-verified against the live box).
- **Status:** `agreed`. The earlier READINGS distillations (golem-seam,
  golem-proposer) describe a *local* model seam where the key lives in session
  state and the golem proposes property-grain ops through a Rust kernel. That
  model is **superseded at the network boundary** by the contract below for the
  *live* box (`valoricd` on `127.0.0.1:4640`). The kernel-level op contract
  (writer `w: "golem"`, one mutation path, refusal-by-name) still holds; only the
  *provider transport* is corrected here.
- **Decision:** The live `/v0/golem` endpoint is a **transparent OpenAI
  `chat/completions` proxy** implemented in **Haxe** (`sync/Valoricd.hx`,
  `handleGolem`, ~lines 150-175), NOT a Rust/axum relay. The surface must:
  1. build a complete OpenAI `chat/completions`-shaped JSON body (model,
     messages, the system prompt that instructs the model to emit document ops),
  2. POST it to `/v0/golem` on the loopback relay,
  3. read the answer verbatim — the relay returns the upstream response
     unmodified.
  The relay injects `Authorization: Bearer <GOLEM_KEY>` server-side and forwards
  the body upstream unchanged. The key **never leaves the relay process** — the
  surface must never hold it. Origin must be loopback (the handler rejects
  non-loopback origins with 403).
- **Why:** Decoded by reading the live handler source (`sync/Valoricd.hx`) and
  probing the live box. The previous runbook entry (CLAUDE.md §24.1, "Rust relay,
  axum + valoric_relay::handle") was stale and is corrected by this entry. The Go
  `backend/main.go` `handleGenerate` (shells out to `neko bin/golem.n`) is a
  *separate, non-live* path and is NOT the box on :4640.
- **Specified in:** this entry; the surface's `propose()` builds the OpenAI body
  and the kernel tags the resulting ops `w: "golem"`.
- **NOT PROVEN:** that the network path is live — `GOLEM_KEY` is currently unset
  in the relay's environment, so `/v0/golem` returns
  `fault("config", "GOLEM_KEY is unset in valoricd's environment")`. This is a
  **config act, not a code bug**; the seam is `NOT PROVEN` until the key is set
  and a real round-trip returns a parsed op. The approval gate stays in the
  surface regardless of proposal source (T58 does not change the policy matrix —
  `golem` still defaults to Gate).
- **Revisit if:** the relay is reimplemented in Rust (the migration spec), in
  which case the handler path changes but the surface contract (build OpenAI
  body → POST → read verbatim) is preserved by construction.
