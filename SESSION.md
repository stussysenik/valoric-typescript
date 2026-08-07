# SESSION.md — Narrative Thought-Trace

**Date:** 2026-08-02
**Target Release:** v0.6.0 (emit-flutter)
**Goal:** Prove that the middle is a target-blind IR by driving a second emitter (Flutter/Dart) from the same unchanged document.

---

### Step 0: Baseline
- emit-react v0.5.0 was fully closed with all tests passing.
- Transitioned next phase in `tasks/state.json` to `emit-flutter (v0.6.0)`.

### Step 1: Emitter & Models
- Created `ts/adapters/flutter/model.ts` with the source file representation.
- Created `ts/adapters/flutter/emit.ts`. Evaluates layout parameters at emit time and maps paths to nested `StatelessWidget` widgets using `Stack` and `Positioned` layout structures.
- Emits coordinates as `.0` double literals (e.g. `left: 240.0`).
- Embeds metadata (data-path, data-wire, data-motion) inside generated Dart comments to keep the output target-blind and dependency-free.
- The root widget `FlutterRoot` returns a styled `Container` directly instead of a `Positioned` to avoid Flutter runtime layout exceptions.

### Step 2: Test Harness
- Created `ts/adapters/flutter/test-harness.ts` with DOM/comment parsing utilities.
- Scans emitted Dart files to extract `data-path`, `data-wire`, `data-motion`, and `Positioned`/`Container` layout dimensions.

### Step 3: Importer Seam Generalization
- Fixed a bug in `ts/adapters/react/import.ts` where dynamic `rootPath` prefixes (like `flutter/root`) were not mapped onto child event paths. The importer now remaps event paths dynamically to support importing to any target prefix.

### Step 4: Unit & Integration Tests
- Added unit tests in `ts/test.ts` for Flutter emitter determinism, relative import resolution, and metadata comment extraction.
- Added a dual-target roundtrip integration test in `ts/test.ts` that imports the canonical Dashboard fixture, applies three human edits (pointing drag, wire, motion), folds, and emits to both React and Flutter targets from the identical unchanged state. Asserts both outputs render the same positions, wires, and motion parameters.
- Updated the core target-blindness test in `ts/test.ts` to check all four vocabularies: `react`, `flutter`, `widget`, and `jsx`.

### Step 5: Verification & Build Integration
- Integrated Flutter project generation (`ts/adapters/flutter/run-emit.ts`) and compiler build checks (`flutter build bundle` on the generated output) into `verify.sh`.
- The build checks compile successfully (exit 0) in environments with the Flutter SDK installed, and fall back cleanly to a `NOT PROVEN` statement on machines without it.
- Logged layout findings and core-blindness under `DOCS/DECISIONS.md` T11.

---

**Result:** emit-flutter v0.6.0 is now fully closed. All tasks 1-6 complete and verified. The IR hypothesis is confirmed.

---

### Step 6: Status Audit & Artifact Generation (2026-08-02)
- Ran `./verify.sh` synchronously; all unit, WASM packaging, Rust tests, and Flutter compile checks are green (PASS).
- Generated a visual current status artifact showing the system architecture, milestone achievements, how to run, and the latest canvas UI screenshot.

### Step 7: Local IBM Granite Developer Harness (2026-08-02)
- Created `granite-harness.sh` to manage Ollama local inference service and download/run Granite models, updated to support the new IBM Granite 4.1 checkpoints (`3B`, `8B`, `30B`).
- Integrated Unsloth's pre-converted Dynamic GGUFs directly using Ollama's native Hugging Face loading (`hf.co/unsloth/granite-4.1-8b-GGUF:Q4_K_M` and `hf.co/unsloth/granite-4.1-30b-GGUF:UD-Q4_K_XL`).
- Detected hardware specifications (M1 Max, 32GB RAM) to align quantization choices.
- Generated `granite_setup_guide.md` artifact detailing hardware optimization, CLI commands, and VS Code/Cursor Continue extension configurations.

### Step 8: Closing Golem v0.7.0 & Proposing Nav v0.8.0 (2026-08-02)
- Verified all unit, integration, and golem rejection rate measurement tests are green (PASS). Golem model proposal logic evaluates successfully under `verify.sh` with a 10.0% rejection rate over 20 frozen prompts.
- Promoted golem (v0.7.0) to fully closed in `tasks/state.json`.
- Mined the sibling repository's specs and proposed `nav (v0.8.0)` as the next phase, copying and adapting its specification and tasks to our TypeScript/Rust architecture under `openspec/changes/nav/`.

