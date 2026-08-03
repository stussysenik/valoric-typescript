# Design: nav — screens, routes, and back, without a second state channel

> **Change:** nav
> **Release:** v0.8.0 — "screens and routing"
> **Status:** design complete
> **Depends on:** golem closed and gate-green

## Overview

The nav change adds multi-screen application support to the document model. Navigation state is represented as ordinary document data, making back a simple undo operation and dead links statically refused by grammar validation.

## Architecture

### The Finding: No Engine Needed

By treating navigation state as ordinary document data, we gain routing with minimal changes:
- State folds through the ledger (current screen is a cell)
- Back is ⌘Z, already built
- Dead links are refused statically

```
┌─────────────────────────────────────────────────────────────┐
│                    Document State                              │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  react/root/tag = 7  (NScreen = router)                   │  │  │
│  │  react/root/at = 0    (active screen index)                │  │  │
│  │  react/root/0/tag = 0  (screen 0: Stack)                  │  │  │
│  │  react/root/1/tag = 0  (screen 1: Stack)                  │  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Data Model

### Router Node

```
Router (tag: 7):
├── at: i64           # Active screen index (0-indexed)
├── 0: Node          # Child screen 0
├── 1: Node          # Child screen 1
└── ...
```

**Invariant:** `at` value must be a valid child index (0 ≤ at < child count).

### Screen Identity

- **Identity:** Child node paths under router (e.g., `react/root/0`, `react/root/1`)
- **Any layout node:** Screens can be any node type (Stack, Img, Text, etc.)
- **No schema change:** Uses existing State flat map structure

## Grammar Validation

### Router Rules

```rust
// core/src/grammar.rs

pub fn validate_router(state: &State, path: &Path) -> Result<(), ValidationError> {
    // Must have tag: 7
    let tag = state.get(&path.join("tag")).ok_or(ValidationError::MissingTag(path.clone()))?;
    if tag != 7 {
        return Err(ValidationError::InvalidTag(path.clone(), 7, *tag));
    }
    
    // Must have at field
    let at = state.get(&path.join("at")).ok_or(ValidationError::MissingField(path.clone(), "at".into()))?;
    
    // Must have at least one child
    let children = get_child_screens(state, path);
    if children.is_empty() {
        return Err(ValidationError::NoScreens(path.clone()));
    }
    
    // at must be valid index
    if *at < 0 || *at >= children.len() as i64 {
        return Err(ValidationError::InvalidScreenIndex(path.clone(), *at, children.len()));
    }
    
    // No duplicate child indices
    validate_no_duplicate_children(state, path)?;
    
    // No nested routers
    validate_no_nested_routers(state, path)?;
    
    // No routers in repeaters
    validate_no_router_in_repeater(state, path)?;
    
    Ok(())
}
```

### Static Navigation Validation

**Key Insight:** Set operations on `at` carry literal integer values, so we can validate statically.

```rust
pub fn validate_set_op(op: &Op, state: &State) -> Result<(), ValidationError> {
    // If this is a set on a router's at field
    if is_router_at_path(&op.path) {
        let router_path = get_router_path(&op.path);
        let router = parse_router(state, &router_path)?;
        let new_index = get_new_value(op);
        
        // Validate new_index is within bounds
        if new_index < 0 || new_index >= router.children.len() as i64 {
            return Err(ValidationError::InvalidNavigationTarget(
                op.path.clone(), 
                new_index, 
                router.children.len()
            ));
        }
    }
    
    Ok(())
}
```

## Rendering

### Canvas Scene Renderer

```typescript
// ts/canvas/render.ts

function renderScene(state: State): Renderable[] {
    const renderables: Renderable[] = [];
    
    // Find all routers
    const routers = findRouters(state);
    
    for (const router of routers) {
        const activeScreenIndex = state[`${router.path}/at`];
        const activeScreenPath = `${router.path}/${activeScreenIndex}`;
        
        // Only render the active screen
        const screenRenderables = renderNode(state, activeScreenPath);
        renderables.push(...screenRenderables);
        
        // Offscreen screens contribute nothing
        // This is the key: only active screen is rendered
    }
    
    // Non-router nodes render normally
    const nonRouterRenderables = renderNonRouterNodes(state);
    renderables.push(...nonRouterRenderables);
    
    return renderables;
}

function renderNode(state: State, path: string): Renderable[] {
    // Standard node rendering
    // Returns boxes with x, y, w, h for hit testing
}
```

### Hit Testing

```typescript
function hitTest(state: State, x: number, y: number): Path | null {
    const routers = findRouters(state);
    
    for (const router of routers) {
        const activeScreenIndex = state[`${router.path}/at`];
        const activeScreenPath = `${router.path}/${activeScreenIndex}`;
        
        // Only hit test the active screen
        const hit = hitTestNode(state, activeScreenPath, x, y);
        if (hit) {
            return hit;
        }
    }
    
    return hitTestNonRouter(state, x, y);
}
```

**Invariant:** Offscreen child screens contribute no layout boxes and no hit boxes.

## Emitter Integration

### React Emitter

```typescript
// ts/adapters/react/emit.ts

function emitRouter(routerPath: string, state: State): string {
    const router = parseRouter(state, routerPath);
    const screens = router.children;
    
    // Emit multiple page files
    const pages = screens.map((screen, index) => {
        const screenCode = emitScreen(screen, state);
        return `// ${routerPath}/${index}.jsx
${screenCode}`;
    });
    
    // Emit router component
    const routerCode = `
function Router() {
    const [activeIndex, setActiveIndex] = useState(${router.at});
    
    switch (activeIndex) {
        ${screens.map((_, i) => `case ${i}: return <Screen${i} />;`).join('\n        ')}
        default: return null;
    }
}
    `;
    
    return pages.join('\n\n') + '\n\n' + routerCode;
}
```

### Flutter Emitter

```typescript
// ts/adapters/flutter/emit.ts

