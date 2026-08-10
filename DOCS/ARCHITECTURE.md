# Architecture — The Car-Parts Decomposition

> **Falsifiable claim:** every system in this product is an independent car-part with a typed interface, composed in exactly one place, and no part owns work that belongs to another. If a change in one part forces a rewrite of another part's internals (not its interface), the decomposition has failed.

Source: the "Rosen ideas" conversation (`/Users/s3nik/Desktop/notion-haxe`, transcript
`1814de72-…jsonl`, 2026-08-10), cross-read against `DOCS/VISION-LOCK.md`, `DOCS/FACTORY.md`,
and the `haxe-unification` / `workbench-product-slice` / `representation-workbench` /
`haxe-frontend-web-ios` openspecs. Dated claims are dated; everything here is re-testable.

---

## 1. The root insight (why this decomposition exists)

**"UI is just rectangles."** Every rendering engine — Flutter's widget tree, SwiftUI, the
DOM box model, Haxe's own canvas — bottoms out as composable rectangles with properties:
size, position, content, behavior. If a surface lets a user specify those primitives and
compose them, it can describe any UI. The hard part is **not** the drawing. The hard part
is **intent-to-primitive mapping**: turning a person's intent ("a counter with a button")
into the right rectangle tree. That is a design problem, not a compiler problem, and it is
the thing that decides whether the product feels like a toy or a tool.

**The corollary for structure:** the drawing code, the intent-mapping code, the
code-output code, and the procedure code are four different jobs. When they live in one
file, one folder, or one language "because it's convenient," the result is a monolith that
cannot be tested, replaced, or understood piece by piece. The car-parts decomposition
separates them so each can be built, verified, and swapped independently.

---

## 2. The car-parts (five parts + the kernel)

Each part is one folder, one owner, one typed interface, one test surface. A part talks
to its neighbors **only** through its interface — never by reaching into another part's
internals.

