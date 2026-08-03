# Constructive Data Modeling in Valoric

This document outlines the principles of **Constructive Data Modeling** based on Alexis King's presentation, *"The Unreasonable Effectiveness of Constructive Data Modeling"* (SSW 2026), and describes how these principles are encoded into the architecture of Valoric.

For the verbatim transcript of the talk, see [`transcript_alexis_king.md`](file:///Users/s3nik/Desktop/valoric-typescript/DOCS/transcript_alexis_king.md). The specific discussion on time-range offsets and structural typing starts around timestamp `[33:45]` (t=2025s).

---

## 1. The Core Principles

Constructive data modeling is a shift in perspective from traditional type checking and validation:

```mermaid
graph TD
    A["Negative Space (Validation)"] -->|"Filter out invalid states at runtime"| B["Large State Space + runtime assertions/throws"]
    C["Positive Space (Constructive)"] -->|"Define only valid states by construction"| D["Narrow State Space + compile-time correctness"]
```

### Positive Space vs. Negative Space
*   **Negative-Space Modeling:** Starts with a large, permissive type (e.g., standard floats, generic lists, optionals) and uses validation logic, assertions, or error-throwing to prune away invalid states at runtime.
*   **Positive-Space Modeling (Constructive):** Uses types as building blocks to define *only* the valid domain of data. By structuring types correctly, invalid states physically cannot be represented in memory (they are "unrepresentable by construction").

### Parse, Don't Validate
Rather than checking invariants repeatedly as raw data flows through the application (validation), we check invariants once at the system boundary. The boundary parser *transforms* the unstructured input (JSON, strings, etc.) into a strongly typed, verified-by-construction domain structure. Once inside the system boundary, the types guarantee correctness, eliminating duplicate checks and defensive throws.

### Types as Obligation Trackers
The type system tracks when an invariant or obligation has been met. For example, instead of passing a raw string and checking if it's a valid ID, we pass a `ValidatedId` type that can only be produced by the boundary parser. The signature of downstream functions demands `ValidatedId`, forcing the caller to prove they have fulfilled their obligation.

---

## 2. Application to Valoric Architecture

Valoric applies these principles systematically across the Rust core and the TypeScript surface:

### 1. Integer-Only Coordinates (Positive Dimension Space)
Instead of using floats (`f32`/`f64`) for layout coordinates—which introduces rounding errors, IEEE 754 precision drift, and dangerous undefined states like `NaN` and `Infinity`—Valoric models all layout elements using integer coordinates (`i64`). 
*   **Result:** Fractional layout drift and float-related rendering panics are unrepresentable.

### 2. Gesture Bounds via Enums (MarkOpen / MarkClose)
Gestures are modeled constructively using a closed set of event kinds in [`event.rs`](file:///Users/s3nik/Desktop/valoric-typescript/core/src/event.rs):
```rust
pub enum Kind {
    Set,
    MarkOpen,
    MarkClose,
}
```
A gesture boundary is physically tracked by `MarkOpen` (pointer-down) and `MarkClose` (pointer-up). The parser and fold logic rely on this clean algebraic representation rather than parsing complex gesture states or dealing with raw coordinates without context.

### 3. Last-Write-Wins Total Ordering in Merge
The merge function `merge(a: &[Event], b: &[Event]) -> Vec<Event>` resolves offline concurrency constructively. Instead of introducing vector clocks or complex conflict reconciliation UI (which allow inconsistent state representations), we define a deterministic total order sorted by:
$$\text{Sort Order} = (t, w, \text{kind}, \text{canonical payload bytes})$$
*   Any two divergent logs merged in any order resolve to the exact same event sequence.
*   The `seq` sequence number is re-assigned densely from 0.
*   Convergence is guaranteed by the sorting property, making conflicts unrepresentable at the state level.

### 4. Homoiconic Expressions
User logic, motion curves, and layout rules are expressed as a **pure expression tree that is itself document data** (`Lit | Ref | Call | Clock` nodes) evaluated by a pure interpreter pass. By avoiding an embedded scripting runtime (like Lua or JS), we prevent invisible side effects or unreplayable states.
*   **Result:** A document's computation is fully deterministic and replayable from its event log.

---

> [!NOTE]
> When planning upcoming specs (such as `merge (v1.0.0)` or local-first persistence), any new data structure must be audited against these positive-space principles. If an error can be thrown, check if the type can be redesigned to make the error state impossible.