function emitFlutterRouter(routerPath: string, state: State): string {
    const router = parseRouter(state, routerPath);
    const screens = router.children;
    
    // Emit multiple screen widgets
    const screenWidgets = screens.map((screen, index) => {
        return emitFlutterScreen(screen, state, index);
    });
    
    // Emit router widget
    const routerCode = `
class RouterWidget extends StatelessWidget {
    final int activeIndex;
    
    RouterWidget({this.activeIndex = ${router.at}});
    
    @override
    Widget build(BuildContext context) {
        switch (activeIndex) {
            ${screens.map((_, i) => `case ${i}: return Screen${i}();`).join('\n            ')}
            default: return Container();
        }
    }
}
    `;
    
    return screenWidgets.join('\n\n') + '\n\n' + routerCode;
}
```

## Navigation Actions

### Set-Based Navigation

**Decision:** Navigation is a standard `set` operation changing the `at` field.

```typescript
// User clicks a button that navigates to screen 1
function navigateToScreen1() {
    // This appends a Set event
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: 'react/root/at', value: 1 }
    });
}
```

**Invariant:** No new event kind or action variant is introduced.

### Back as Undo

```typescript
// User presses back button
function goBack() {
    core.undo();
}
```

**Invariant:** Back is ⌘Z, already built. No navigation-specific undo code.

## Gates

### Grammar Validation Gate

```rust
#[test]
fn router_validation() {
    // Valid router
    let state = build_state_with_router(2, 0);
    assert!(validate_router(&state, &Path::new("react/root")).is_ok());
    
    // No screens
    let state = build_state_with_router(0, 0);
    assert!(validate_router(&state, &Path::new("react/root")).is_err());
    
    // Invalid at index
    let state = build_state_with_router(2, 5);
    assert!(validate_router(&state, &Path::new("react/root")).is_err());
    
    // Nested router
    let state = build_state_with_nested_router();
    assert!(validate(&state).is_err());
}
```

### Static Navigation Validation Gate

```rust
#[test]
fn dead_link_refused() {
    let state = build_state_with_router(2, 0);
    
    // Try to set at to 5 (invalid)
    let op = Op {
        path: Path::new("react/root/at"),
        patch: Patch::Set(5),
        writer: Writer::Human,
    };
    
    let result = validate_set_op(&op, &state);
    assert!(result.is_err());
}
```

### Rendering Gate

```typescript
test('only active screen renders', () => {
    const state = {
        'react/root/tag': 7,
        'react/root/at': 0,
        'react/root/0/tag': 0,
        'react/root/0/x': 10,
        'react/root/0/y': 20,
        'react/root/1/tag': 0,
        'react/root/1/x': 100,
        'react/root/1/y': 200,
    };
    
    const renderables = renderScene(state);
    
    // Should only have screen 0's box
    assert.equals(renderables.length, 1);
    assert.equals(renderables[0].x, 10);
});

test('hit test ignores offscreen', () => {
    const state = {
        'react/root/tag': 7,
        'react/root/at': 0,
        'react/root/0/tag': 0,
        'react/root/0/x': 10,
        'react/root/0/y': 20,
        'react/root/0/w': 50,
        'react/root/0/h': 50,
        'react/root/1/tag': 0,
        'react/root/1/x': 100,
        'react/root/1/y': 200,
        'react/root/1/w': 50,
        'react/root/1/h': 50,
    };
    
    // Hit test at screen 1's position
    const hit = hitTest(state, 120, 220);
    
    // Should return null (offscreen)
    assert.isNull(hit);
});
```

### Navigation Gate

```typescript
test('navigation changes active screen', () => {
    const initialState = {
        'react/root/tag': 7,
        'react/root/at': 0,
    };
    
    // Navigate to screen 1
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: 'react/root/at', value: 1 }
    });
    
    const state = core.fold();
    assert.equals(state['react/root/at'], 1);
});

test('undo is back', () => {
    const initialState = {
        'react/root/tag': 7,
        'react/root/at': 0,
    };
    
    // Navigate to screen 1
    core.append({
        kind: 'Set',
        w: 'human',
        payload: { path: 'react/root/at', value: 1 }
    });
    
    // Undo
    core.undo();
    
    const state = core.fold();
    assert.equals(state['react/root/at'], 0);
});
```

## NOT PROVEN

- Complex multi-screen application behavior
- Performance with many screens
- Memory usage of screen state
- Emitter output quality for multi-screen apps

## Implementation Order

1. Router tag mapping (tag: 7 for NScreen)
2. Grammar validation for routers
3. Canvas renderer: active screen only
4. Hit testing: offscreen ignore
5. Static navigation validation
6. React emitter: multi-page output
7. Flutter emitter: multi-screen output
8. All gates

## Dependencies on Other Changes

- **golem:** Must be complete and gate-green
- **emit-flutter:** Recommended (for Flutter emitter integration)
- **emit-react:** Recommended (for React emitter integration)
- **expr:** Must be complete and gate-green
- **verbs:** Must be complete and gate-green
- **canvas:** Must be complete and gate-green
- **ledger:** Must be complete and gate-green

## Open Questions (from proposal)

1. **Active screen ID representation:** 0-indexed integers
   - **Status:** Decided — integer indices for simplicity and static safety
   
2. **React page emission:** Multiple page files
   - **Status:** Decided — emit multiple pages to preserve static site generation model