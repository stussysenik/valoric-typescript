# Design: expr — the IR is document data

> **Change:** expr
> **Release:** v0.4.0 — "the IR is document data"
> **Status:** design complete
> **Depends on:** verbs closed and gate-green

## Overview

The expr change introduces expression trees as document data, turning recorded relations (wires) and motion descriptions into a typed, evaluable intermediate representation. This is the foundation that makes the emit targets possible and proves that the document is truly target-independent.

## Architecture

### The Homoiconic Document

```
┌─────────────────────────────────────────────────────────────┐
│                    Document Data                              │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  State: BTreeMap<Path, i64>                              │  │  │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────────────┐            │  │  │
│  │  │  box/0/x │  │  box/0/y │  │  expr/0/...       │            │  │  │
│  │  │   = 100  │  │   = 200  │  │  (expression tree) │            │  │  │
│  │  └─────────┘  └─────────┘  └─────────────────┘            │  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │   eval(state,   │
                    │   expr, clock)   │
                    │   -> i64         │
                    └─────────────────┘
```

**Core Principle:** Expression trees are stored as ordinary document data in the same State map. No new event kind, no format break.

## Expression Tree Design

### Node Kinds (Closed Set)

```rust
pub enum ExprNode {
    /// Literal integer value
    Lit(i64),
    
    /// Reference to a path's field
    Ref(PathBuf),
    
    /// Function call with operator and arguments
    Call(OpCode, Vec<ExprNode>),
    
    /// Clock input (supplied by caller, never read from system clock)
    Clock,
}
```

### Operators (Closed Set)

```rust
pub enum OpCode {
    Add,    // +
    Sub,    // -
    Mul,    // *
    Div,    // / (truncates toward zero)
    Min,    // min
    Max,    // max
    Lerp,   // linear interpolation: lerp(start, end, t)
}
```

**Invariant:** Adding a new operator is a named decision, not a convenience.

### Serialization in State

Expression trees are serialized as paths and fields:

```
// Example: box/1/x = box/0/x * 2
expr/0/tag        = 2          // Call node
 expr/0/op        = 2          // Mul (enum index)
 expr/0/args/0/tag = 1          // Ref node
 expr/0/args/0/path = "box/0/x" // String path
 expr/0/args/1/tag = 0          // Lit node
 expr/0/args/1/value = 2

// Example: motion = lerp(100, 200, Clock)
expr/1/tag        = 2          // Call node
 expr/1/op        = 6          // Lerp
 expr/1/args/0/tag = 0          // Lit
 expr/1/args/0/value = 100
 expr/1/args/1/tag = 0          // Lit
 expr/1/args/1/value = 200
 expr/1/args/2/tag = 3          // Clock
```

**Tag encoding:**
- 0 = Lit
- 1 = Ref
- 2 = Call
- 3 = Clock

## Evaluator Design

### Evaluation Function

```rust
pub fn eval(
    state: &State,
    expr_path: &Path,
    clock: i64,
) -> Result<i64, EvalError> {
    // Pure, total, deterministic
    // Reads only state, expr tree, and clock
    // No I/O, no wall clock reads, no panic
}
```

### Evaluation Rules

```rust
fn eval_node(node: &ExprNode, state: &State, clock: i64, depth: usize) -> Result<i64, EvalError> {
    if depth > DEPTH_BOUND {
        return Err(EvalError::DepthExceeded);
    }
    
    match node {
        ExprNode::Lit(v) => Ok(*v),
        ExprNode::Ref(path) => {
            state.get(path).copied().ok_or(EvalError::PathNotFound(path.clone()))
        }
        ExprNode::Clock => Ok(clock),
        ExprNode::Call(op, args) => {
            let evaluated: Result<Vec<i64>, _> = args.iter()
                .map(|arg| eval_node(arg, state, clock, depth + 1))
                .collect();
            let values = evaluated?;
            apply_op(op, &values)
        }
    }
}
```

### Operator Implementation

