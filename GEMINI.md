# GEMINI.md: The Artisan-MTS Mandate (Local Extension)

This file contains the local developer mandate for Gemini, extending the global mandate located at `~/.gemini/GEMINI.md`.

Shared execution contract: read `AGENTS.md` and `DOCS/AGENT-REASONING.md` first. Translate
the user's intention from `-1 -> 0` before selecting a mode or editing files, then move
from `0 -> 1` through a red gate, smallest correct change, focused verification, and
checkpoint. Preserve the rules below as Gemini's surface-specific constraints; they do
not replace the shared product, trust, economics, or evidence harness.

---

## 1. Constructive Data Modeling (Positive Space)

As established in Alexis King's SSW 2026 presentation, *"The Unreasonable Effectiveness of Constructive Data Modeling"* (transcript at [`DOCS/transcript_alexis_king.md`](file:///Users/s3nik/Desktop/valoric-typescript/DOCS/transcript_alexis_king.md)), Valoric relies on positive-space types to guarantee safety, correctness, and deterministic convergence.

For a full specification of how these principles apply to the project, see the core design document: [`DOCS/CONSTRUCTIVE_MODELING.md`](file:///Users/s3nik/Desktop/valoric-typescript/DOCS/CONSTRUCTIVE_MODELING.md).

### Rules for New Specifications and Code:
1.  **Positive Space Only:** Design data models such that invalid states are physically unrepresentable by construction. Do not construct wide, permissive types and then rely on validations, assertions, or runtime checks to prune them down.
2.  **Parse at Boundaries:** Implement the *"Parse, Don't Validate"* paradigm at all system edges (e.g., UI inputs, file system reads, WASM bridge, Tauri IPC). Parse raw strings, floats, and arbitrary JSON objects immediately into structured domain models. Let all downstream components assume total structural validity.
3.  **Track Obligations with Types:** Express pre-conditions and invariants as compile-time checked type obligations rather than runtime boolean flags or error-throwing code.
4.  **No Floats for Layout:** Layout dimensions, positions, and offsets must be modeled using integer math (`i64`) to eliminate rounding drift, undefined operations (`NaN`), and platform-dependent float discrepancies.

---

## 2. Shared-Source Verification & Path Gating

- **Negative Space Refusal:** Any type or specification that relies on exceptions/panics to maintain invariants is a defect.
- **Verification Integrity:** The `verify.sh` gate must actively test that no target-specific code has leaked into the core, keeping the engine intermediate representation (IR) strictly platform-blind.
- **Audit Cadence:** During each development session, verify the local path mappings. Never assume paths are canonical without executing filesystem validation checks.

---

## 3. The Learning Loop (Surface Constraint)

The loop closes or the tree does not compound. `CLAUDE.md` §15 is the law;
`openspec/changes/agentic-loop/proposal.md` is the specification.

- **Reward is recorded.** Journal every generation and every conversation reveal
  in `tasks/corpus/` with gate result, named refusals (rule + path), the user's
  verdict, and the mechanism it changes. A reveal without a mechanism is refused
  (`loop_unmechanized`); prose-only learning is a defect.
- **Evidence before generation.** Read the corpus and the last lessons delta before
  proposing, planning, or generating — acting without reading is guessing.
- **Learning lands as a diff.** A lesson changes the named mechanism — spec
  requirement, gate, refusal rule, or prompt — through the openspec machinery,
  red-first. A DECISIONS entry stays `proposed` until a lessons delta cites the
  diff that lands it.
- **Plan from the delta.** Propose `tasks/state.json` `next[]` from the lessons
  delta (worst refusal class first, blocking `NOT PROVEN`, worst gate trend),
  never from session taste. The user confirms the ordering.
- **Dogfood.** The factory's own surfaces are built through the pipeline it governs;
  a generated artifact is judged by running it through the gates and reading the
  measurement, not by the description of it.

---

## 4. Workspace Layout & Tool Placement Mandate (Resolve D24 Model)

- **Unified Three-Page Surface:** The surface is structured around three dedicated pages (`Design`, `Logic`, `Motion`) powered by a persistent bottom rail navigation.
- **Toolbar Control Clustering:** Every page toolbar MUST strictly group tools into three functional clusters:
  1. **Primary & Frame Cluster (Left):** Project Title, Project Popover, Device Frame Switcher (Phone / Tablet / Desktop), and Page Primary Verb (`Insert` on Design, `Reset`/`Preview` on Logic, `Play`/`Stop` on Motion).
  2. **View & Canvas Controls (Center):** Canvas Zoom (`Zoom Out`, `Zoom In`, `Fit`) and Alignment Rulers toggle.
  3. **Intelligence & System Group (Right):** Golem AI Proposal Dock, History Timeline Dock, Live Op/Event counter, Boot Refusal status badge, Relay Sync indicator, and `Publish` trigger.
- **Side Panel System:** Dual collapsible side panels (`Layers`/`Inspector` or `Palette`/`Inspector`) with half-height controls and crisp typography.
- **Timeline & Playhead:** Motion mode enforces a deterministic timeline dock at the canvas base with playhead dragging and track frame sync.
- **UI Aesthetics & Pure Logic Segregation:** Modern glassmorphism dark-mode aesthetics using design tokens (`var(--paper-*)`, `var(--ink-*)`, `var(--blue-*)`, `var(--amber-*)`). UI components MUST remain dumb, dispatching typed actions down to `LogEngine` / `HistoryEngine`.
