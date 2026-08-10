# Constitution — load-bearing decisions (2026-08-11)

> This document is the answer to "what are we building, in what language, and who
> is allowed to touch what." Every session reads it first. It is the ordering law
> for all three contexts (this repo, the Haxe sibling, any agent session).
>
> It does **not** replace `PRODUCT.md` (the v1 product spec) or `VISION.md` (the
> horizon). It sits *above* them: it names the language boundaries, the tool
> roles, the folder barriers, and the production-chain metaphor that keep the
> build from sprawling. Where it contradicts a prior doc on *those specific
> questions*, this doc wins; everything else keeps its prior law (CLAUDE.md,
> VISION-LOCK, PRODUCT.md).

Decisions below emerged from a structured grilling (2026-08-11). Each is stated
so it can be falsified. `NOT PROVEN` marks what still needs evidence.

---

## 1. What Valoric is

**Valoric is an ecosystem and economy of tools built around Haxe.**

Concretely: a generative app factory. A person describes the one-time app they
need (the way they'd search the web hoping someone already built it), and the
factory generates it. The factory is the moat. Individual generated apps are
**disposable**; the factory **compounds** — each generation improves the IR
vocabulary, the emitters, the refusal rules, and the corpus, so the 100th app is
cheaper and better than the 1st (CLAUDE.md §15 generative loop, made a business).

**The metaphor: Factorio / Civilization VI.** Build the *production chain* (the
tech tree, the tool economy), not the widgets. Each car-part is a tool; the
economy gets more valuable as the tools connect.

---

## 2. The three modes — one platform, not three products

A person relates to the factory three ways:

| Mode | What happens | Lifecycle |
|---|---|---|
| **Generate** (greenfield) | Mint an app from a brief. | Disposable. |
| **Import** (brownfield) | Parse an existing codebase in; keep working on it. | Ongoing. |
| **Functionalities** | Verbs over the document (motion, layout, wire, …). | Reusable. |

Generate and import-brownfield are **two products sharing one platform**. The
proof: brownfield apps legitimately end up *hybrid* (JS + Haxe) — import allows
what pure-IR generate refuses. Both consume the same kernel + IR + factory; they
differ in document-model rules and lifecycle, not in core.

---

## 3. Language set — closed production core, open tooling periphery

The production set is **bounded by ownership, not fashion** (CLAUDE.md §2). A
language enters production only with a named boundary, falsifiable benefit,
owner, and gate. This set has earned its way in:

| Language | Owns | Why |
|---|---|---|
| **Haxe** | GUI face, IR, emitters, workbench. **The language of choice.** | Functional, cross-target, "outships itself" on fidelity. The productive core. |
| **Rust** | Durable kernel — fold, validate, replay, merge, persist. | One trusted fold. Compiles to WASM. |
| **TypeScript** | Adapters, factory orchestration, MCP transport, web seam. | Replaceable integration layer. **NOT the product face.** |

### Targets (codex *emits to* these — they are NOT production languages)

Swift, React, Svelte, Vue, Flutter. "Would Apple accept it?" is a **quality
gate on the Swift emitter** (codex), not a reason to add Swift to the production
set. A new target is a codex-only change; it must not rewrite the IR.

### Tooling inputs (feed the factory — never ship)

Lean4, LangChain, LangGraph, MoonBit, Nim, Gleam, Elixir, Ruby, Lua. Live in
`research/` or `mcp/`. Adopted red-first with a named consumer. No runtime
dependency, no document-model claim. See §4 for Lean4's specific role.

---

## 4. Lean4 — fuel and engine of generation (Curry-Howard)

Lean4 **never ships.** It lives in `lean-spec/` and is used the way the classic
extraction examples use a proof assistant: the spec is a type, the proof is a
program, the program is the proof the spec holds.

| Role | What Lean4 does |
|---|---|
| **Specifies** | The IR grammar + document invariants (the propositions) — e.g. "no dangling references," `fold(shuffle(events)) == fold(events)`. |
| **Proves** | Core transforms (fold, coalesce, emit) preserve those invariants. |
| **Extracts to** | Haxe IR primitives + verified fold/emit kernels, landing in `ir/` and `codex/`. |

**Trust chain:** Lean4 proof → small extraction kernel → `ir/` → everything
downstream. The extraction kernel is the only thing that must be trusted; it is
small enough to audit (CLAUDE.md §4: "proof checking = type checking"). Studio,
codex targets, phases — all consume extracted artifacts and never call Lean4 at
runtime.

This is the Lean model operationalized: the naive spec *is* the specification;
the factory optimizes + proves; the human owns the intent.

---

## 5. Car-parts = the Factorio tech tree

The existing car-parts plan (ARCHITECTURE.md / T57) **is** the production chain.
It is not trashed; it is named as infrastructure:

```
ir/primitives (ore) → studio/canvas (assembly) → codex/emit (smelter) → phases/mcp (automation)
```

- **ir/** — typed primitive vocabulary + the Lean4-specified grammar. The ore.
- **lean-spec/** — Lean4 spec + extraction of the IR grammar and verified kernels.
- **studio/** — the product face (Haxe). Canvas, intent-mapping, live preview. The meal.
- **codex/** — code-output contract; per-target emitters (Swift, React, …). The smelter.
- **phases/** — methodology (Discover→Design→Emit→Migrate).
- **mcp/** — agent/orchestration layer (LangChain/LangGraph live here).
- **kernel/** — Rust fold. The anchor.

Each car-part is one folder, one owner, one typed interface, one test surface.
Each is a tool in the economy; the economy compounds as tools connect.

---

## 6. Folder-level barriers — the overreach protection

Every car-part folder carries a `README.md` with four lines:

```
OWNS:      <what this folder is the single authority for>
REFUSES:   <what it will not do — the named refusal boundary>
INTERFACE: <the one way neighbors talk to it>
DONE-LIST: <what is mechanically proven done, with the gate command>
```

**An agent reads the folder's README before writing a byte.** Overreach becomes a
readable violation, not a judgment call. This is CLAUDE.md §0 (path &
shared-source verification) and §11 (operating character) made mechanical.

The agent that finishes work commits it (§7). The agent that hits a `REFUSES`
line stops, names the refusal, and does not touch the bytes.

---

## 7. Build order

1. `ir/primitives` — ✅ DONE (the vocabulary foundation).
2. `lean-spec/` — Lean4 spec + extraction of the IR grammar and verified kernels.
3. `studio/canvas` — the thinnest Haxe surface that renders an IR doc as rectangles.
4. `codex/emit` — one emitter (Swift) proving the code-output contract.
5. `phases/` + `mcp/` — methodology + agent interface, built last (they automate
   what 1–4 prove by hand).

Each step: one car-part, one interface, one gate, one commit. No step builds
more than its part owns. The monorepo-vs-sibling decision (ARCHITECTURE.md §7)
gates where Haxe lands; the decomposition is identical either way.

---

## 8. NOT PROVEN (honest boundary — not mine to self-certify)

- Haxe→native fidelity hits the Apple/Swift acceptance bar. Testable: Swift
  emitter output vs. a native reference, judged by a person.
- The Lean4 extraction kernel is small enough to audit independently.
- Brownfield import can faithfully represent arbitrary JS in the IR.
- The factory compounds measurably (100th generation cheaper/better than 1st).
- The face passes Face Law (CLAUDE.md §9) — a working journey behind a generic
  face is an unshipped journey. USER gate.
