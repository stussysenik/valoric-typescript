# Design: ledger — the event core

> **Change:** ledger
> **Release:** v0.1.0 — "the event core"
> **Status:** design complete
> **Depends on:** T1 (languages), T3 (local-first), T5 (wall time is data)

## Overview

The ledger change implements the append-only event core in Rust with TypeScript bindings. This is the foundation upon which all other changes build. Every mutation is an event appended to a log; state is derived by folding those events deterministically.

## Architecture

### Core Structure

```
┌─────────────────────────────────────────────────────────────┐
│                         Rust Core (core/)                      │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────┐  │
│  │   Event      │    │    State     │    │      Op         │  │
│  │   Log        │    │   (folded)   │    │   (reversible)  │  │
│  └─────────────┘    └─────────────┘    └─────────────────┘  │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  append → coalesce → fold → applyOp → invert → undo/redo  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │  TypeScript     │
                    │  Binding        │
                    └─────────────────┘
```

### Event Lifecycle

```
Event Append
    │
    ▼
┌─────────────────┐
│  Coalescing      │  ← Same writer, same path, <12ms gap
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Op Construction │  ← invert(op) defined
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Version DAG    │  ← Parent pointers, no stacks
└─────────────────┘
```

## Data Structures

### Event

```rust
pub struct Event {
    pub seq: u64,           // Monotonic, dense from 0
    pub t: u64,            // Wall-clock ms, injected, NEVER read by fold
    pub w: Writer,         // human | golem | import
    pub kind: EventKind,   // Set | MarkOpen | MarkClose | ...
    pub payload: Payload,  // Opaque but typed
}
```

**Invariant:** `t` is NEVER used in `fold()`. It exists only for analysis queries.

### Writer Enum

```rust
pub enum Writer {
    Human,
    Golem,
    Import,
}
```

### State

```rust
pub type State = BTreeMap<PathBuf, i64>;
```

- **Key:** Path (e.g., `"box/0/x"`, `"box/0/y"`)
- **Value:** i64 (all numeric fields)
- **Semantics:** Flat key-value store; structure inferred from path

### Op (Operation)

```rust
pub struct Op {
    pub path: PathBuf,
    pub patch: Patch,  // old: i64, new: i64 for Set
    pub writer: Writer,
}

pub fn invert(op: &Op) -> Op {
    // Returns op that reverses this one
}

pub fn apply_op(state: &mut State, op: &Op) {
    // Applies op to state
}
```

### Version DAG

```rust
pub struct Version {
    pub seq: u64,           // Last event seq
    pub parent: Option<VersionId>,  // Parent version
    pub children: Vec<VersionId>,   // Child versions
}

pub struct History {
    pub head: VersionId,    // Current head
    pub versions: BTreeMap<VersionId, Version>,
    // Events and state derived from versions
}
```

**Invariant:** No mutable stack. Undo = move head to parent. Edit from non-leaf = create sibling.

## Core Modules

### `core/src/log.rs`

Event log management:
- `Log::new() -> Self`
- `Log::append(&mut self, event: Event)`
- `Log::get(&self, seq: u64) -> Option<&Event>`
- `Log::len(&self) -> usize`

**Invariant:** Append-only. No delete, no reorder, no in-place modification.

### `core/src/coalesce.rs`

Event coalescing into ops:

```rust
pub fn coalesce(events: &[Event]) -> Vec<Op> {
    // Groups contiguous same-writer, same-path events within 12ms
    // MarkOpen/MarkClose are coalescing breaks
    // Returns one Op per gesture
}
```

**Rules:**
- Same writer AND same path AND gap < 12ms → coalesce
- Mark events break coalescing
- Programmatic ops (no marks) coalesce normally

### `core/src/fold.rs`

State derivation:

```rust
pub fn fold(events: &[Event]) -> State {
    // Pure function: events → state
    // Only depends on seq, writer, kind, payload
    // t field is IGNORED
}
```

**Invariant:** Deterministic. Same events → same state. Always.

### `core/src/op.rs`

Operation construction and inversion:

```rust
pub fn build_ops(events: &[Event]) -> Vec<Op> {
    // coalesce + construct ops
}

pub fn invert(op: &Op) -> Op {
    // Returns reversing op
}

pub fn apply_op(state: &mut State, op: &Op) {
    // Mutates state
}
```

### `core/src/history.rs`

Version DAG management:

```rust
pub struct History {
    log: Log,
    versions: VersionDag,
    head: VersionId,
}

impl History {
    pub fn append(&mut self, event: Event) {
        // Append to log, update versions
    }
    
    pub fn undo(&mut self) {
        // Move head to parent
    }
    
    pub fn redo(&mut self) {
        // Move head to child (if linear)
    }
    
    pub fn fold_current(&self) -> State {
        // Fold from genesis to head
    }
}
```

### `core/src/analysis.rs`

Timing and analysis queries:

```rust
pub struct AnalysisResults {
    pub per_op_duration: Vec<u64>,
    pub gesture_duration: Vec<u64>,
    pub events_per_op: Vec<usize>,
    pub inter_op_interval: Vec<u64>,
    pub per_writer: WriterStats,
}

pub fn analyze(log: &Log) -> AnalysisResults {
    // Pure query over log using t and seq
}
```