| Part | Job | Language | Talks to |
|---|---|---|---|
| **kernel/** | The durable document. Fold, validation, replay, merge, persistence, deterministic runtime. The only thing that must be trusted. | Rust → WASM | everything (via `fold(events)` + projection) |
| **ir/** | The intermediate representation. Primitive vocabulary (rectangle, text, image, stack, behavior), composition rules, target emitters. SPEC LANGUAGE — pure data + pure functions, no rendering, no platform code. | Haxe (the Lean-level IR) | studio, codex, phases |
| **studio/** | The visual surface — the "meal" a person sees. Canvas (draw/compose), intent (user actions → IR primitives), preview (live projection of generated code). THE PRODUCT FACE. | Haxe | ir, codex, kernel |
| **codex/** | The code-output contract. What "idiomatic per target" means, per-target formatting rules. What an engineer reads and trusts. THE CREDIBILITY GATE. | Haxe (emitters) + TS (adapter formatters) | ir, studio |
| **phases/** | The methodology. Discover → Design → Emit → Migrate. The repeatable procedure that makes this a system, not a one-off tool. | Haxe (spec) + TS (harness) | ir, codex, studio |
| **mcp/** | The agent interface. AI tutorial + migration driver. Reads the standards, drives the phases. | TS | phases, ir |

### The kernel is the anchor
The Rust kernel already does this right: it exposes `fold(events)` + projection, and every
surface (Haxe, TS, web, native) reads the same folded state. The other five parts must
mirror that discipline — each exposes one clean interface and trusts nothing it did not
parse.

---

## 3. The interfaces (the Lego sockets)

A part is only as good as its interface. These are the contracts that let parts snap
together and be swapped:

```
studio  ──render(doc: IRDocument)──▶  ir
studio  ──emit(doc, target)────────▶  codex
codex   ──formatted(target): str──▶  studio.preview      (live code projection)
ir      ──fold(events): State──────▶  kernel              (the one trusted fold)
kernel  ──project(State): IRDoc───▶  studio               (the shared document)
phases  ──orchestrate──────────────▶  ir → codex → studio
mcp     ──drive(phases)───────────▶  phases
```

**The rule:** if changing the emitter (codex) requires touching the canvas (studio), the
interface is wrong — fix the interface, not the parts. A target change (add Swift, drop
Vue) is a codex-only change. A new interaction gesture is a studio-only change. That is
what "scales to 10B" actually means: each part grows independently.

---

## 4. How this maps onto THIS repo (what exists, what moves, what's new)

### What already exists and fits
- **kernel/** → `core/` (Rust). Already a clean car-part: fold, project, validate, refuse.
  Compiles to WASM. This is the anchor; do not bloat it.
- **ir/** → partially exists. `ts/ir/`, `ts/ir/grammar`, the event log, the document model.
  These are the IR's *kernel-side*. The Haxe-readable projection (the "Haxe IR") is
  `NOT BUILT` — it is the next car-part to build.
- **studio/** → exists as the TS GUI (`apps/`, `ts/workspace`, `ts/canvas`, `ts/design`).
  This is the "lots of javascript" problem: the TS layer is doing GUI work that belongs to
  Haxe. See §5.
- **codex/** → partially exists. `ts/adapters/` (React, Svelte, Vue emitters) are codex
  formatters. They are in the wrong layer (TS instead of Haxe) but the *shape* is right.
- **phases/** → exists as the openspec machinery (`openspec/changes/*`, the four roles,
  the gates). The *procedure* is codified; the *automation* of it is `NOT BUILT`.
- **mcp/** → `NOT BUILT`. No agent-facing API yet.

### What moves
- **GUI ownership moves TS → Haxe.** The TS GUI (`apps/`, `ts/workspace`, `ts/canvas`,
  `ts/design`, `ts/launch`) is archived (see §6) and rebuilt as `studio/` in Haxe. TS
  shrinks to its real job: adapters, codex formatters, mcp transport, web host. This is
  the resolution to "lots of javascript."
- **codex emitters move TS → Haxe.** The per-target emitters live in Haxe (the IR is
  Haxe); TS keeps only the thin adapter seams that bridge a generated app to a host.

### What's new
- **ir/primitives** — the typed primitive vocabulary (rectangle, text, image, stack,
  behavior) as pure data shapes. This is the foundation everything else builds on. FIRST.
- **studio/** — the Haxe visual surface. The "meal."
- **mcp/** — the agent interface.

---

## 5. The "lots of javascript" resolution

The symptom: TS owns the GUI face, the emitters, the adapters, and the web host. That is
four car-parts in one language, so the parts can't be tested or swapped independently.

The fix is not "delete JavaScript." The fix is **right-language, right-layer**:

| Job | Right language | Why |
|---|---|---|
| GUI face (studio) | Haxe | Haxe IS the GUI direction (VISION-LOCK). One language for the surface, the IR, and the projection. |
| IR + emitters (ir, codex) | Haxe | The IR is Haxe-readable by law. Emitters are pure functions over IR → Haxe is the natural home. |
| Adapters, host seams, mcp transport | TS | TS owns replaceable adapters (VISION-LOCK). Thin bridges, not the product face. |
| Durable kernel | Rust | One trusted fold. Never anything else. |

After the move: TS is a thin adapter layer (hundreds of LOC, not thousands), Haxe owns
the product face and the IR, Rust owns the kernel. Each part is independently buildable,
testable, and replaceable. That is the car-parts thesis made real.

---

## 6. The archive, not the delete

The TS GUI is real working code that ships to a URL today. It is not deleted. It is
**archived**: moved to `archive/ts-gui/` with a one-line README naming what it was, when,
and why it was superseded. Git keeps every version; the archive lets any session load a
prior version. The active surface becomes Haxe. The archive is read-only evidence, not a
competing product.

---

## 7. The one decision that makes headspace clear or not

**Where does the Haxe GUI live?** The decomposition above is identical either way — the
car-parts, interfaces, and jobs are the same. Only the git boundary moves.

| Option | Haxe GUI lives in | Build boundary | Headspace cost |
|---|---|---|---|
| **A. Monorepo** | this repo (`studio/`, `ir/`, `codex/` in-tree) | one `verify.sh` | lowest — one tree, one gate, one commit train. TS GUI archived in-tree. |
| **B. Sibling** | `~/Desktop/valoric` (current law) | cross-repo pin + read-only projection | higher — two trees, two gates, a pin that must be re-advanced. The "active workbench" is a different checkout than the product. |

The Rosen ideas conversation built the scaffold in a *third* place
(`/Users/s3nik/Desktop/notion-haxe/haxe-visual/`) — which proves the current split is
already producing drift. Three trees for one product is the failure mode VISION-LOCK
warns against ("no second document model").

**Recommendation: Option A (monorepo).** The car-parts are the units, not the repos. One
product, one tree, one gate. The Haxe parts migrate in, the TS GUI archives in-place, the
kernel stays the anchor. The "understanding how to use Haxe" question (the one you named
as the headspace decision) is best answered *inside* the product tree, against the real
kernel, not in a separate checkout.

---

## 8. The build order (what to build first)

The Rosen ideas conversation got this exactly right: **the primitive vocabulary first.**
Not the visual surface, not the emitter — the data shapes. Once you can print "a rectangle
with these properties" as a typed data structure, every other part is a consumer of it.

1. **`ir/primitives`** — typed shapes for rectangle, text, image, stack, behavior. Pure
   data. A headless gate proves the vocabulary composes and refuses invalid states.
2. **`studio/canvas`** — the thinnest Haxe surface that renders an IR document as real
   rectangles. The "meal" that proves the thesis end-to-end.
3. **`codex/emit`** — one emitter (SwiftUI or React) that turns IR into clean,
   idiomatic code. Proves the code-output contract is real.
4. **`phases/` + `mcp/`** — the methodology and agent interface, built last because
   they automate what the first three prove by hand.

Each step is one car-part, one interface, one gate, one commit. No step builds more than
its part owns.

---

## 9. NOT PROVEN

- That Haxe can express the primitive vocabulary with the same type safety Rust gives the
  kernel. (Testable: write `ir/primitives` in Haxe and gate it.)
- That the Haxe→native projection achieves the Meta native-mastery bar. (Testable: the
  `haxe-frontend-web-ios` gate — build, launch, compare against a native reference.)
- That a builder will accept "describe once, get rectangles" as enough expressiveness.
  (Testable: the six-year-old creation benchmark — a real person completes the value
  event through the surface.)
- That the monorepo migration can be done without losing TS GUI history. (Testable:
  archive in-place, `git log` still resolves every prior version.)

---

## 10. The issue, stated plainly (the answer to "what's the issue?")

The issue is not JavaScript. The issue is **one product spread across three trees with
no single document that says what the car-parts are.** The Rosen conversation has the
right decomposition; this repo has the right kernel and the right law; the `valoric`
sibling has the right language direction. None of them are wrong — they are just not
composed. This document is the composition. The next act is the decision in §7 and the
first car-part in §8.