```rust
fn apply_op(op: &OpCode, args: &[i64]) -> Result<i64, EvalError> {
    match op {
        OpCode::Add => binary(|a, b| a + b, args),
        OpCode::Sub => binary(|a, b| a - b, args),
        OpCode::Mul => binary(|a, b| a * b, args),
        OpCode::Div => {
            // Truncate toward zero
            let a = args[0];
            let b = args[1];
            if b == 0 {
                Err(EvalError::DivisionByZero)
            } else {
                Ok(a / b)  // Rust's integer division truncates toward zero
            }
        }
        OpCode::Min => variadic(|acc, x| acc.min(x), args),
        OpCode::Max => variadic(|acc, x| acc.max(x), args),
        OpCode::Lerp => {
            // lerp(start, end, t) = start + (end - start) * t
            let start = args[0];
            let end = args[1];
            let t = args[2];
            Ok(start + (end - start) * t)
        }
    }
}
```

## Backward Compatibility

### Re-reading v0.3.0 Data

At v0.3.0:
- **Wire:** Stored as `wire/N/from` and `wire/N/to`
- **Motion:** Stored as `motion/N/path`, `motion/N/start`, `motion/N/end`, `motion/N/duration`

At v0.4.0, these are re-read as expressions:

```rust
// Wire: wire/N/from -> wire/N/to
// Re-read as: Ref(from_path)
// Stored as: expr/N/tag=1, expr/N/path=from_path
// But v0.3.0 data still parses and means the same thing

// Motion: lerp(start, end, Clock)
// Re-read as: Call(Lerp, [Lit(start), Lit(end), Clock])
// v0.3.0 motion data becomes v0.4.0 expression data
```

**Invariant:** A v0.1.0 log still parses and folds identically.

## Core Modules

### `core/src/expr.rs`

Expression tree types and parsing:

```rust
pub mod expr {
    pub enum Node { Lit(i64), Ref(PathBuf), Call(OpCode, Vec<Node>), Clock }
    pub enum OpCode { Add, Sub, Mul, Div, Min, Max, Lerp }
    
    pub fn parse_expr(state: &State, path: &Path) -> Result<Node, ParseError>;
    pub fn serialize_expr(node: &Node) -> BTreeMap<PathBuf, i64>;
}
```

### `core/src/eval.rs`

Expression evaluation:

```rust
pub mod eval {
    pub const DEPTH_BOUND: usize = 64;
    
    pub enum EvalError {
        PathNotFound(PathBuf),
        DivisionByZero,
        InvalidArgumentCount,
        DepthExceeded,
        CycleDetected(PathBuf),
    }
    
    pub fn eval(state: &State, expr_path: &Path, clock: i64) -> Result<i64, EvalError>;
}
```

### `core/src/grammar.rs` (Extended)

Expression validation:

```rust
impl Grammar {
    pub fn validate_expr(&self, state: &State, path: &Path) -> Result<(), ValidationError> {
        // Check node kinds are valid
        // Check op codes are valid
        // Check argument counts match op arity
        // Check no cycles in Ref chains
    }
}
```

## Integration with Existing Data

### Wires as Expressions

A v0.3.0 wire from `a.x` to `b.x` means "b.x follows a.x". At v0.4.0, this is evaluated as:

```rust
// wire/0/from = "a.x"
// wire/0/to   = "b.x"

// Evaluation: b.x = a.x
// Stored as: expr/0 = Ref("a.x")
// When evaluated for b.x: look up expr for b.x, eval it
```

**Migration:** No migration needed. v0.3.0 data is re-interpreted.

### Motion as Expressions

A v0.3.0 motion with start=100, end=200, duration=1000ms means "animate from 100 to 200 over 1000ms". At v0.4.0:

```rust
// motion/0/path = "box/0/x"
// motion/0/start = 100
// motion/0/end = 200
// motion/0/duration = 1000

// Re-read as: box/0/x = lerp(100, 200, Clock / 1000)
// But Clock is in ms, so: lerp(100, 200, Clock / duration)
// Stored as: expr for box/0/x = Call(Lerp, [Lit(100), Lit(200), Div(Clock, Lit(1000))])
```

**Note:** The clock normalization is a face decision, not a core decision.

## Evaluation Pass

### Two-Pass Architecture

