# PM-03 dispatch — third-wave routing (2026-08-07)

Adjudication of lane 24's two proven red findings. Each names evidence, the
route, and the ownership note. The manifest was regenerated
(`node tasks/swarm/gen.mjs`; ledgers preserved) and the board gate re-run
(`node tasks/swarm/check-swarm.mjs`): **PASS — 32 lanes, 83 owned paths,
zero overlaps, acyclic deps, every open change has a custodian.**

## 1. FINDING A — validate_state accepts a mutual wire cycle

**Evidence:** lane 24's checkpoint + ownership note (core/tests/adversarial.rs,
red-first proven): `wire:a.x->b.x` + `wire:b.x->a.x` is accepted by
`validate_state` while the eval boundary refuses the same shape
(`EvalError::Cycle`). `self_wire` is refused by name; multi-node cycles are
not. A grammar that accepts a state the evaluator cannot evaluate is an
impossible state made representable (CLAUDE §4/13).

**Route:** lane 24 gains `core/src/grammar.rs` (was unowned per PM-01's
ownership-hole note). The finding's tests already live in lane 24's
`core/tests/adversarial.rs` + `ts/test-convergence.ts`. Fix contract: a
named `wire_cycle` refusal in the wire-graph validation, red-first.

## 2. FINDING B — merge can fold to a grammar-invalid document

**Evidence:** lane 24's checkpoint + ownership note (red-first proven):
machine A wires `box/1.x->box/2.x`, machine B removes `box/1` offline; the
merged log keeps the wire and drops the box, and `fold(merge(A,B))` is
grammar-INVALID (`orphan_wire`). The commit path refuses exactly this state
(isolation law: "deleting a wired box refuses by name"); the merge path
bypasses it.

**Route:** lane 24 gains the merge seam files `core/src/merge.rs`,
`core/src/relay.rs`, `core/src/wasm.rs` (all were unowned). Fix contract:
the merge seams (`merge_events`, `relay_sync`) refuse by name when the
merged fold is grammar-invalid — zero bytes, byte-neutral — matching the
commit path's refusal-before-append law. `server/src/store.rs` (lane 14)
and `server/src/lib.rs` (lane 17) call `merge`/`store.sync`; the server
seam's merge also must not ship a grammar-invalid fold — PM-03 notes the
relay's `relay_sync` binding is the same law the server calls, and the
server sync path is lane 14/17 territory: if the server needs the gate
(not just the core seam), a fresh ownership note is owed from the fix
session — do not assume.

## 3. Ownership notes filed (this wave touched unowned files)

- `tasks/swarm/MANIFEST.md` — the board; PM-03's standing note (second wave
  recommended lane 28 or 26 claim it). Route required editing it.
- `tasks/swarm/gen.mjs` — regeneration run (ledger-preserving after the
  second-wave fix); verified agent-24 (16 sessions) and agent-28 (3)
  intact after regen.

## 4. Not adjudicated (user gates, PROTOCOL §7)

- Lane 18 re-mission (auto-sync contradiction) — user's choice, unchanged.
- T1-T8/T10/T30 promotion, durable/ledger/relay DECIDEs — user's acts.
- Lane 19's media-factory live-writer collision — the lane's own writer
  supersedes; the board gate PASSes.
