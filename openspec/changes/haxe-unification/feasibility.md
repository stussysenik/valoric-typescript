# Feasibility Inventory — `~/Desktop/valoric` (the Haxe tree)

Status: read of the sibling tree, 2026-08-09. Read-only by law (CLAUDE.md: the
sibling is the kernel authority; this file carries facts across as text, never
as a build dependency). Task 1.1 of `openspec/changes/haxe-unification/`. This
inventory proves the tree's shape and gates, not native/web parity — parity is
task 1.3's falsifier.

## The falsifiable claim

The sibling tree is a complete native workbench — Haxe GUI entry, thin macOS
host, embedded resources, a token seam, a kernel of its own, a closed verb set,
and a cumulative gate — that a migration can name boundaries against without
inventing new infrastructure.

## Haxe GUI entry

- `ui/Main.hx` — entry point. Opens the ledger's document (`KEY = "vlr.doc"`),
  or the empty document when the ledger holds none. Trusts nothing it did not
  parse; every path runs through the kernel's own gates; no fetch sits inside
  the first-render window.
- `ui/Shell.hx` — the picking surface and the command table. The native host's
  menu bar reads this table across the JS boundary; there is no second table in
  `Host.m` (D34/D63 thin-shell law).
- Rest of `ui/`: `Backend`, `Cam`, `Dev`, `Edit`, `HarnessEdit`, `Hist`, `Log`,
  `Project`, `PropKind`, `Snap`, `Tools`, `index.html`, `serve.sh`, plus the
  canvas and editor gates (`verify_canvas.sh`, `verify_editor.sh`) and a
  `tests/` dir (`TestShell` asserts the command table's own derivations).

## Native host

- `mac/Host.m` — Objective-C, Cocoa + WebKit. Owns a window, a web view, and a
  menu bar, and nothing else: no state, no drawing, no command of its own. Logs
  every act or refusal to the unified log under subsystem `com.valoric.app`.
- `mac/run.sh` — builds `bin/Valoric.app` from the tree: compiles the face
  (`haxe --main ui.Main --js bin/canvas.js`) with four embedded resources,
  copies the three face files into `Contents/Resources/{ui,ds,bin}`, clang-
  compiles `Host.m` to a Mach-O executable, and derives `Info.plist` with the
  build number = commit count (no invented version). `--build` stops after
  assembly (what the gate calls); `--log` streams the unified log.
- `mac/verify_mac.sh` — the shipped-artifact gate. Guards itself first (only
  deletes `bin/gate/*`, never the app under review), then proves: clean build
  from an empty `bin/`, a real Mach-O executable, a lintable `Info.plist` with
  the system's keys, bundle resources byte-identical to the tree, self-
  containment (nothing inside the bundle names a path outside it), the menu bar
  derived from the command table (not a second copy), a launch that stays up,
  and a unified-log diagnostic from that launch.

## Resources

Four `--resource` embeds (passed to every compile so `Shell.selfTest` never
reads null):

- `ds/tokens.json@tokens`
- `kernel/tests/golden/counter.json@counter`
- `kernel/corpus/clock.json@clock`
- `kernel/corpus/menu.json@menu`

The bundle also carries three face files, byte-identical to the tree:
`ui/index.html`, `ds/valoric.css`, `bin/canvas.js`.

## Tokens

- `ds/tokens.json` — the single token seam: color ramps (amber, blue, green),
  elevation, focus-ring. The face reads it; the tests read it; the bundle
  carries it. One token source for the whole workbench.

## Kernel seams

The sibling carries a kernel of its own — the authority this repo reads as text:

- `kernel/canonical/` — `JsonValue` + typed variants (object/array/int/bool/
  null/string), `Canonical`.
- `kernel/ir/` — `Ir`, `Lisp`, `Parse`, `Repair`, `Sect`, `Ser`.
- `kernel/events/` — `Event`, `EventKind`, `Events`, `Writer`.
- `kernel/ledger/` — `Ledger` + tests (`TestDag`, `TestFold`, `TestJsParity`,
  `TestPerf`).
- `kernel/eval/` — `Eval`, `Morph`, `Site`, `Web`.
- `kernel/golem/` — `Golem`, `Provider`, `Wire` (the proposer seam), offline
  tape + `run.sh`/`sweep.sh`.
- Plus `corpus/`, `emit/`, `ops/`, `scale/`, `tests/`.

This repo's Rust core (`core/src/lib.rs`: append-only log, pure fold, reversible
ops) is the durable-kernel contract VISION-LOCK assigns. The migration's open
seam is task 1.3: the Haxe surface must open the Rust core's document. Task 1.2
names who owns which path.

## Build command

- `build.hxml` — class paths `ds`, `kernel`, `kernel/tests`.
- `v` — one front door, closed verb set: `board next log web app test lint pin
  gate`. `v app` → `mac/run.sh`; `v web` → `ui/serve.sh`; `v gate` →
  `./verify.sh`; `v test <verb>` → per-area gates.
- `status.sh` — the three-horizon board, derived from `tasks/Readme.hx`, never
  stored.

## Current gates

`verify.sh` is cumulative and `set -e`; each leg has its own `verify_*.sh`:

- layout gate, rundown gate, body lint (`DOCS/lint.sh`)
- face gate (`ds/verify_ds.sh`), ledger gate (`kernel/verify_m10.sh`)
- kernel gate (`kernel/verify_ircore.sh`), emit gate, corpus gate, scale gate,
  range gate, golem gate (fails by absence — a gate cannot be skipped by a
  missing file), morph gate
- canvas gate (`ui/verify_canvas.sh`), editor gate
- ship gate (`sync/verify_ship.sh`), mac gate (`mac/verify_mac.sh`)

The sibling is at 58 commits; `git log --oneline -1` = `a9865f2`.

## What this means for the migration

- The native host is already a thin shell — carry the shape, keep it thin.
- Tokens, resources, and the gate pattern are proven data — copy them by
  reference, not by rewrite.
- The Haxe kernel is the sibling's authority but not VISION-LOCK's durable
  kernel; the migration names the Rust contract as the shared document and
  treats the Haxe kernel as the GUI's reading seam until 1.3 proves the bind.
- The migration must not invent a new gate; each migrated surface keeps the
  sibling gate it already has.

## NOT PROVEN

- Whether the Haxe GUI opens the Rust core's document (task 1.3 proves or
  refuses it).
- Native/web parity on the same folded bytes.
- The Inertia emitter and the six-year-old creation benchmark.
- This inventory is a shape read; it does not certify the sibling's own gates
  as green, and no visual verdict is claimed here.
