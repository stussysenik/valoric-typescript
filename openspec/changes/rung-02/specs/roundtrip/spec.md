# Spec: rung-02 interactive round trip

The falsifiable claim: **a click in the running emitted app is an event on
the document — journaled through the same typed surface, folded into the
same state, undone by the same undo, replayed by the same reload.** The
emitted app holds no shadow document.

## 1. The counter-card document

GIVEN a blank log, WHEN a person wires a counter card (a `button` node, a
state node carrying `count`, and a display whose value is an expression ref
over `count`) using the wire verb's typed surface, THEN the folded state
passes the grammar gate and the wire reads as `wire:<button>-><count>` with
`active: 1`.

- A wire is document data: `wire:<from>-><to>` with `active` — the typed
  connect op, undoable across the DAG (`ts/wiring/index.ts` law, unchanged).
- The display expression is a pinned `expr` node over the `count` field —
  no new grammar.

## 2. The interactive runtime

GIVEN the emitted app running in a browser, WHEN a person clicks the wired
button, THEN the runtime journals one typed event (the click's effect on the
document — `count` + 1 through the expression's pinned arithmetic) through
the same `append` path a point-verb edit uses, gated before append.

- The runtime reads the document by folding the same log it appends to —
  one store, one fold, one readback. No `useState` shadow.
- A click on a node with no active wire journals nothing and names the
  refusal (`rung02_unwired_click`), zero bytes.
- Undo: one undo restores the pre-click state; the undo is itself a journaled
  `w:"human"` write (removal law, unchanged).
- Reload: the log replays byte-identically; the boot is clean (T23 rule —
  a refused replay never kills the boot).

## 3. The emit extension

GIVEN a state carrying an active wire whose target is a button, WHEN
`emitReactFiles` runs, THEN the emitted button carries a click binding backed
by the rung's runtime module, and the emitted file names its runtime import
deterministically.

- Emit stays deterministic: identical state → identical bytes.
- The runtime module is one file per rung app (`apps/rung-02/runtime.ts`),
  not a second document model.

## 4. The round trip (the gate)

1. Document folds grammar-valid.
2. Emit is deterministic.
3. Simulated clicks (node leg) journal events; folded state agrees with the
   runtime readback.
4. Undo replays to the pre-click state.
5. Reload replays byte-identically.
6. A click on an unwired node refuses by name, zero bytes.

## 5. Refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| Click on a node with no active wire | `rung02_unwired_click` |
| Wire from a node to itself | `self_wire` (graph law, unchanged) |
| Wire to a missing node | `orphan_wire` (graph law, unchanged) |
| Any motion/clock construct in the doc | `rung02_static` — rung 03 |
| Unregistered emit target | `unregistered_source` (registry law) |

A refused act appends zero bytes and names the construct.