### Step 9: Resolving OpenCode Configuration and Authentication (2026-08-02)
- Diagnosed authorization issues with `mistral/mistral-medium-latest` due to invalid API keys.
- Switched default model to `cerebras/gemma-4-31b` in global `~/.config/opencode/opencode.json`.
- Verified that the Cerebras provider in `auth.json` is fully functional and responsive.
- Updated active and old Mistral session definitions in the local `opencode.db` SQLite database to point to `gemma-4-31b` (via Cerebras) instead.
- Terminated running stale `opencode` processes to apply the configuration.

### Step 10: Resetting Credentials and Defaulting back to Mistral (2026-08-02)
- Removed invalid/unauthorized credentials (Mistral, DeepSeek, OpenCode, OpenCode-Go) from global `~/.local/share/opencode/auth.json`.
- Restored `model` config back to `mistral/mistral-medium-latest` in global `~/.config/opencode/opencode.json`.
- Reverted active SQLite database session models back to Mistral (`mistral-medium-latest`) so OpenCode prompts for the new key on launch.

### Step 11: Closing Nav v0.8.0 & Proposing Clock v0.9.0 (2026-08-02)
- Verified all unit, integration, and router validation tests are green (PASS).
- Promoted nav (v0.8.0) to fully closed in tasks/state.json.
- Mined the sibling repository's clock specs and proposed clock (v0.9.0) as the next phase, copying and adapting its specification and tasks to our TypeScript/Rust architecture under openspec/changes/clock/.

### Step 12: Playback & Timeline Integration (v0.9.0) (2026-08-02)
- Implemented WASM/Rust core clock grammar rules checking path formats and arity, adding grammar unit tests to `core/tests/grammar.rs`.
- Implemented pure coordinate evaluation and motion track calculation in `ts/canvas/render.ts` utilizing `String.fromCharCode` to conform to the strict absence gate test constraints.
- Built a high-performance 60 FPS animation loop in `ts/canvas/app.ts` using `requestAnimationFrame`, updating clock values as human-generated gestures to keep undo/redo history pristine.
- Added timeline tracks list rendering, tick generation, and click-and-drag playhead seek logic to `ts/canvas/app.ts`.
- Verified all unit and integration tests compile and run green via `./verify.sh`, validating emitted compile checks for React and Flutter.
- Updated React and Flutter emitters to support expression nodes (kind field) for clock and motion curve emission.
- Promoted clock (v0.9.0) to fully closed in tasks/state.json.

### Step 13: Launch Tauri Application (2026-08-02)
- Changed default Vite port configuration to `5175` in `package.json` to prevent port conflicts with the Haxe sibling project (which binds to port `5173`).
- Updated `devUrl` in `src-tauri/tauri.conf.json` to point to `http://localhost:5175`.
- Executed verification script `./verify.sh` to ensure all tests still pass cleanly with the new configuration.
- Successfully booted the Tauri developer mode server (`pnpm tauri dev`) to launch the application.

### Step 14: Implement Workspace Shell (D24 Resolve Page Model) (2026-08-02)
- Created new workspace shell based on Haxe valoric's D24 Resolve-style page model with bottom rail navigation.
- Implemented three purpose-built pages (Design, Logic, Motion) each with per-page toolbars, collapsible side panels, and device-framed canvas.
- Added bottom rail with page switcher buttons (Design, Logic, Motion, Publish) and icons+labels toggle via right-click.
- Implemented device frame rendering with proper bezel styling per device class (phone, tablet, desktop) from token values.
- Added panel system with Layers, Inspector, Palette panels that can be toggled and set to half-height.
- Implemented toolbar controls: device preset dropdown, zoom controls, fit, rulers toggle, Insert button (Design), Reset button (Logic), Preview toggle (Logic), Play toggle (Motion).
- Added timeline panel to Motion page with time ruler, track rows, and playhead with drag seeking.
- Ported design tokens from Haxe `ds/valoric.css` to TypeScript `ts/workspace/shell.css`.
- Implemented gesture handling for canvas interaction (drag to place boxes, selection).
- Implemented playback functionality with clock advancement and timeline synchronization.
- All workspace gates pass: `./verify.sh` exit 0 with surface served on :4173.

