# Design: canvas — the pointing verb, and the first face

> **Change:** canvas
> **Release:** v0.2.0 — "one document, one panel"
> **Status:** design complete
> **Depends on:** ledger §1–§10 closed and gate-green

## Overview

The canvas change implements the first of the three editing verbs — pointing — as a TypeScript surface that renders the folded document state and converts pointer gestures into reversible operations. This is the first user-facing surface and establishes the architectural boundary between the shell and the core.

## Architecture

### Layer Separation

```
┌─────────────────────────────────────────┐
│              Shell (TypeScript)            │
│  ┌─────────────┐    ┌─────────────────┐  │
│  │  Canvas     │    │  Input Handling  │  │
│  │  Rendering  │    │  Gesture → Events│  │
│  │  UI=f(state)│    │  Coalescing      │  │
│  └─────────────┘    └─────────────────┘  │
└─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│              Core (Rust + WASM)            │
│  ┌─────────────┐    ┌─────────────────┐  │
│  │  Log        │    │  Fold            │  │
│  │  Events     │    │  State           │  │
│  └─────────────┘    └─────────────────┘  │
│  ┌─────────────────────────────────────┐  │
│  │  Coalesce → Ops → Invert → Apply      │  │
│  └─────────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### Core Principle: UI = f(state)

Every pixel rendered is a pure function of the folded state returned by the core. The shell holds exactly one mutable reference: the handle to the core binding. All document-derived values are recomputed on each render.

## Components

### 1. Core Binding (`ts/core/binding.ts`)

Thin TypeScript wrapper around the Rust WASM core. Exposes:
- `fold(events: Event[]): State`
- `append(event: Event): void`
- `undo(): void`
- `redo(): void`
- `history(): HistoryInfo`
- `analyze(): AnalysisResults`

**Invariant:** No document logic. Only passes events through and returns results.

### 2. State Management (`ts/core/state.ts`)

Holds the current folded state and provides reactive updates. Uses a minimal store pattern:

```typescript
interface CanvasState {
  document: State;           // From core fold
  selection: Path | null;   // Ephemeral view state
  hover: Path | null;       // Ephemeral view state
  pointer: PointerState;    // In-flight gesture state
}
```

**Rule:** `selection` and `hover` are NEVER written to the log. They are view-only.

### 3. Canvas Renderer (`ts/canvas/render.ts`)

Pure rendering function: `render(state: State, viewState: ViewState): CanvasOutput`

- **Input:** Folded state from core, ephemeral view state
- **Output:** Render commands (boxes with x, y, w, h)
- **Rule:** Reads only fields it understands (`x`, `y`, `w`, `h`, `tag`)
- **Rule:** Ignores unknown fields — the schema lives in the reader

### 4. Input Handler (`ts/canvas/input.ts`)

Converts DOM pointer events to core events:

```
Pointer Event → Integer Coordinates → Core Event
    ↓                    ↓               ↓
  (x, y)           Math.round()      MarkOpen/Set/MarkClose
```

**Gesture Flow:**
1. `pointerdown` → `MarkOpen(path)` 
2. `pointermove` → `Set(path, {x: round(x), y: round(y)})`
3. `pointerup` → `MarkClose(path)`

**Coalescing:** Core coalesces same-writer, same-path events within 12ms into one Op.

### 5. Timing Strip (`ts/canvas/timing.ts`)

Read-only analysis display. Queries the log via core's analysis API:
- Gesture duration: `t_close - t_open`
- Events per op: count from log
- Inter-op interval: time between op commits

**Invariant:** Displaying timing values appends NO events.

### 6. Undo/Redo Binding (`ts/canvas/keys.ts`)

Keyboard handlers that call core directly:
- `⌘Z` → `core.undo()`
- `⇧⌘Z` → `core.redo()`

**Invariant:** No undo stack in TypeScript. Undo is `applyOp(state, invert(op))`.

## Data Flow

```
┌──────────────┐     append     ┌──────────────┐
│  DOM Event    │──────────────▶│  Core Event  │
└──────────────┘               └──────────────┘
                                      │
                                      ▼
