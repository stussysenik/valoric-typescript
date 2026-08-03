# Design: verbs — wiring and motion join pointing

> **Change:** verbs
> **Release:** v0.3.0 — "three verbs"
> **Status:** design complete
> **Depends on:** canvas closed and gate-green

## Overview

The verbs change adds the remaining two editing verbs — wiring and motion — as additional panels that read from and write to the same log as the canvas panel. The critical architectural constraint is that no code exists between the panels; they are independent readers of the same folded state.

## Architecture

### Three Panels, One Log

```
┌─────────────────────────────────────────────────────────────┐
│                    Shell (TypeScript)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐       │
│  │   Canvas     │  │   Wiring     │  │    Motion        │       │
│  │   (Point)    │  │   (Wire)      │  │   (Describe)     │       │
│  └─────────────┘  └─────────────┘  └─────────────────┘       │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │  Core (Rust)     │
                    │  Log + Fold      │
                    └─────────────────┘
```

### The Absence Gate

**Critical:** No bridge, no sync, no export, no notification between panels.

```bash
# Must find zero matches
grep -r "bridge\|sync\|export\|adapter\|subscribe" ts/ core/ --include="*.ts" --include="*.rs"
grep -r "from.*panel\|import.*panel" ts/ --include="*.ts"
```

## Panel Design

### Canvas Panel (Already exists from v0.2.0)

- **Verb:** Pointing
- **Input:** Pointer gestures
- **Output:** Geometry edits (x, y, w, h)
- **Events:** MarkOpen, Set, MarkClose

### Wiring Panel (New)

- **Verb:** Wiring
- **Purpose:** Connect one path's field to another path's field
- **Input:** User selects source path/field and target path/field
- **Output:** Wire document data

#### Wiring Data Structure

```typescript
// A wire is document data, stored as fields
interface Wire {
    from: Path;    // e.g., "box/0/x"
    to: Path;      // e.g., "box/1/x"
}

// Stored in state as:
// wire/0/from = "box/0/x"
// wire/0/to   = "box/1/x"
```

**Rule:** At v0.3.0, wires are recorded relations, NOT evaluated connections.

#### Wiring UI

- **Source selection:** Click on a field in any panel
- **Target selection:** Click on a field in any panel
- **Wire creation:** Creates wire document data
- **Wire display:** Shows connection lines between connected elements

**Invariant:** Wire creation appends Set events through the same path as dragging.

### Motion Panel (New)

- **Verb:** Motion description
- **Purpose:** Describe motion over the document
- **Input:** User specifies path, start value, end value, duration
- **Output:** Motion document data

#### Motion Data Structure

```typescript
// A motion is document data, stored as fields
interface Motion {
    path: Path;     // e.g., "box/0/x"
    start: i64;    // Starting value
    end: i64;      // Ending value
    duration: i64; // Duration in ms
}

// Stored in state as:
// motion/0/path     = "box/0/x"
// motion/0/start    = 100
// motion/0/end      = 200
// motion/0/duration = 1000
```

**Rule:** At v0.3.0, motions are recorded descriptions, NOT running animations.

#### Motion UI

- **Path selection:** Select which path to animate
- **Value input:** Numeric fields for start and end
- **Duration input:** Numeric field for duration in ms
- **Motion display:** Shows motion description in list

## Data Flow

### Unified Event Flow

```
┌──────────────┐
│  User Action  │  (drag, wire, describe motion)
└──────────────┘
        │
        ▼
┌──────────────┐
│  Panel        │  (canvas, wiring, motion)
│  - Detects   │
│  - Constructs│
└──────────────┘
        │
        ▼
┌──────────────┐
│  Core Event  │  (MarkOpen, Set, MarkClose)
│  w: "human"  │
└──────────────┘
        │
        ▼
┌──────────────┐
│  Log Append  │
└──────────────┘
        │
        ▼
┌──────────────┐
│  Fold        │  ← All panels read from here
└──────────────┘
        │
    ┌───────┬───────┬───────┐
    ▼       ▼       ▼
┌─────┐ ┌─────┐ ┌─────┐
│Canvas│ │Wiring│ │Motion│
└─────┘ └─────┘ └─────┘
```

### State Reading

Each panel reads the same folded state and extracts the fields it understands:

```typescript
// Canvas panel
function extractCanvasState(state: State): CanvasState {
    return {
        boxes: extractPathsWithXYWH(state),
        wires: [],  // Ignores wire data
        motions: [], // Ignores motion data
    };
}

// Wiring panel
function extractWiringState(state: State): WiringState {
    return {
        boxes: extractPathsWithXYWH(state), // For display
        wires: extractWireData(state),
        motions: [], // Ignores motion data
    };
}

// Motion panel
function extractMotionState(state: State): MotionState {
    return {
        boxes: extractPathsWithXYWH(state), // For display
        wires: extractWireData(state), // For context
        motions: extractMotionData(state),
    };
}
```

## UI Integration

### Panel Layout

