# Haxe Unification — cohort record (1.1 → 1.4)

2026-08-08 → 2026-08-09, sibling `valoric-typescript`. The cohort's slice of the
one-product unification: prove the Haxe authority tree is feasible to unify with,
then lock the ownership map and the history-preservation rule on disk. 1.5
remains open.

## 1.1 Feasibility inventory (verified)

The Haxe authority (`~/Desktop/valoric`, pinned as `sibling/valoric` at `a9865f2`
— valoric's pushed `origin/main`) was inventoried: GUI entry (`ui/Main.hx`), shell
(`ui/Shell.hx`), native host (`mac/run.sh`, `mac/Host.m`), resources, tokens,
kernel seams, build command (`./v`), current gates. Gate: file-existence probe,
exit 0.

## 1.2 Ownership map + preserved history (verified)

`specs/product/spec.md` carries the source-to-destination map and the history rule.
Each subsystem names where it lives today, where it lands, who owns it, and the
gate that proves it.

| Subsystem | Source (today) | Destination | Owner | Gate |
|---|---|---|---|---|
| Haxe GUI | `sibling/valoric/ui/` | `gui/` | GUI layer | `sibling/valoric/mac/verify_mac.sh` |
| Native host | `sibling/valoric/mac/{run.sh,Host.m}` | `gui/mac/` | GUI layer | `verify_mac.sh` (shipped artifact) |
| Rust kernel | `core/` | `core/` | Kernel layer | `cargo test -p valoric-core` + clippy |
| TypeScript adapters | `ts/` | `ts/` | Adapters layer | `pnpm check` |
| Inertia output | kernel + adapter emit | `dist/` | Kernel + Adapters | determinism fingerprint (native == wasm32) |

History preservation: the Haxe GUI enters the unified repo by **subtree merge from
the pinned `sibling/valoric` snapshot** — the gitlink IS the source commit; any
file moved without history records its source commit in the migration packet. The
live `~/Desktop/valoric` remains the authority until the native slice (1.3) is
proven. Gates now probe a versioned snapshot; a fresh clone of `valoric-typescript`
carries the working parts.

## Already complete in the authority (nothing to copy)

The full factory lives in `~/Desktop/valoric`: the law (CLAUDE.md), FACTORY.md,
DECISIONS.md, 49 openspec changes, the swarm, the 112-leg gate, the night loop.
This repo's job is the surface + the migration, never a second factory.

## Open

- **1.5** Direct-creation benchmark + user review packet.
- **Direction question (user-held, 2026-08-09):** the user raised whether the common
  shareable core should be Haxe rather than the T13 Rust/TS split. Open, not decided;
  closes only by user promotion. Recorded so the next session reads it from disk,
  never re-derives it.

## 1.3 LOCK — the first native vertical slice (2026-08-09)

Locked by the user's directive: this session locks the spec; a NEW session
implements. The topology lock (`9b841d4`) is committed: Haxe workbench authors
GUI + design system; this repo is the one-product home; `sibling/valoric`
(`a9865f2`) is the pin gates probe. Plan file:
`~/.claude/plans/tranquil-scribbling-stardust.md` (full design + verification).

**The claim 1.3 proves:** the Haxe face (compiled from the pin, read-only)
opens the shared document — Rust-folded event bytes — renders the counter
component, accepts one typed edit, and refuses an invalid edit before any
version appends.

**The bind:** both hosts fold the same canonical event bytes (Rust WASM) and
the same stable paths (`counter:*`). A pure TS projection decodes the folded
state into App bytes byte-identical to the pin's own `counter.json` (325 bytes,
no trailing newline), so the pin's golden frame gate applies to our bytes
unchanged.

**New files (all in this repo; the pin is never written):**

| Path | Purpose |
|---|---|
| `ts/adapters/haxe/fixtures/counter-log.ndjson` | canonical stream: 5 `set` events (w:"import", t:1..5) on `counter:count {init,ty,value}` / `counter:cnt {kind:2,pos:0}` / `counter:inc {act:1,kind:4,label:1,pos:16}` / `counter:col {dir:1,gap:1,kids:2}` / `counter:edge {dst:0,fn:1,slot:1,src:0}` — button kind is **4**, not 3: the grammar's clock rule claims `kind==3` on any path (`duplicate_clock`), so 3 would refuse at the fold boundary (implementation red, 2026-08-09) |
| `ts/adapters/haxe/project.ts` | `projectCounter(state): string` — pure decoder; ids from path segments; closed code table; refuses `projection:missing_node <path>` / `projection:kids_mismatch`; emits exact golden key order, `content` = `String(value)`, `v:0` |
| `ts/test-haxe-slice.ts` | node leg: fold → 5 stable paths; `canonicalizeLog(log)===log`; `validateState===null`; `projectCounter(state) === counter.json` bytes (core claim) then write `scratch/gate/counter-app.json`; `LogEngine.append` value 1 → `value===1`; float 2.5 → throws `/integer or null/`, `len()===0` |
| `tests/haxe/ProveSlice.hx` | face leg — mirrors `sibling/valoric/ui/tests/Golden.hx` sections, `doc()` reads `haxe.Resource.getString("shared")`; then `--- slice edits ---`: `press inc: ok value=1`, `step incr: versions=1`, `press cnt: refused <render>`, `versions after refusal: 0` |
| `verify_haxe_slice.sh` | gate at repo root: pkg guard (`wasm-pack build core --target nodejs --out-dir pkg` if `core/pkg/valoric_core.js` missing); leg A = `node --experimental-strip-types --test ts/test-haxe-slice.ts`; leg B = `haxe --resource sibling/valoric/{ds/tokens.json@tokens, kernel/tests/golden/counter.json@counter, kernel/corpus/clock.json@clock, kernel/corpus/menu.json@menu} --resource scratch/gate/counter-app.json@shared -cp sibling/valoric -cp tests/haxe --main ProveSlice --interp` (classpath root is the pin root — its packages are `kernel.ir.*`/`ui.*`/`ds.*`; the per-subsystem roots in the original lock were an implementation red, corrected 2026-08-09); cut frame sections (`sed '/^--- slice edits ---$/,$d'`) and `diff` vs `sibling/valoric/ui/tests/golden/frame.txt`; grep the 4 contract lines |