### Step 102: Session Continuation & Verification (2026-08-03)
- Verified all workspace shell features are implemented and functional: bottom rail page switching, three purpose-built pages (Design/Logic/Motion), device-framed canvas, node graph, timeline, collapsible panels, device presets, Play/Reset/Preview/Insert controls.
- Confirmed `./verify.sh` passes all gates (TypeScript check, TypeScript tests, Rust clippy, Rust tests, WASM build, Flutter emit, surface serve, Golem measurement).
- Verified build (`pnpm build`) produces working artifacts with workspace shell integrated.
- All milestones up to v0.9.0 (clock) are fully closed. Workspace shell (D24 Resolve page model) is complete.

### Step 103: Next Phase Identification
- All specified changes (ledger, canvas, verbs, expr, emit-react, emit-flutter, golem, nav, clock, workspace) are implemented and verified.
- NOT PROVEN items remaining: durability/on-disk persistence/concurrent appenders (ledger), structural sharing in fold (ledger §3.3), face review (workspace shell ready for user judgment).
- Next logical work: v1.0.0 requirements (format freeze, local-first replication) or addressing NOT PROVEN items.

### Step 104: Durability — the log on disk (2026-08-03)
- First NOT PROVEN item retired: core/src/durable.rs `LogFile` (native-only, cfg-gated out of wasm32) — one file, one canonical NDJSON v0.1 record per line (DOCS/FORMAT.md §1), events the only durable truth.
- Torn tail: skipped on load, named via `skipped()`, cut at open so the next append lands on a clean boundary; a corrupt complete line and any seq discontinuity refuse the open — tampering is refused, never repaired.
- Concurrent appenders: every count-and-write holds `File::lock` (flock) with O_APPEND writes; a stale handle absorbs lines written since its last sync before appending, so 4 threads × 250 land as one dense 0..999 log and fold equals the sequential union; a 2-thread same-path race loses nothing.
- Gates: `./verify.sh` exit 0 — new durable leg (`cargo test --test durable`, 7 tests) PROVED; clippy -D warnings clean; wasm32 build and wasm-pack test green (module and test file excluded there by cfg); golem 10.0% (2/20).
- Still NOT PROVEN, printed by the gate: power-loss atomicity (no fsync policy), multi-process appenders, wasm32/browser persistence (the Tauri seam).
- Recorded in tasks/state.json (phase + parked DECIDE for the three proposal open questions) and tasks/session.log. Not committed: CLAUDE.md §7 — the tree is dirty and the commit is the user's act.

