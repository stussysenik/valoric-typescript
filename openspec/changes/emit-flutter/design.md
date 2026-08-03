# Design: emit-flutter — the IR proved

> **Change:** emit-flutter
> **Release:** v0.6.0 — "second emit: Flutter — the IR proved"
> **Status:** design complete
> **Depends on:** emit-react closed and gate-green

## Overview

The emit-flutter change adds a second emit target to prove that the document is a genuine intermediate representation. If the same document can drive both React and Flutter applications without the core knowing about either target, then the middle is truly target-independent.

## Architecture

### The Honest Test

```
┌─────────────────────────────────────────────────────────────┐
│                    One Document                                │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  State: paths → i64                                      │  │  │
│  │  Expressions: eval to values                            │  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
        │                           │
        ▼                           ▼
┌─────────────┐           ┌─────────────┐
│  React       │           │  Flutter     │
│  Emitter     │           │  Emitter     │
└─────────────┘           └─────────────┘
        │                           │
        ▼                           ▼
┌─────────────┐           ┌─────────────┐
│  React App   │           │  Flutter App │
└─────────────┘           └─────────────┘
        │                           │
        ▼                           ▼
┌─────────────────────────────────────────────────────────────┐
│  Same Edits Visible in Both Apps                             │
└─────────────────────────────────────────────────────────────┘
```

**Critical:** If this fails, the IR was React-shaped all along. That's a valid outcome and ships as a decision.

## Flutter Emitter Design

### Widget Mapping

**Recommendation:** `Stack` + `Positioned` first, because it's the closest honest match to a canvas of positioned paths.

```dart
// Document: box/0 with x=100, y=200, w=50, h=50
// Flutter:
Stack(
  children: [
    Positioned(
      left: 100,
      top: 200,
      child: SizedBox(
        width: 50,
        height: 50,
        child: Container(),
      ),
    ),
  ],
)
```

### Tag to Widget Mapping

```typescript
// In emit-flutter adapter
const TAG_TO_WIDGET: Record<number, string> = {
    0: 'Stack',      // Container for positioned children
    1: 'Positioned', // Positioned box
    5: 'Image',      // Image widget
    6: 'Text',       // Text widget
};
```

### Layout Algebra Differences

**Challenge:** React's box model and Flutter's constraint model disagree.

**Solution:** Where they cannot both be served, the conflict is recorded as a decision, not patched with a target-specific branch.

#### Known Differences

| Aspect | React | Flutter | Resolution |
|--------|-------|---------|------------|
| Positioning | absolute | Positioned in Stack | Use Stack + Positioned |
| Size | width/height | SizedBox | Map w/h to SizedBox |
| Text | div with text | Text widget | Map to Text |
| Images | img tag | Image.network | Map to Image |

**Decision:** Start with the intersection. Grow only against concrete failing cases.

### Emitter Implementation

```typescript
// ts/adapters/flutter/emit.ts

class FlutterEmitter {
    emit(state: State, clock: i64 = 0): string {
        // Extract all paths from state
        const paths = extractPaths(state);
        
        // Build widget tree
        const widgets = this.buildWidgets(paths, state, clock);
        
        // Generate Dart source
        return this.generateDartSource(widgets);
    }
    
    private buildWidgets(
        paths: Path[], 
        state: State, 
        clock: i64
    ): WidgetTree {
        const tree: WidgetTree = {};
        
        for (const path of paths) {
            if (isWidgetPath(path)) {
                const widget = this.buildWidget(path, state, clock);
                tree[path] = widget;
            }
        }
        
        return tree;
    }
    
    private buildWidget(
        path: string, 
        state: State, 
        clock: i64
    ): FlutterWidget {
        const tag = state[`${path}/tag`];
        const widgetName = TAG_TO_WIDGET[tag] || 'Container';
        
        const widget: FlutterWidget = {
            type: widgetName,
            properties: {},
            children: [],
        };
        
        // Extract properties
        for (const [fieldName, value] of getFieldsForPath(path, state)) {
            const propName = mapFieldToFlutterProp(fieldName);
            if (propName) {
                const evaluated = this.evaluateField(path, fieldName, state, clock);
                widget.properties[propName] = evaluated;
            }
        }
        
        // Handle children
        widget.children = this.buildChildren(path, state, clock);
        
        return widget;
    }
    
    private generateDartSource(tree: WidgetTree): string {
        // Generate Dart source code
        // One file per document path
        // Plain widget composition
        // No framework beyond Flutter
        return generateDartCode(tree);
    }
}
```

