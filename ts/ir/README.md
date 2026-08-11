# ts/ir/ — the IR primitive vocabulary (car-part: ir)

OWNS:
The spec language / intermediate representation. Authority files:
`primitives.ts` — the pure data shapes and constructive enumerations: `Ty`,
`Dir`, `SpaceRank`, `Cols`, `Role`, `FnName`, `SlotName`, `Style`, `Cell`,
`ActionData`, `NodeKind` (NStack/NText/NButton/NInput/NEach/NImg/NGrid/NScreen),
`ChildEntry`, `Node`, `EdgeData`, `App`; constants `KINDS`, `TYS`, `SPACE_RANKS`,
`COLS_VALUES`, `ROLES`, `FNS`, `SLOTS`, `DIRS`. `toApp.ts` — the State→App bridge
(`toApp`: the running flat `State = Record<string,Record<string,number>>` to the
canonical typed `App`), pure/deterministic/refused, re-exports all primitive
types. `render-state.ts` — `renderState(app)`, the App→State inverse (`toApp` and
`renderState` are mutual inverses over the canonical subset). `text-form.ts` —
the human-editable text form: `parse`/`print` (App↔Text), `roundTrip`, `demoText`,
`TextRefusal`. `refusal-rules.ts` — `REFUSAL_RULES`, the closed set of rule names
the projection pipeline may emit.

REFUSES:
- `primitives.ts` performs NO transform or conversion — "Data here; logic
  elsewhere"; transforms live only in consumers (`toApp`, `renderState`, emitters).
- Unstructured inputs are parsed at the boundary (`toApp`); once parsed, downstream
  parts assume structural correctness.
- `toApp` refuses (returns a `RefusalError`, never throws) when State encodes a kind
  outside the canonical set (`projection_unknown_kind`) or a code outside its table
  (`projection:unknown_code`); render-time paths (`meta/`, `motion:`, `layout:`,
  non-clock `expr/`) are skipped, not refused, so the converter stays total.
- `validateBrief` refuses any rule name not in `REFUSAL_RULES`
  (`brief_unknown_refusal`).
- The editor text form returns a refusal `{rule:'editor_parse', path:<line>}`,
  never a crash, on a malformed line.

INTERFACE:
Consumers import, by purpose:
- Types & vocabulary: `import type { App, Node, NodeKind, Cell, ChildEntry,
  EdgeData, ... } from './ir/primitives.ts'` (or the re-export in `toApp.ts`);
  constants `KINDS/TYS/SPACE_RANKS/COLS_VALUES/ROLES/FNS/SLOTS/DIRS`.
- Flat→canonical: `import { toApp } from './ir/toApp.ts'`.
- Canonical→flat: `import { renderState } from './ir/render-state.ts'`.
- Text form: `import { parse, print, roundTrip, demoText, type TextRefusal }
  from './ir/text-form.ts'`.
- Rule names: `import { REFUSAL_RULES } from './ir/refusal-rules.ts'`.
Live consumers include `ts/index.ts`, the adapters
(`adapters/{react,svelte,vue,flutter,haxe}`), `editor/editor.ts`,
`editor/tokenize.ts`, `editor/app-to-ops.ts`, `golem/brief.ts`, `showcase/reward.ts`.

DONE-LIST:
There is **NO dedicated test file inside `ts/ir/`**. The folder is verified indirectly:
- `node --experimental-strip-types --test ts/test-svelte-vue.ts` proves the IR-4
  round-trip law (`toApp` / emit→re-import preserves the canonical `App`) and the
  `renderState` seam — the closest gate to a unit test of `toApp` + `renderState`.
- `ts/adapters/react/roundtrip.ts` exercises `toApp` over real-page import.
- `pnpm typecheck` (`tsc --noEmit`) enforces the constructive type boundaries.
- `NOT PROVEN`: `text-form.ts`'s `roundTrip` and `renderState` have no direct unit
  test invocation in the tree — coverage of them is limited to the indirect gates
  above. A direct unit test of `toApp`/`renderState` is the gap to fill.