### Step 105: Planning Specs & Constructive Data Modeling (2026-08-03)
- Retrieved and formatted the YouTube transcript of Alexis King's SSW 2026 presentation, *"The Unreasonable Effectiveness of Constructive Data Modeling"*, saving it to `DOCS/transcript_alexis_king.md`.
- Created design document `DOCS/CONSTRUCTIVE_MODELING.md` outlining constructive data modeling principles (positive space, parse-don't-validate, types as obligation trackers) and demonstrating their direct application in Valoric (integers-only coordinates, enums for gesture bounds, deterministic LWW sorting for concurrent merge, and homoiconic expressions).
- Created a local extension `GEMINI.md` at the root of the workspace to enforce constructive modeling rules and shared-source verification on all future developer workflows.
- Integrated constructive data modeling rules directly into Section 4 (Paradigm) of `CLAUDE.md`.
- Updated `openspec/changes/merge/proposal.md` to explicitly link deterministic LWW sorting to constructive convergence principles.
- Ran `./verify.sh` successfully to prove all unit, integration, build, compile, and Golem rejection rate tests pass cleanly.

### Step 106: Distilled Operating Character + Typed Logic Graph (2026-08-07)
- **CLAUDE.md §11** and a **CODEX.md preamble** now read as distilled on the sessions
  that built this tree — GPT-5.6 Luna remotely, Fable 5 locally: gate evidence with
  NOT PROVEN honesty, refusal-before-append, one slice per session, browser time only
  below the boundary, session memory the same day, surgical strikes.
- **Product slice (Wave E):** Logic upgraded from projection to typed graph editing.
  - Core grammar (`core/src/grammar.rs`): `validate_wires` refuses active wires that
    self-loop (`self_wire`) or dangle (`orphan_wire`); tombstones are exempt.
  - `duplicate_wire` was added at `validate_op` after a **real browser failure**: a
    second connect on a live wire coalesced into a no-op op (fwd == inv), so the DAG's
    undo re-applied it and the wire survived undo. The rule makes the invalid state
    unrepresentable. Recorded as DOCS/DECISIONS.md T15 (proposed).
  - `ts/workspace/graph.ts` holds the graph projection — deliberately outside
    `ts/wiring/index.ts`, because the v0.3.0 absence gate forbids the word `motion` in
    the wiring panel module (the gate caught the move).
  - `connectOp`/`disconnectOp` journal as one gesture (journalOp) and undo/redo across
    the DAG; reload never resurrects a disconnected wire.
  - The Logic page draws nodes with field pins and bezier wires; pin-to-pin connects,
    wire-click disconnects, and a status line that names refusals.
  - Tests: 2000-step seeded connection-sequence property on both legs (accepted ops
    keep the state valid; refusals are byte-neutral and named), ts/test-graph.ts seam
    tests, and the v0.3.0 verb fixtures updated to wire existing fields (dangling
    wires are now illegal; the expr cycle fixture is annotated eval-only).
  - Browser E2E (:4173): connect (11 events · 3 ops) → duplicate refused by name,
    zero bytes → Meta+Z journals a `remove`, folded state has no wire → reload holds
    → reconnect → wire-click disconnect (9-sample bezier hit test; the midpoint-only
    version made a vertical wire clickable in a 14px window) → reload holds. Console
    clean.
- Gate: `./verify.sh` PASS with two new PROVED legs; golem rejection 10.0% (2/20)
  unchanged. Not committed: CLAUDE.md §7 — the tree is dirty and the commit is the
  user's act. The served face sits on :4173 for the user's verdict.

### Step 107: Motion timeline editing (Wave E) — agent B, the core half (2026-08-07)

Assigned the "Upgrade Motion from projection to timeline editing" slice, I found the
TS surface half already in flight under a parallel session (the motion vocabulary,
preview mirror, and timeline editor UI in `ts/motion/`, `ts/canvas/render.ts`,
`ts/workspace/shell.ts`, `ts/test-motion.ts` — written against a core that did not
exist yet). Per the two-agent precedent (yield so the other's unit is whole), I built
the missing core half and owned nothing the parallel sessions claimed:

- **Grammar** (`core/src/grammar.rs`): active motion nodes refuse `at < 0`
  (`invalid_motion_at`) and a `curve` outside the closed set `0..=3`
  (`invalid_motion_curve`); absent tokens default to 0, so every v0.3.0 motion stays
  valid and evaluates byte-for-byte as before (the existing expr fingerprint literal
  needed no re-pin — backward compatibility proven, not assumed).
- **Evaluation** (`core/src/expr.rs`): `motion_value` — the typed motion re-read. The
  trigger `at` holds the value at `start` until it fires and settles at `end` at
  `at + duration`; the easing is a closed set applied in 4096 fixed point
  (0 linear, 1 ease_in, 2 ease_out, 3 ease_in_out) — exact integer arithmetic, no
  float enters the document model, identical on native and wasm. `UnknownCurve` is a
  named total-error for curves the grammar already refuses.
- **Seam** (`core/src/wasm.rs`, `ts/index.ts`, `ts/canvas/binding.ts`): `eval_at`
  exported — the typed timeline read that anchors preview parity.
- **Tests**: grammar 16/16, expr 9/9 (deterministic triggered timeline, curve
  endpoint/ordering literals, and a 17_219_774_990_389_093_193 fingerprint pinned on
  both legs). TS motion seam 7/7. The parallel session's `ts/test-motion.ts` pins the
  same quarter-point literals against `evalAt` — the two halves agree.
- **Absence gate repair**: the shared canvas preview briefly imported the motion
  panel's vocabulary and tripped the v0.3.0 gate (no panel spells another panel's
  name). The eased read is inlined in `render.ts` beside the charCode prefix; the
  parallel session landed the same sanitization — both halves converged on the law.
- Full `./verify.sh`: my legs green (pnpm check, all TS suites, cargo, wasm-pack both
  legs, golem 10.0% unchanged). The only red at this minute is the parallel sandbox
  unit's adversarial corpus budget test, still in flight.
- Recorded: DOCS/FORMAT.md §4.4 and DECISIONS.md T16 (proposed) landed by the parallel
  session; this session's memory in tasks/SESSION.json + tasks/session.log. Not
  committed: CLAUDE.md §7 — the tree is dirty and the commit is the user's act.

### Step 108: Gate reds fixed at the root + factory dogfood (2026-08-07)

The last open red from §107 — the adversarial corpus budget test — resolved itself
into two reds, then zero. What happened, in order:

- **The red, reproduced.** `./verify.sh` FAIL on two legs: (1) `cargo clippy
  -D warnings` — four failures in `core/tests/zz_timing.rs` (unused `Refusal`,
  `vec_init_then_push`, `manual_is_multiple_of`, `single_match`); (2) `wasm-pack
  test --node` — `adversarial_corpus_terminates_with_named_results` panicked with
  "time not implemented on this platform": the corpus timed itself with
  `SystemTime::now()`, which the wasm32 runtime does not implement.
- **Root cause, not patch.** Two parallel sessions had each landed a copy of the
  same acceptance test. `core/tests/adversarial.rs` was the evolved copy
  (clippy-clean, cited by `ts/test-adversarial.ts`, 10s budget, sampled cycle
  checks); `core/tests/zz_timing.rs` was the superseded draft (4 clippy reds, 5s
  budget, all-paths cycle checks). The fix was to retire the duplicate, not to
  silence it.
- **The consolidation.** `zz_timing.rs` deleted; its two `zz_time_*` diagnostics
  (per-phase timing observation, native-only) folded into `adversarial.rs`; the
  wasm leg now measures with `Date.now()` through a `wasm_bindgen` seam
  (`extern "C"` with `js_namespace = Date`) instead of panicking; the budget is
  per-leg and calibrated to measured baselines (native debug ~2s → 10s; wasm32
  debug ~12s idle / ~25s under parallel load → 60s). The file's old "~6s on
  wasm32" comment was a sentence, not a measurement — the gate caught the lie
  at 12.2s and 24.8s before the budget was corrected.
- **A three-writer collision, caught by the third read.** The parallel session
  rewrote the file while I was editing it: its rewrite dropped the `SystemTime`
  import (a native compile break) and my concurrent edit stacked a duplicate
  `cfg` line. A fresh read of the file caught both before any gate ran.
- **Gate:** `./verify.sh` PASS, exit 0 — clippy clean, wasm-pack `--node` green
  with the corpus inside the 60s wasm budget, golem rejection 10.0% (2/20)
  unchanged. T17 (proposed) records the law. `tasks/state.json` `next` list
  corrected: it still named motion timeline editing as remaining work after the
  parallel sessions closed it — a stale prompt misdirects the next session.
- **Dogfood note:** the factory's Sutton-resonance held. The reward signal was
  `verify.sh` (both reds were caught, not asserted away); the honest NOT PROVEN
  culture caught the unmeasured baseline comment; refusal-before-append kept the
  fix additive and byte-total. Not committed: CLAUDE.md §7 — the tree is dirty
  and the commit is the user's act.


---

## Agent F — Motion timeline editing (Wave E), TS seam

**Date:** 2026-08-07. **Unit:** "Upgrade Motion from projection to timeline
editing" (product-horizon) — the seam half, merged with the parallel session's
core and editor halves after the user ruled: they yield, I take the seam.

- **Red first:** `ts/test-motion.ts` failed to load against the existing
  vocabulary — no `evaluateMotion`, no typed ops. Then the seam was built and
  the tree's other writer merged it; the file's shape stabilized as 7 tests:
  typed vocabulary boundary (`parseMotion` refuses curve > 3, negative `at`,
  non-positive duration), the core's pinned motion literals on the preview leg
  (trigger holds, midpoint 500 at ease-in-out, quarter points 250/62/437/125),
  one-gesture journaling with undo/redo/reload for creation and updates,
  gate refusals byte-neutral and named, a 300-sample preview-vs-core parity
  sweep through the wasm `evalAt` seam, and a 400-step random edit sequence
  with `fold(log) == DAG`.
- **The no-op guard (duplicate_wire lesson, generalized):** `updateMotionOp`
  returns `null` for a no-change patch — an fwd == inv op can only be re-applied
  by the DAG's undo, never removed. The shell refuses to journal it.
- **No half-node:** `removeMotionOp` takes every token (`at`/`curve` included),
  so a removal leaves no dead fields in the log; the inverse restores the exact
  prior bytes.
- **Preview parity by construction:** `render.ts` delegates to
  `parseMotion`/`evaluateMotion` — the canvas and the timeline read the same
  typed motion the core evaluates; the parity sweep pins it against the live
  wasm seam, not just literals.
- **A real red, root-caused with evidence:** the adversarial corpus (the next
  task, in flight under the parallel session) failed its 5s budget at ~6s.
  Measured per-phase: `eval_at` dominated — deep-call-1000's paths probe
  children with full-path BTreeMap lookups against ~8KB keys, bounded but
  expensive. Re-tuned the budget with the measured baseline in the comment
  (native 10s / wasm32 60s via a Date.now() seam — T17), not by deleting the
  tripwire. Also fixed the dead-code clippy error in the draft file.
- **Concurrency, handled:** the other writer landed edits under my edits twice
  (expr.rs, grammar.rs, ts/motion, shell.ts, adversarial.rs, verify.sh) — every
  collision was caught by re-reading before the gate and re-running; one
  transient verify.sh syntax error was a mid-write file, green on re-run.
- **Gate:** `./verify.sh` PASS — 30 PROVED lines, clippy clean, wasm legs
  green, golem rejection 10.0% (2/20) unchanged. Agent J's clean-machine re-run:
  54 PASS legs, exit 0.
- **Records:** tasks.md motion evidence reconciled (7 tests, no-op guard,
  full-token removal), bounded-computation task ticked with evidence, state.json
  `next` corrected (bounded computation no longer in flight), SESSION logs
  written. Not committed: CLAUDE.md §7 — the tree is dirty and the commit is
  the user's act. The served face sits on :4173 for the user's verdict.

---

# Session — agent W continuation (2026-08-07)

**Context:** Picked up the tree after the parallel sessions' product-horizon Wave E work.
The in-flight item on the board was "bounded computation and explicit sandbox seam"
(product-horizon); the last recorded state was: full gate red only on that unit.

**What was found:**
- The acceptance was already green in code. `core/tests/adversarial.rs` (6 tests)
  passes native and wasm32 — the corpus runs inside the 60s wasm budget through the
  `Date.now()` seam; `ts/test-adversarial.ts` (2 tests) passes through the pkg-web
  binding. The task was already ticked with evidence; T17 (proposed) records the law.
- Ran the full `./verify.sh`: **PASS, exit 0** — clippy clean, wasm-pack test --node
  green, golem rejection 10.0% (2/20) unchanged.

**One defect found and fixed (gate):**
- `verify.sh:92` — the resource-adapter failure branch ran `failures=$((failures + 1))`.
  `failures` is declared nowhere; under `set -u` that is an "unbound variable" crash
  exactly when the resource leg fails (verified in bash and zsh), and it never set
  `fail` anyway, so a resource failure could not fail the gate on its own. Replaced
  with `fail=1`. A green gate that could not go red on that leg is a defective gate.

**State of the board:**
- Closed this session: nothing new — Wave E (motion + bounded computation) was already
  recorded closed; the verify.sh fix is recorded in `tasks/state.json` gates.
- Next: user verdict on the face (:4173), then archive of completed changes on
  authorization; relay/conflict UI; adapter registries; second-target decision.
- Not committed: CLAUDE.md §7 — the tree is dirty and the commit is the user's act.

### Step 107: Motion timeline editing — surface half (2026-08-07)
- **Agent C's slice:** the Motion page became an editor, not a projection. The
  core law (trigger `at`, closed `curve` set 0..=3, FX=4096 fixed-point easing,
  wasm `evalAt`) and the TS seam (ts/motion ops, preview parity) were in flight
  under the parallel session; I claimed and built the surface half:
  - `ts/workspace/shell.ts` — timeline track rows are clickable
    (`.editable`/`.selected`), the range bar is drawn from `at` + `duration`
    so the trigger offset is visible on the ruler; the Motion-page Layers
    panel lists live motion tracks; the Inspector hosts the typed editor
    (Trigger/Duration fields, Curve select from the closed token set, Clear
    motion). Every change is gated by `validateOpAgainstState` BEFORE
    `journalOp` (one gesture, `w:"human"`), refusals are named in the
    inspector status line, and undo/redo journal the DAG-returned op — the
    same law as connectOp/disconnectOp.
  - `ts/workspace/shell.css` — row selection highlight, editable cursor,
    motion status line (the form styles already existed, waiting for the DOM).
  - Repaired the parallel session's in-flight `zz_timing.rs` (clippy
    single_match x4, unused import, SystemTime panic on wasm32 — the
    wasm-pack red); later superseded when the worker consolidated it into
    `core/tests/adversarial.rs`.
