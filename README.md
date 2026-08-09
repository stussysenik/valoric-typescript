# Valoric — TypeScript Harness & Generative Loop

One typed document, edited three ways — by pointing at it (Figma), by wiring it (Origami), and by describing motion over it (Framer). A model proposes edits and the type system disposes of them. No export step between the verbs.

**The claim, stated so it can be falsified:** an edit made in any of the three verbs is the same event on the same document, and the other two see it immediately. If a feature needs a bridge, a sync, or an export to make that true, it is not built. (`CLAUDE.md` §1)

---

## Ecosystem Lineage & Cross-Repo Mapping

**One product, three owners.** Valoric is one typed document edited by pointing
(Figma), wiring (Origami), and describing motion (Framer). The parts are split by
ownership, not by repo:

| Part | Where it lives | Owner |
|---|---|---|
| GUI + design system (canonical) | `~/Desktop/valoric` — Haxe workbench, active; pinned here as `sibling/valoric/` | Workbench |
| Document kernel (grammar, event log) | `core/` (Rust → WASM) | Kernel |
| Web seam + adapters | `ts/`, `apps/`, `api/` | Adapters |
| Desktop shell | `src-tauri/` (Tauri) | Surface |

The Haxe workbench is **active, not archived**: it authors the GUI and the design
system (`ds/tokens.json`), and every surface consumes the same tokens — a second
design system is a defect. Gates probe the pinned snapshot `sibling/valoric`, never a
moving path. Prior-art trees (`~/Desktop/ir-experiment`, the Nim attempt) are history,
not platforms.

---

## Key Subsystems & Features

### 1. Generative Quality Depth Gate
Every generated app or template must pass the depth gate specified in [`DOCS/GENERATIVE-LOOP.md`](DOCS/GENERATIVE-LOOP.md):
1. **Grammar-valid fold**: `validateState` returns `null`.
2. **Component count**: Meets `MIN_COMPONENTS` bounds.
3. **Determinism**: Building twice produces byte-identical emitted output.
4. **Responsiveness**: Formatted for 320px, 768px, and 1440px viewports.
5. **Named Refusals**: Every rejection names its rule and path.
6. **Token-Only**: Zero literal hex colors or px sizes outside `DESIGN.md`.

### 2. Breakterapy Catalog Engine
The catalog module in `ts/breakterapy/catalog.ts` provides positive-space validation for commerce items:
- Validates SKUs, variants, prices, sizes, and inventory availability by construction.
- Enforces strict parse-at-boundary semantics (`Parse, Don't Validate`).
- Tested via `npx tsx ts/test-breakterapy-catalog.ts` (4/4 passing).

### 3. Closed Design Tokens (`DESIGN.md`)
Every UI component strictly adheres to the closed design tokens in `DESIGN.md`:
- **12 colors**: `bg`, `surface`, `surface2`, `border`, `borderStrong`, `text`, `textDim`, `textFaint`, `accent`, `accentHover`, `accentPressed`, `danger`.
- **6 type sizes**: display 28, title 20, heading 15, body 13, label 12, caption 11.
- **9 spacing values**: 2, 4, 8, 12, 16, 24, 32, 48, 64.
- **5 radii**: control 2, card 4, panel 6, dialog 8, pill 999.
- **5 motion durations**: instant 0, fast 90, base 150, slow 240, deliberate 360.

---

## Repo Map

| Path | What it is |
|---|---|
| `ts/` | TypeScript (strict). Canvas, editors, history engine, emitters (React, Flutter, Svelte, Vue), breakterapy catalog. |
| `ts/breakterapy/` | Breakterapy catalog domain models and positive-space validation. |
| `core/` | Rust → WASM. Document core, grammar, event log, relay. |
| `apps/` | App ladder (`apps/rung-01` through `apps/rung-25`) — emitted, built, gate-tested. |
| `tasks/` | Factory protocol: sessions, provisioning, stale session sweeper (`stale-sessions.sh`). |
| `.agents/skills/` | 11 agent skills (`factory-session`, `close-rung`, `build-template`, `stripe-*`, etc.). |
| `.agents/rules/` | Factory discipline, generative quality, model agnostic, and valoric harness rules. |
| `DOCS/` | Full knowledge base: decisions, factory, format, execution style, agent reasoning, night loop. |
| `openspec/changes/` | OpenSpec change specifications (`breakterapy-store`, etc.). |

---

## Inner Loop Commands

```sh
pnpm install                     # Install dependencies & arm husky commit-msg hook
pnpm check                       # Run oxlint ts + tsc --noEmit (0 warnings, 0 errors)
npx tsx ts/test.ts               # Core test suite (25/25 passed)
npx tsx ts/test-breakterapy-catalog.ts # Breakterapy catalog test suite (4/4 passed)
bash verify.sh                   # Cumulative integration gate
pnpm dev                         # Vite development server on http://localhost:5175
pnpm tauri                       # Launch Tauri desktop shell
```

---

## The Law & Workflow

`CLAUDE.md` is what must be true. `DOCS/FACTORY.md` is how it gets executed and verified. Every change is an OpenSpec spec first (`openspec/changes/`). Commits follow Conventional Commits and are automatically made upon green gate verification (`DOCS/GIT-PROTOCOL.md`).