┌──────────────┐     fold      ┌──────────────┐
│  Event Log    │──────────────▶│  State       │
└──────────────┘               └──────────────┘
                                      │
                                      ▼
┌──────────────┐     render    ┌──────────────┐
│  State        │──────────────▶│  Canvas      │
└──────────────┘               └──────────────┘
```

## File Structure

```
ts/
├── core/
│   ├── binding.ts      # WASM binding
│   └── state.ts        # Reactive state wrapper
├── canvas/
│   ├── render.ts       # Pure render function
│   ├── input.ts        # Event → core event
│   ├── timing.ts       # Analysis display
│   ├── keys.ts         # Undo/redo bindings
│   └── index.ts        # Panel entry point
└── index.html          # Shell entry
```

## Interface Design

### Core Binding Interface

```typescript
interface CoreBinding {
  // Read
  fold(): State;
  getHistory(): HistoryInfo;
  analyze(): AnalysisResults;
  
  // Write
  append(event: Event): void;
  undo(): void;
  redo(): void;
  
  // Subscription
  onStateChange(callback: (state: State) => void): () => void;
}
```

### Canvas Render Interface

```typescript
interface Renderable {
  x: number;
  y: number;
  w: number;
  h: number;
  tag?: number;  // Node type for styling
}

function extractRenderables(state: State): Renderable[] {
  // Walks state, returns all paths with x,y,w,h
}
```

## Visual Design Decisions

### Coordinate System
- **Decision:** Device pixels as integers
- **Rationale:** Core is integers-only; floats unrepresentable
- **Boundary:** Round at TS/WASM boundary, never carry floats into core

### Box Representation
- **Decision:** Any path with `x`, `y`, `w`, `h` is drawable
- **Rationale:** Schema lives in reader, not format
- **Implication:** Unknown fields ignored; format extensible

### Selection Visual
- **Decision:** Blue outline, 2px stroke
- **Rationale:** Visible against any background
- **Rule:** Selection outline not part of document state

### Hover Visual
- **Decision:** Gray outline, 1px stroke
- **Rationale:** Subtle feedback without distraction

## Gates

### Grep Gate: No Business Logic in Shell
```bash
# Must find zero matches
grep -r "fold\|invert\|coalesce" ts/ --include="*.ts"
grep -r "document\." ts/ --include="*.ts" | grep -v "binding\."
```

### Type Gate
```bash
# Must pass
pnpm check  # oxlint + tsc --noEmit
```

### Face Gate
- **Status:** `REVIEW sitting` — user judgment against CLAUDE.md §9
- **Output:** `face: REVIEW sitting — not self-certifiable`

## NOT PROVEN

- Face Law compliance (CLAUDE.md §9) — requires user REVIEW sitting
- Performance characteristics of rendering at scale
- Accessibility of canvas surface

## Implementation Order

1. Core binding with mock implementation
2. State management and reactive updates
3. Pure render function
4. Input handling with integer rounding
5. Timing strip analysis display
6. Undo/redo key bindings
7. Integration with core WASM

## Dependencies on Other Changes

- **ledger:** Must be complete and gate-green (provides core, fold, coalesce, undo/redo)
- **verbs:** None — verbs depends on canvas
- **expr:** None — expr depends on verbs
- **emit-react:** None — emit-react depends on expr

## Open Questions (from proposal)

1. **Coordinate units:** Whole device pixels, document stores directly
   - **Status:** Decided — integers, no fixed-point scale
   
2. **What a "box" is:** Any path with x,y,w,h
   - **Status:** Decided — schema in reader
   
3. **Reload:** Log in memory for v0.2.0
   - **Status:** Decided — persistence is later change