**Decision:** Three panels in one window (user's choice from proposal)

```
┌─────────────────────────────────────────────────────┐
│  Valoric                                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐                │
│  │ Canvas  │ │ Wiring  │ │ Motion   │                │
│  │         │ │         │ │         │                │
│  │  □ □   │ │ a.x ──▶ │ │ box/0/x │                │
│  │  □ □   │ │         │ │ 100→200 │                │
│  │         │ │ b.x ──▶ │ │ 1000ms  │                │
│  │         │ │ a.y     │ │         │                │
│  └─────────┘ └─────────┘ └─────────┘                │
└─────────────────────────────────────────────────────┘
```

### Shared Input

- **Selection:** Clicking on any element in any panel selects it
- **Hover:** Hovering over any element shows feedback in all panels
- **Undo/Redo:** Works across all panels (⌘Z, ⇧⌘Z)

## Implementation Details

### Wiring Panel Implementation

#### File Structure

```
ts/
└── wiring/
    ├── state.ts        # Wiring-specific state extraction
    ├── render.ts       # Pure render function
    ├── input.ts        # Wire creation handling
    └── index.ts        # Panel entry point
```

#### Wire Creation Flow

```typescript
// In wiring input handler
function handleWireCreation(fromPath: Path, toPath: Path) {
    // Generate unique wire ID
    const wireId = generateWireId();
    
    // Append events through core binding
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${wireId}/from`, value: pathToString(fromPath) }
    });
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${wireId}/to`, value: pathToString(toPath) }
    });
    
    // Coalescing will group these into one Op
}
```

### Motion Panel Implementation

#### File Structure

```
ts/
└── motion/
    ├── state.ts        # Motion-specific state extraction
    ├── render.ts       # Pure render function
    ├── input.ts        # Motion creation handling
    └── index.ts        # Panel entry point
```

#### Motion Creation Flow

```typescript
// In motion input handler
function handleMotionCreation(
    path: Path, 
    start: i64, 
    end: i64, 
    duration: i64
) {
    // Generate unique motion ID
    const motionId = generateMotionId();
    
    // Append events through core binding
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${motionId}/path`, value: pathToString(path) }
    });
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${motionId}/start`, value: start }
    });
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${motionId}/end`, value: end }
    });
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: `${motionId}/duration`, value: duration }
    });
    
    // Coalescing will group these into one Op
}
```

## Cross-Panel Coordination

### Selection Synchronization

**Problem:** User selects in one panel, other panels should show selection.

**Solution:** Selection is ephemeral view state, but derived from the same document state.

```typescript
// In each panel's render
function renderPanel(state: State, viewState: ViewState) {
    const panelState = extractPanelState(state);
    const selectedPath = viewState.selection;
    
    // Each panel independently checks if its elements are selected
    return panelState.elements.map(el => ({
        ...el,
        isSelected: el.path === selectedPath,
        isHovered: el.path === viewState.hover,
    }));
}
```

**Invariant:** No panel imports another panel. Selection state is passed through the shell.

### Undo/Redo Coordination

**Solution:** Shell handles undo/redo globally, all panels react to state changes.

```typescript
// In shell
function handleKeyDown(event: KeyboardEvent) {
    if (event.metaKey && event.key === 'z') {
        if (event.shiftKey) {
            core.redo();
        } else {
            core.undo();
        }
    }
}

// All panels subscribe to state changes
core.onStateChange((state) => {
    canvasPanel.render(state);
    wiringPanel.render(state);
    motionPanel.render(state);
});
```

## Gates

### Absence Gate
```bash
# No bridge/sync/export/adapter/subscribe between panels
grep -r "bridge\|sync\|export.*to\|adapter\|subscribe" ts/ core/ --include="*.ts" --include="*.rs" | grep -v test

# No panel imports another panel
grep -r "from.*wiring\|from.*motion\|from.*canvas" ts/ --include="*.ts" | grep -v "index.ts"
```

### Cross-Verb Gate
```bash
# Edit in wiring visible in canvas
# 1. Create wire in wiring panel
# 2. Verify canvas shows wire (as visual connection)
# 3. Undo
# 4. Verify wire disappears from both panels
```

### Undo Order Gate
```typescript
// Test: interleaved edits undo in log order
const initialState = core.fold();

// Drag in canvas
dragBox('box/0', {x: 100, y: 100});
// Wire in wiring
createWire('box/0/x', 'box/1/x');
// Motion in motion
describeMotion('box/0/x', 0, 100, 500);

// Undo three times
core.undo(); // Reverses motion
core.undo(); // Reverses wire
core.undo(); // Reverses drag

// Final state should equal initial state
assert.deepEqual(core.fold(), initialState);
```

## NOT PROVEN

- Visual representation of wires between panels
- Visual representation of motion descriptions
- Performance with many wires and motions
- User experience of three-panel workflow

## Implementation Order

1. Wiring panel state extraction
2. Wiring panel pure render function
3. Wiring panel input handling
4. Motion panel state extraction
5. Motion panel pure render function
6. Motion panel input handling
7. Panel integration into shell
8. Cross-panel selection synchronization
9. Absence gate implementation and testing

## Dependencies on Other Changes

- **canvas:** Must be complete and gate-green (provides first panel and shell pattern)
- **ledger:** Must be complete and gate-green (provides core)
- **expr:** None — expr depends on verbs
- **emit-react:** None — emit-react depends on expr

## Open Questions (from proposal)

1. **Wire type mismatch:** Deferred to v0.4.0
   - **Status:** At v0.3.0, wires are recorded relations only
   
2. **Motion clock cell:** No clock cell at v0.3.0
   - **Status:** Clock becomes expression input at v0.4.0
   
3. **Panel layout:** Three panels in one window
   - **Status:** User decision — REVIEW sitting required