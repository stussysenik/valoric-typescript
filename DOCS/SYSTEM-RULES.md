# SYSTEM-RULES — The Governing Rules

> Status: **agreed** (user-promoted 2026-08-10, T52). These are the invariants the product is built on. They are
> requirements on every spec, implementation, and gate in this repository —
> not aspirations. Each rule is numbered (`SR-<n>`) so specs can trace to it and
> gates can enforce it. Where these rules and `VISION-LOCK.md` / `CLAUDE.md`
> disagree, those files win and this doc is the bug.

These rules are derived from the current ground truth (see research
`tasks/corpus/`, `openspec/changes/agentic-loop/`,
`openspec/changes/generation-quality/`, `DOCS/GENERATIVE-LOOP.md`,
`DOCS/VISION-LOCK.md`). They codify what is load-bearing so that "optimize the
IR", "build a code editor", and "showcase the tools" are held to a shared,
falsifiable contract.

---

## SR-1 — One document, many projections

The append-only event log is the single source of truth. State is
`fold(events)` — pure, deterministic, replayable. GUI, CLI, agent, native
host, browser host, generated output, and textual projections are *projections
* of the same folded state.

- SR-1.1 No projection MAY become a second authority. A projection that
  persists bytes not derivable from the log is a defect (`refuse_dual_authority`).
- SR-1.2 Every edit MUST land as a document mutation (an event in the log), not
  as a mutation of a projection. A textual/code editor is a projection that
  produces events; it MUST NOT hold its own copy of the document
  (`edit_not_document_event`).

## SR-2 — Two IRs, one canonical

There are currently two IRs in the tree. This is a known defect the
`ir-optimization` change closes; until then both are load-bearing.

- SR-2.1 **Canonical IR** = `kernel.ir.Ir.App` (`valoric/kernel/ir/Ir.hx`): a
  typed tree `{v, cells: Cell[], edges: EdgeData[], root: Node, clock?}`. This
  is the IR the Haxe `Emit` walk (`valoric/kernel/emit/Emit.hx`) consumes.
- SR-2.2 **Running IR** = flat TS `State` =
  `Record<string, Record<string, number>>`, produced by
  `ts/canvas/binding.ts` `fold_events` from the Rust kernel. This is what the
  model loop, TS emitters (`ts/adapters/{react,flutter,svelte,vue}/`), and the
  Haxe face's `projectCounter` decoder consume.
- SR-2.3 Nothing today converts `State → App`. The `ir-optimization` change
  produces this converter. Until it lands, any spec that requires the Haxe
  `Emit` pipeline to consume running state MUST name this gap as a dependency.
- SR-2.4 The canonical IR is target-agnostic at the data level: node kinds are
  the 9 `N*` constructors (`NStack | NText | NButton | NInput | NEach | NImg |
  NGrid | NScreen`); no element name, no framework type, no coordinate lives in
  a node (`Edit.hx` — "no node carries a coordinate"). Layout is a render-time
  projection, not IR state.

## SR-3 — Generation-time vs per-project runtime contract

This is the rule that "what we resolve when" is answered by. A spec MUST
classify every capability as one of these three, and the classification is
falsifiable:

- **Generation-time** — resolved once when a brief becomes a projection. The
  IR shape, the Haxe projection, the choice of target, the emitted source.
  NOT re-run when the user edits. Changes only when the brief is regenerated.
- **Per-project** — resolved once per created/imported project and persisted
  with it. The project's `App`, its fold, its local store key
  (`ts/persist.ts`), its published artifact. NOT shared across projects.
- **Runtime** — re-evaluated on every fold/pulse. The layout solution, wire
  projection, render scene, presence, ephemeral UI state. MUST be derivable
  from `fold(events)`; MUST NOT be authored at generation-time.

- SR-3.1 A capability MUST NOT be classified generation-time if it depends on
  live user interaction or persisted project state.
- SR-3.2 A capability MUST NOT be classified runtime if it affects the emitted
  source or the IR shape (that is generation-time, and changing it requires a
  regeneration, not a fold).
- SR-3.3 The model call (`ts/golem/index.ts` `propose`) is generation-time. The
  fold (`binding.ts`) is runtime. The emit (`ts/adapters/*/`) is
  generation-time. The render scene (`ts/canvas/render.ts`) is runtime.

## SR-4 — Projection rules (Haxe-first, target-replaceable)

- SR-4.1 Haxe is the first generated projection. Every generated application
  carries a Haxe-readable projection of its `App`, or a named refusal
  (`projection_unsupported`) when the target is not yet supported.
- SR-4.2 The target (React, Flutter, Svelte, Vue, Next) is a replaceable
  output variable AFTER the IR. Switching target MUST NOT rewrite the IR and
  MUST NOT discard the Haxe understanding of the document (`refuse_target_rewrites_ir`).
- SR-4.3 The Haxe `Emit`/`Target`/`Registry` stack
  (`valoric/kernel/emit/{Emit,Target,Registry}.hx`) is the canonical emitter.
  TS emitters (`ts/adapters/*/`) are adapters that currently consume flat State
  directly; the `ir-optimization` change routes them through the canonical IR.
  Until then, an adapter MAY consume State but MUST NOT introduce a node kind
  or action not expressible in the canonical IR.
- SR-4.4 The cross-platform wireframe stage named in VISION-LOCK is NOT BUILT.
  A spec that requires it MUST build it or name the refusal.

## SR-5 — Refusal rules (named, per boundary)

A refusal is a name, a path, and zero bytes. Invalid work never reaches the
log or a projection. Every refusal records `{rule, path}` — a bare string is a
defect (`loop_unreadable` / `refuse_refusal_unnamed`).