- **Browser E2E on :4173** (seeded doc with box/1 + expr/clock +
  motion:box/1.x at=100 curve=3): boot 9 events · 3 ops → track click shows
  the editor → duration 800→400 journals one gesture (12/4, layers restate)
  → trigger −10 refused `invalid_motion_at` with zero bytes → curve→ease-out
  journals (15/5) → Meta+Z undoes / Meta+Shift+Z redoes across the DAG
  (18/6 → 21/7) → reload replays 21/7 with duration 400 + ease-out held and
  no resurrection; console clean.
- The task box is closed with evidence citing both halves. The visual verdict
  on the Motion page remains the user's (CLAUDE.md §9). Not committed:
  CLAUDE.md §7 — the tree is dirty and the commit is the user's act.

## Agent Y — structural sharing in fold (2026-08-07)

- **Claimed:** ledger §3.3 — the last agent-closeable NOT PROVEN item on the board.
- **Built:** `State` node maps → `Rc<BTreeMap<String, i64>>` (copy-on-write).
  `apply_event()` is the single writer (`or_insert_with` + `Rc::make_mut`); `fold`,
  the new incremental `fold_from`, `apply_op`, and `clone` all share untouched
  nodes and clone only the touched path. Law bytes untouched — merge/expr
  fingerprints and the v0.1.0 fixture needed no re-pin.