### Property Mapping

```typescript
// Field to Flutter property mapping
function mapFieldToFlutterProp(field: string): string | null {
    switch (field) {
        case 'x': return 'left';
        case 'y': return 'top';
        case 'w': return 'width';
        case 'h': return 'height';
        case 'text': return 'data';
        case 'src': return 'image';
        default: return null; // Ignored
    }
}
```

## Gates

### The IR Gate

```typescript
// Same document emits both React and Flutter
test('one document drives two targets', () => {
    // Create a document
    core.append(createBoxEvent('box/0', {x: 100, y: 200, w: 50, h: 50}));
    core.append(createWireEvent('box/0/x', 'box/1/x'));
    core.append(createMotionEvent('box/0/x', 100, 200, 1000));
    
    const state = core.fold();
    
    // Emit React
    const reactSource = reactEmitter.emit(state);
    
    // Emit Flutter
    const flutterSource = flutterEmitter.emit(state);
    
    // Build both
    const reactApp = buildReactApp(reactSource);
    const flutterApp = buildFlutterApp(flutterSource);
    
    // Run both headless
    const reactDOM = runReactHeadless(reactApp);
    const flutterDOM = runFlutterHeadless(flutterApp);
    
    // Assert same positions
    const reactBox = reactDOM.querySelector('.box-0');
    const flutterBox = flutterDOM.querySelector('.box-0');
    
    assert.equals(reactBox.style.left, flutterBox.style.left);
    assert.equals(reactBox.style.top, flutterBox.style.top);
});
```

### Core Ignorance Gate

```bash
# No flutter, widget, jsx identifiers in core
grep -r "flutter\|widget\|jsx" core/ --include="*.rs" -i | grep -v test
# Should find zero matches
```

### No Shared Widget Layer Gate

```bash
# Adapters share no widget abstraction
grep -r "Widget\|widget" ts/adapters/react/ --include="*.ts" | grep -v "flutter"
grep -r "Widget\|widget" ts/adapters/flutter/ --include="*.ts" | grep -v "react"
# Should find zero matches in each
```

### Emit Determinism Gate

```typescript
test('flutter emit is deterministic', () => {
    const state = core.fold();
    
    const emit1 = flutterEmitter.emit(state);
    const emit2 = flutterEmitter.emit(state);
    
    const state2 = foldFromGenesis(core.serialize());
    const emit3 = flutterEmitter.emit(state2);
    
    assert.equals(emit1, emit2);
    assert.equals(emit1, emit3);
});
```

### Toolchain Optional Gate

```bash
# In verify.sh
if command -v flutter &> /dev/null; then
    flutter build
    echo "flutter build: GREEN"
else
    echo "flutter build NOT PROVEN — toolchain absent"
fi

# Emit always runs, build runs if possible
echo "flutter emit: GREEN"
```

## NOT PROVEN

- Flutter toolchain availability
- Flutter build success
- Flutter app rendering correctness
- Performance of Flutter emit
- Handling of complex Flutter layouts

## Implementation Order

1. Flutter widget mapping (Stack + Positioned first)
2. Property mapping to Flutter
3. Dart source generation
4. Expression evaluation for Flutter
5. Round trip testing with React
6. Conflict documentation
7. All gates

## Dependencies on Other Changes

- **emit-react:** Must be complete and gate-green (provides first emit target)
- **expr:** Must be complete and gate-green (provides expression evaluation)
- **verbs:** Must be complete and gate-green (provides wire and motion data)
- **canvas:** Must be complete and gate-green (provides shell pattern)
- **ledger:** Must be complete and gate-green (provides core)

## Open Questions (from proposal)

1. **Flutter layout primitives:** Stack + Positioned first
   - **Status:** Decided — closest match to canvas model
   
2. **Flutter build in gate:** Emit always, build when toolchain exists
   - **Status:** Decided — honest NOT PROVEN when absent
   
3. **Irreconcilable differences:** Ship the finding
   - **Status:** Decided — conflict becomes decision entry