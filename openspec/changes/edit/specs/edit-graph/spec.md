# Spec: edit-graph — the node graph full editor (wave 4)

The falsifiable claim (design.md: "Logic page is a node graph … full editor
gates on wave 4"; PRODUCT-FULL §3 wire verb): **the Logic page's graph is an
editor — nodes are added from the palette, wires are drawn pin-to-pin, and
every act journals ordinary document events (a node add is one insert, a
wire draw is one `wire:` op) through the same append path, refused by name
before any append.** The graph stays a projection: positions and wires are
document data, the editor writes it, nothing holds a parallel graph.

## ADDED Requirements

### Requirement: add-a-node from the palette is one insert op

Dragging a node type from the palette onto the graph SHALL journal one
insert op naming the node's path and its initial position (integers, rounded
at the boundary). The folded state SHALL contain the node; undo SHALL remove
it.

#### Scenario: add a node, undo removes it

- GIVEN a graph with one node `root/0`
- WHEN a palette item is dropped at (120, 80)
- THEN the fold holds the new node `root/1` {x:120, y:80}
- AND undo removes it — one op, one undo

### Requirement: wire drawing journals a `wire:` op, pin-to-pin

A wire drawn from pin A (node, field) to pin B (node, field) SHALL journal
one `wire:` op whose endpoints are the two parsed pin references; a pin that
does not parse, a self-wire, or a wire to a non-wire-capable node SHALL
refuse by name before any append. The graph projection
(`ts/workspace/graph.ts` `parseEndpoint`) is the single parser both the
renderer and the editor use — no second endpoint grammar.

#### Scenario: a valid wire folds; a malformed one refuses

- GIVEN nodes `root/0` and `root/1`
- WHEN a wire is drawn `root/0.value → root/1.value`
- THEN the fold holds the `wire:` op with both endpoints
- AND a drop on empty space refuses (`edit_graph_malformed_endpoint`)
- AND zero bytes are appended

## The refusals

| Construct | Refusal |
|---|---|
| A pin reference that does not parse | `edit_graph_malformed_endpoint` |
| A wire drawn to itself | `edit_graph_self_wire` |
| A wire to a non-wire-capable node | `edit_graph_no_wire_slot` |
| An edit that bypasses the append path | `edit_not_document_event` |

## The round trip (the gate)

1. An add-node folds to the inserted node; re-emit renders it.
2. A wire folds with both endpoints; undo removes the wire.
3. Each refusal is enforced by name and byte-neutral.
4. A reload replays byte-identically (T23).

## Precondition

The workspace shell and the graph seam (`ts/workspace/graph.ts`) are green.
This lane owns `ts/workspace/edit-graph.ts` + `ts/workspace/test-edit-graph.ts`
— never `shell.ts`.