```
┌──────────────┐     fold      ┌──────────────┐
│  Event Log    │──────────────▶│  State       │
└──────────────┘               └──────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────┐
│                    Evaluation Pass                          │
│  For each path that has an expression:                    │
│  - Look up expression tree                               │
│  - Evaluate with current clock value                     │
│  - Return evaluated state with expressions resolved     │
└─────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────┐
│  Evaluated   │
│  State       │
└──────────────┘
```

**Decision:** Evaluation runs beside fold, not inside it. Keeps fold fast, keeps the 36k capacity bound intact.

### Evaluation Context

```rust
pub struct EvalContext<'a> {
    state: &'a State,
    clock: i64,
    depth_bound: usize,
}
```

## File Structure

```
core/
├── src/
│   ├── expr.rs         # Expression types and parsing
│   ├── eval.rs         # Evaluation logic
│   ├── grammar.rs      # Extended validation
│   └── ...
└── tests/
    ├── expr_tests.rs   # Expression tests
    └── eval_tests.rs    # Evaluation tests
```

## Gates

### Determinism Gate
```rust
#[test]
fn eval_deterministic() {
    let state = build_test_state();
    let expr_path = Path::new("expr/0");
    let clock = 12345;
    
    let result1 = eval(&state, &expr_path, clock);
    let result2 = eval(&state, &expr_path, clock);
    
    assert_eq!(result1, result2);
}
```

### Cross-Platform Gate
```bash
# Same document, same clock → same eval result in native and wasm
native_result=$(native_eval document.json 1000)
wasm_result=$(wasm_eval document.json 1000)
[ "$native_result" == "$wasm_result" ] || exit 1
```

### Round-trip Gate
```rust
#[test]
fn expr_roundtrip() {
    let original = build_expr_tree();
    let serialized = serialize_expr(&original);
    let deserialized = parse_expr(&serialized).unwrap();
    let reserialized = serialize_expr(&deserialized);
    
    assert_eq!(serialized, reserialized);
}
```

### Backward Compatibility Gate
```rust
#[test]
fn v0_3_0_log_still_parses() {
    let v0_3_0_log = load_v0_3_0_log();
    let state = fold(&v0_3_0_log);
    
    // Should parse without error
    // Should fold to same state as v0.3.0 would have
    assert!(state.is_valid());
}
```

### Cycle Detection Gate
```rust
#[test]
fn cycle_returns_error() {
    // a.x = b.x
    // b.x = a.x
    let state = build_cyclic_state();
    let result = eval(&state, &Path::new("expr/0"), 0);
    
    assert!(matches!(result, Err(EvalError::DepthExceeded)));
}
```

### Division Gate
```rust
#[test]
fn division_truncates_toward_zero() {
    assert_eq!(eval_lit(Call(Div, [Lit(-7), Lit(2)])), Ok(-3));
    assert_eq!(eval_lit(Call(Div, [Lit(7), Lit(-2)])), Ok(-3));
    assert_eq!(eval_lit(Call(Div, [Lit(-7), Lit(-2)])), Ok(3));
}
```

## NOT PROVEN

- Performance of evaluation at scale
- Memory usage of expression trees
- WASM ↔ Native evaluation determinism (needs explicit test)
- Expression tree size limits

## Implementation Order

1. Expression node types and serialization
2. Expression parsing from state
3. Basic evaluator (Lit, Ref, Clock)
4. Call operator implementation
5. Cycle detection via depth bound
6. Grammar validation for expressions
7. Backward compatibility re-reading
8. Evaluation pass integration
9. Cross-platform determinism tests

## Dependencies on Other Changes

- **verbs:** Must be complete and gate-green (provides wire and motion data)
- **ledger:** Must be complete and gate-green (provides core infrastructure)
- **canvas:** Must be complete and gate-green (provides shell pattern)
- **emit-react:** None — emit-react depends on expr

## Open Questions (from proposal)

1. **Depth bound:** Fixed evaluation depth limit of 64
   - **Status:** Decided — 64, returns named cycle error
   
2. **Division:** Truncate toward zero
   - **Status:** Decided — Rust's integer division behavior
   
3. **eval inside vs beside fold:** Beside fold
   - **Status:** Decided — evaluation is second pass, fold stays fast