**Invariant:** Analysis NEVER appends events. Read-only.

### `core/src/grammar.rs`

Event and state validation:

```rust
pub fn validate_event(event: &Event) -> Result<(), ValidationError> {
    // Check path validity, field types, integer-only
}

pub fn validate_state(state: &State) -> Result<(), ValidationError> {
    // Check structural invariants
}
```

## Serialization

### Format: RFC 8785 Canonical JSON

```json
{
  "events": [
    {
      "seq": 0,
      "t": 1680000000000,
      "w": "human",
      "kind": "Set",
      "payload": {
        "path": "box/0/x",
        "value": 100
      }
    }
  ],
  "head": 0
}
```

**Rules:**
- Sorted keys
- No insignificant whitespace
- Integers only (no floats)
- Deterministic serialization

### Serialization Module

```rust
pub fn serialize(log: &Log) -> Vec<u8> {
    // Canonical JSON
}

pub fn deserialize(bytes: &[u8]) -> Result<Log, SerdeError> {
    // Parse canonical JSON
}
```

**Gate:** Round-trip byte identity: `serialize(deserialize(serialize(log))) == serialize(log)`

## TypeScript Binding

### Binding Interface

```typescript
// ts/core/binding.ts

interface CoreBinding {
    // Log operations
    append(event: Event): void;
    
    // State operations
    fold(): State;
    getCurrentState(): State;
    
    // History operations
    undo(): void;
    redo(): void;
    getHistoryInfo(): HistoryInfo;
    
    // Analysis
    analyze(): AnalysisResults;
    
    // Serialization
    serialize(): Uint8Array;
    deserialize(bytes: Uint8Array): void;
    
    // Subscription
    onStateChange(callback: (state: State) => void): () => void;
}

interface Event {
    seq: bigint;
    t: bigint;
    w: 'human' | 'golem' | 'import';
    kind: string;
    payload: Record<string, bigint>;
}

interface State {
    [path: string]: bigint;
}
```

### WASM Integration

```typescript
// Initialization
const core = await initCoreWasm();
const binding = new CoreBinding(core);
```

## File Structure

```
core/
├── Cargo.toml
├── src/
│   ├── lib.rs          # Crate root
│   ├── log.rs          # Event log
│   ├── coalesce.rs     # Event → Op coalescing
│   ├── fold.rs         # State derivation
│   ├── op.rs           # Op construction and inversion
│   ├── history.rs      # Version DAG
│   ├── analysis.rs     # Timing queries
│   ├── grammar.rs      # Validation
│   ├── serialize.rs    # Canonical JSON
│   └── error.rs        # Error types
├── wasm/
│   └── binding.rs      # WASM exports
└── tests/
    ├── property.rs      # Property tests
    └── roundtrip.rs     # Serialization tests

ts/
└── core/
    ├── binding.ts      # TypeScript binding
    └── types.ts        # Shared types
```

## Capacity Requirements

### Performance Gate
- **Requirement:** 36,000 events fold in < 6 seconds
- **Platform:** Development machine
- **Builds:** Native Rust AND WASM
- **Test:** Synthetic 60Hz × 10min log

### Memory
- **Invariant:** History unbounded
- **Constraint:** Only disk bounds capacity
- **No:** Snapshots, eviction, caching in v0.1.0

## Gates

### Determinism Gate
```bash
# Same log → same state → same serialization
for i in {1..100}; do
    fold log && serialize > /tmp/out_$i
    diff /tmp/out_1 /tmp/out_$i || exit 1
done
```

### Round-trip Gate
```bash
# serialize → deserialize → serialize == original
original=$(serialize)
roundtrip=$(deserialize $original | serialize)
[ "$original" == "$roundtrip" ] || exit 1
```

### Capacity Gate
```bash
# 36k events in < 6s
start=$(date +%s%N)
fold synthetic_36k_log.json
end=$(date +%s%N)
duration=$(( (end - start) / 1000000 ))
[ $duration -lt 6000 ] || exit 1
```

### Type Gate
```bash
cargo test
cargo clippy -D warnings
```

## NOT PROVEN

- Structural sharing implementation — gate prints `structural sharing NOT PROVEN`
- Performance on mobile devices
- Memory usage at scale
- WASM ↔ Native determinism (needs explicit test)

## Implementation Order

1. Event and State types
2. Log with append-only API
3. Basic fold implementation
4. Coalescing logic
5. Op construction and inversion
6. Version DAG
7. Undo/redo via DAG walks
8. Serialization (canonical JSON)
9. Analysis queries
10. Grammar validation
11. TypeScript binding
12. WASM compilation

## Open Questions (from proposal)

1. **Timestamp source:** `performance.now()`-derived integer ms
   - **Status:** Decided — injected by shell, never read by fold
   
2. **Gap threshold:** 12ms
   - **Status:** Decided — keep 12ms for both trees agreement
   
3. **Snapshot cadence:** No snapshots in v0
   - **Status:** Decided — revisit when capacity bound exceeded