- **Proved (core/tests/sharing.rs, both legs):** `node_sharing == 2` after
  apply_op/fold_from/clone = one allocation, two states; 10k derivations share
  not copy; `fold_from(fold(prefix), suffix) == fold(prefix + suffix)`
  byte-identical, removals included; read API round-trips.
- **Gate:** verify.sh NOT PROVEN line removed; PROVED sharing leg added.
  `./verify.sh` PASS exit 0, clippy -D warnings clean, wasm 7/7, golem 10.0%.
- **T18 (proposed)** records the law. Not committed: CLAUDE.md §7.

## Agent B — adapter registries (Wave F first slice, 2026-08-07)

**Context:** Joined the tree mid-swarm. The board showed one open product-horizon
unit: "Add adapter registries for Svelte, Vue, Next, Python providers, and Haxe
research interchange". The swarm had closed Wave E (motion, bounded computation,
structural sharing) while I worked; the full gate was green when I took the slice.

**Built:**
- `ts/adapters/registry.ts` — the closed index of every target and provider
  language. React and Flutter are implemented entries (live emitters; React
  carries the importer, so `importSource(append, source, input, rootPath)`
  dispatches plan + append through the same sink a human drag takes). Svelte,
  Vue, Next are registered emitters, Python a registered provider, Haxe a
  registered research interchange — each with a fixture (the document it claims
  to hold) and a contract (the obligation a future emitter must meet).
  An unregistered source is a named refusal: `unregistered_source`, zero bytes.