Closed refusal families (a new refusal name MUST be added to one of these
families and to `tasks/lessons.mjs`):

| Family | Prefix | Where it fires |
|--------|--------|----------------|
| Loop | `loop_*` | corpus/lessons/journal integrity (`loop_unevidenced`, `loop_invented_metric`, `loop_unreadable`, `loop_unmechanized`, `loop_unknown_kind`) |
| Gate | `template_*`, `artifact_*` | generation gates (folds invalid, below depth, unnamed refusal, region/content/state missing, action unreachable, runtime failed) |
| Brief | `brief_*` | brief integrity (empty, too long, unplanned) |
| Text | `text_*` | content integrity (string field, unescaped, unanchored, too long, rich) |
| GUI | `refuse_*` | single-surface integrity (dual GUI, host logic, unreviewed face, TS GUI survival) |
| Edit | `edit_*` | document integrity (`edit_not_document_event`) |
| Projection | `projection_*` | projection integrity (`projection_unsupported`, `projection_dual_authority`) |
| Model | `model_*` | provider/output integrity |

- SR-5.1 A boundary that rejects input MUST refuse with a named rule, never
  silently drop or coerce.
- SR-5.2 A refusal that does not name its rule and path is itself a defect and
  MUST be refused.

## SR-6 — Language ownership (the closed production set)

Haxe owns the GUI and workbench. Rust owns the durable kernel. TypeScript owns
replaceable adapters/web seams. No language enters production without a named
boundary, falsifiable benefit, owner, and gate (VISION-LOCK §2).

- SR-6.1 TypeScript MUST NOT be a second workbench. TS GUI code that duplicates
  Haxe `ui/Shell.hx` is retired by the `single-surface` change; new TS GUI is
  refused (`refuse_dual_gui`) until that retirement is complete.
- SR-6.2 A new dependency or language is a decision adopted red-first with its
  first consumer — a friction removed, never a stack warmed.

## SR-7 — Reward and the learning loop

The generative loop's reward is mechanical (gate results, named refusals) plus
the user's verdict. There is no surrogate reward and no model-evaluates-model
leg (agentic-loop/proposal.md; GENERATIVE-LOOP.md).

- SR-7.1 Every generation and every verdict is journaled in `tasks/corpus/`
  with its reward: gate result, named refusals (`{rule, path}`), and the user's
  verdict (`accepted | refused | pending`).
- SR-7.2 `pending` verdict is a defect to be closed, not a steady state. A
  generation whose verdict stays `pending` across two sessions is flagged by
  the lessons delta.
- SR-7.3 A lesson is a red-first diff to the named mechanism
  (`prompt | gate | spec-requirement | refusal-rule | brief`) — never prose, never a
  `proposed` verdict that never lands.
- SR-7.4 Planning is evidence-driven: `tasks/state.json` `next[]` is proposed
  from the lessons delta (worst refusal class, worst `NOT PROVEN` item, worst
  gate trend), not from session taste.

## SR-8 — Constructive data modeling (positive space)

Invalid states are unrepresentable by construction. Parse unstructured inputs
at boundaries into verified-by-construction objects; downstream code assumes
structural correctness (CLAUDE.md §4; `DOCS/CONSTRUCTIVE_MODELING.md`).

- SR-8.1 Types represent only valid states. A function that carries a boolean
  flag where a typed variant would do is a defect.
- SR-8.2 `any` is a defect. `as` is a defect outside a parser boundary.
- SR-8.3 Integer-only coordinates, duration offsets, and similar invariants are
  tracked statically as compile-time obligations, not runtime throws.

## SR-9 — Gates print what they do not prove

A gate that only passes because a sentence exists is a defective gate. Every
gate prints `NOT PROVEN` beside its green line. A green gate beside an honest
`NOT PROVEN` is worth more than a green gate that implies more than it tested
(CLAUDE.md §5).

- SR-9.1 A gate MUST be a script that exits non-zero. A prose claim is not a
  gate.
- SR-9.2 A visual gate is NEVER self-certified (Face Law §9). The agent serves
  the surface and states the mechanical facts; the user judges the face.

---

## Traceability

| Rule | Source |
|------|--------|
| SR-1 | VISION-LOCK "append-only document is the source of truth"; CLAUDE.md §3 |
| SR-2 | Research: two-IR defect (`Ir.hx` vs `binding.ts`); `Emit.hx` orphaned |
| SR-3 | VISION-LOCK pipeline order; research: model=generation-time, fold=runtime |
| SR-4 | VISION-LOCK "Haxe is the first generated application projection" |
| SR-5 | `tasks/lessons.mjs` refusal families; `tasks/corpus/journal.mjs` schema |
| SR-6 | VISION-LOCK §2 bounded production set |
| SR-7 | `openspec/changes/agentic-loop/proposal.md`; GENERATIVE-LOOP.md |
| SR-8 | CLAUDE.md §4; `DOCS/CONSTRUCTIVE_MODELING.md` |
| SR-9 | CLAUDE.md §5 gates; §9 Face Law |

## NOT PROVEN

- That these rules are complete — new invariants discovered through the
  generative loop's lesson delta are added as red-first diffs to this file.
- That the two-IR defect (SR-2.3) is closed — the `ir-optimization` change
  produces the `State → App` converter; until then it is load-bearing as
  documented.
- That "Haxe is the first projection" (SR-4.1) holds for generated apps —
  today only a counter test fixture (`projectCounter`) and a game renderer
  exist; per-application Haxe projection is NOT BUILT.
- That the user verdict (SR-7.2) is mechanically enforceable before the
  `agentic-loop` dogfood rollout lands — today it is a discipline rule, not a
  gate.