**Refusal proof (pre-append, both seams):** face — press on text node `cnt`
→ `SRefusal` (G2Graph "only buttons press"), `versions after refusal: 0`;
Rust — `LogEngine.append` of `{value: 2.5}` → `Floats are rejected`,
`len() === 0`. (The append path's message is the JSON parser's own
`parse_number` refusal — `canonical.rs` — not the field-level `must be an
integer or null`; implementation red corrected the spec, 2026-08-09.)

**Red-first:** the amended 1.3 verify line (`tasks.md`) fails now —
`verify_haxe_slice.sh` does not exist. The new session builds the five files,
then the same line exits 0.

**Untouched:** `core/` (zero Rust), the pin (read/compile only),
`ds/tokens.json` (consumed by reference).

**Known gaps (1.4+, flagged not resolved):** `counter:` is grammar-open today;
`theme.rs` document-theme tokens vs `ds/tokens.json` surface tokens diverge.

## 1.4 LOCK — the command and locator contract (2026-08-09)

**The claim 1.4 proves:** one command registry across native and web seams —
the pin's pure `Shell.table(BNone)` (42 rows, headless under --interp) and the
TypeScript mirror are read as one list; the ⌘K doorway is the `Commands` row;
the stable component paths and relationship edges of the shared document read
byte-identically in both seams; unknown commands and unknown paths refuse by
name, before dispatch or append.

**The bind:** the registry is data. The pin's table — pages, Reset/Undo/Redo,
devices (from `ds/tokens.json`), viewport acts, six align acts, Insert, the
eight placeable kinds, Golem, Commands, History, Publish, the five emit stacks —
is mirrored in `commands.json`, and the gate diffs the face leg's print against
the web leg's print byte-identical. The shared document is the same counter app
from 1.3, so locator and edges read off the same bytes on both seams.

**New files (all in this repo; the pin is never written):**

| Path | Purpose |
|---|---|
| `tests/haxe/ProveCommands.hx` | face leg — prints `Shell.table(BNone)` rows (name\|key\|menu), the doorway line, `Project.order` stable paths (id\|word via `Say.kind`), edge lines (`Ir.fnName`/`Ir.slotName`, the pin's own JSON form), and the refusal: an off-table command is not on the table, and a fresh doc has `versions after refused command: 0` |
| `ts/adapters/haxe/commands.json` | the registry as data — 42 rows mirroring the pin's table, proven byte-identical by the gate |
| `ts/adapters/haxe/commands.ts` | web seam — `registryLines` / `parseApp` / `resolveCommand` (`command:unknown`) / `locate` (`locator:unknown`) / `locatorLines` / `edgeLines` / `contractLines`; the section printers reproduce the face leg's prints exactly |
| `ts/test-command-contract.ts` | web leg — ⌘K doorway, named refusals (unknown command before dispatch; unknown path), and writes `scratch/gate/commands-web.out` + `counter-app.json` so the gate is self-contained |
| `verify_command_contract.sh` | gate at repo root — leg A node test; leg B `haxe --interp`; cuts the face out's registry→refusals sections (`sed` + `grep -v '^--- '`) and diffs vs `commands-web.out`; greps the three face contract lines |

**Refusal proof (named, pre-append, both seams):** face — `Nonsense` is not on
the table, and `versions after refused command: 0`. Web —
`resolveCommand("Nonsense")` throws `Nonsense: command:unknown` and dispatch is
never reached; `locate("nope")` throws `nope: locator:unknown`. (Implementation
red: the pin's `Shell.act` is module-private, so the face leg cannot dispatch
headless; table membership is the same decision act()'s switch makes, and it is
the pin's own headless pattern — TestShell's `named()`.)

**Red-first:** the 1.4 verify line as written was already green — both grep
strings exist in `DOCS/VISION-LOCK.md` (since 214d4a9) — a defective gate per
CLAUDE.md §5, so the line was amended to add `&& pnpm check && bash
verify_command_contract.sh`, red until the harness existed (1.3's precedent).
The amended line now exits 0; the 1.3 gate and `pnpm check` stay green.

**Untouched:** `core/` (zero Rust), the pin (read/compile only), every 1.3 file.

**Known gaps (1.5+, flagged not resolved):** the row set is pinned to
`Shell.table(BNone)` under --interp — a pin advance (new stack, device, or kind)
goes red at the seam diff deliberately, and the mirror is re-advanced with it. A
CLI binary is NOT BUILT: the registry's name column is the CLI vocabulary, and
`commands.json` is the machine-readable contract any CLI reads.
