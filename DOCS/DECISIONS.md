# DECISIONS

Status vocabulary: `proposed` (an agent's recommendation), `contested` (the user has
pushed back; blocks any spec that depends on it), `agreed` (**user-promoted only**).

A decision here is re-read, never re-derived. If a session finds itself re-arguing an
`agreed` entry, that is the defect.

---

### T1 — Languages: TypeScript + Rust, closed set
- **Date:** 2026-08-02
- **Status:** `proposed` — awaiting user promotion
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
- **Status:** `proposed`
- **Decision:** `~/Desktop/valoric` is read-only from here. This repo does not import,
  compile, or vendor Haxe. Where the Haxe tree has already proved a law (weld order,
  parity goldens, coalescing, the version DAG), that law is *restated as a requirement*
  here and re-proved by this repo's own gates against this repo's own implementation.
- **Why:** a cross-language build dependency on day one is the slowest possible start,
  and the value in the Haxe tree is the **laws**, which are portable as text. Haxe's
  multi-target emit becomes interesting again later, when there are legs to emit to.

### T3 — Local-first: append-only log, `state = fold(events)`
- **Date:** 2026-08-02
- **Status:** `proposed`
- **Decision:** The document lives on the user's disk. All mutation is an append-only
  event log. State is a pure fold. The server is a relay and a cache, never the source
  of truth. Offline is the default path, not a degraded mode.
- **Why:** it makes undo, replay, branch, diff, analysis, and sync all be *reads of one
  structure* instead of six subsystems. Inherited directly from the `ledger` proposal in
  the Haxe tree, which sized the same structure as the day-one revenue contract.

### T4 — The moat is developer velocity
- **Date:** 2026-08-02
- **Status:** `proposed`
- **Decision:** The concept is copyable and will be copied. Optimize every decision for
  *how fast the next change lands safely*. A feature that slows the next ten features
  down is negative value even if it demos well.
- **Why:** what is not copyable in a quarter is the document model that makes three
  verbs one document, the gate discipline that allows fast change without breakage, and
  the local-first log that is correct offline. None of those are secrets; all of them
  are compounding.

### T5 — Wall time is data, logical order is truth
- **Date:** 2026-08-02
- **Status:** `proposed`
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
- **Status:** `proposed`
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
- **Status:** `proposed`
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
- **Status:** `proposed`
- **Decision:** `tasks/state.json` is the single board of record for where the build
  stands; `tasks/session.log` is the ordered narrative, one line per commit. Both are
  written before a session ends. `next` holds only units an agent can close; open
  questions go to `parked`, filed by sitting (`DEVICE`, `REVIEW`, `DECIDE`, `SCHOLAR`).
- **Why:** conversation history is assumed lost between sessions. A verdict is written
  once with its date and re-read; re-deriving a settled verdict is how a queue turns
  into a stream of questions.