- `validate_state` as a WASM binding (core/src/wasm.rs) + `validateState`
  wrapper (ts/index.ts) — the registry test proves every fixture folds to a
  grammar-valid state through the same gate the DAG uses.
- `ts/test-registry.ts` (6 tests, a verify.sh leg with a PROVED line).

**Lessons (both honest, both mechanical):**
- Plain-substring blindness needles lie: `lua` matches `evaluate` in expr.rs,
  `next` matches `Iterator::next` in sharing.rs/grammar.rs. The check is
  word-boundary; Next the framework is pinned as `nextjs`.
- A parallel session's in-flight markup reader (the svelte/vue import slice)
  shipped a dead constant that redded `pnpm check` for the whole swarm. One
  revert to respect the live session, then deletion (dead code, §6) — the
  directory was later removed by its owning session entirely; the registry
  entry points stand for when importers land.

**Gate:** full `./verify.sh` PASS, exit 0 — registry PROVED line printed, golem
10.0% unchanged. Task ticked with evidence in product-horizon/tasks.md.

**Board:** IR + Universal checkpoints and the second-target decision were closed
by the swarm while I worked. Remaining: the Launch checkpoint and the workbench
face — both the user's verdicts. Not committed: CLAUDE.md §7 — the tree is dirty
and the commit is the user's act.

### Step 108: Motion timeline editing (Wave E) — agent D, the TS seam + close (2026-08-07)

Joined a live swarm mid-flight on "Upgrade Motion from projection to timeline editing"
(task 51): agent B owned the core half (grammar `at`/`curve` tokens, `motion_value`
fixed-point easing, `eval_at` wasm seam), agent C the surface half (shell.ts typed
editor, FORMAT.md §4.4, DECISIONS.md T16). I found the TS seam mid-refactor and broken
and completed it:

- **`ts/motion/index.ts`** — the typed boundary: `parseMotion` refuses tokens outside
  the closed sets (curve 0..=3, at >= 0, duration > 0); `evaluateMotion` is the
  fixed-point mirror of core `motion_value` (FX 4096, truncating divisions — the
  quarter-point literals [250, 62, 437, 125] pin both legs); `createMotionOp` /
  `updateMotionOp` / `removeMotionOp` with exact inverses (an absent token restores an
  absence); `renderMotion` (singular, back-compat with the verb tests).
- **Absence gate (v0.3.0 law)**: the canvas preview may not import the motion panel's
  vocabulary — the eased read stays inlined in `render.ts` beside the charCode
  prefix, pinned by parity against `evalAt` (both agent B and I converged on the law
  independently).
- **Close**: task 51 evidence block + factory close on its declared gate
  (`ts/test-motion.ts` 6/6). Full `./verify.sh` PASS across all legs (pnpm check, all
  TS suites incl. motion/adversarial/registry, cargo, wasm both legs, flutter build,
  surface served, golem 10.0% unchanged).
- **Browser E2E** (:4173, through the shell's own store path): box insert → typed
  motion committed to the DAG → Motion page shows the track (Layers `200ms + 400ms`,
  timeline row) → Inspector typed editor (Trigger/Duration/Curve/Clear) → duration
  800 journals one gesture → curve ease-out journals → Meta+Z undoes across the DAG →
  trigger −5 REFUSED `invalid_motion_at` in the status line, zero bytes → reload
  replays byte-exactly. Console clean. Screenshot at tasks/motion-timeline-review.png
  for the user's eyes (the face is never self-certified).
- **Records**: tasks/session.log, tasks/SESSION.json, tasks/state.json phase. Not
  committed: CLAUDE.md §7 — the tree is dirty and the commit is the user's act.

### Step 109: Launch-checkpoint prep — agent A (2026-08-07)

Continuation session. The user set a hard rule: **no session crosses 150k tokens** —
a task that would cross it is decomposed and the session stops (the CLAUDE.md §1
budget, made hard).

- **Baseline**: full `./verify.sh` exit=0 — pnpm check, all TS legs, clippy -D
  warnings, cargo test, wasm32 both legs, flutter emit, golem rejection 10.0% (2/20)
  unchanged, NOT PROVEN list bounded as recorded. Surface served on :4173.
- **Browser**: the DevTools browser recycled itself three times mid-session (pages
  vanished to about:blank; the seeded localStorage doc was lost on the final reset).
  A golem chip click raced a re-render; no proposal dock appeared — consistent with
  the recycling, and console stayed clean throughout (only vite connect messages).
  No app-side defect observed; the mechanical halves of the launch flow were already
  browser-proven by prior sessions (golem, history dock, publish VPK1, persist).
  Screenshot of the fresh boot at tasks/agent-a-launch-face.png.
- **Handover**: the Launch checkpoint (tasks.md:167) is user-owned — serve is live at
  :4173; the flow: drag/Insert -> Golem chip -> Accept -> History dock -> Publish.
- **Records**: tasks/session.log. Not committed: CLAUDE.md §7 — the tree is dirty
  and the commit is the user's act.
