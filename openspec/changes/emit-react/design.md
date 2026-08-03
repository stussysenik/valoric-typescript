# Design: emit-react — the document becomes a running application

> **Change:** emit-react
> **Release:** v0.5.0 — "first emit: React"
> **Status:** design complete
> **Depends on:** expr closed and gate-green

## Overview

The emit-react change adds two adapters above the algebra layer: an importer that converts React component trees into document ops, and an emitter that converts the document into a running React application. This proves that the document can drive a real target while the core remains target-blind.

## Architecture

### Layer Separation

```
┌─────────────────────────────────────────────────────────────┐
│                    Adapters (TypeScript)                        │
│  ┌─────────────────┐          ┌─────────────────┐            │
│  │    Importer      │          │     Emitter       │            │
│  │  React → Ops     │          │  Document → React  │            │
│  │  w: "import"     │          │  w: "human"       │            │
│  └─────────────────┘          └─────────────────┘            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Core (Rust)                                 │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  Log + Fold + Expr + State                               │  │  │
│  │  NO REACT KNOWLEDGE                                        │  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**Critical Invariant:** No file under `core/` contains `react` in any form.

## Importer Design

### Import Scope

**Supported subset (deliberately small):**
- Elements (div, span, etc.)
- Static props (style, className, etc.)
- Children (nested elements)
- Layout (position, size)

**Explicitly NOT supported:**
- Hooks (useState, useEffect, etc.)
- Context
- Refs
- Third-party components
- Custom components
- Event handlers
- Dynamic props

### Import Process

```
React Tree
    │
    ▼
┌─────────────────┐
│  Parse/Traverse  │  ← Walk component tree
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Map to Document │  ← Elements → paths, props → fields
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Validate        │  ← Check representability
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Generate Ops    │  ← Set events with w: "import"
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Append to Log   │  ← Same path as human edits
└─────────────────┘
```

### Path Mapping

```typescript
// React: <div style={{x: 100, y: 200, width: 50, height: 50}}>
// Document:
//   react/root/tag = 0  (div)
//   react/root/x = 100
//   react/root/y = 200
//   react/root/w = 50
//   react/root/h = 50

// React: <div><span>Hello</span></div>
// Document:
//   react/root/tag = 0  (div)
//   react/root/0/tag = 1  (span)
//   react/root/0/children = "Hello"
```

### Tag Encoding

```typescript
// Layout tags
const TAGS = {
    Stack: 0,
    Div: 0,      // Alias
    Span: 1,
    Img: 5,
    Text: 6,
    // Extensible via decisions
};
```

### Refusal Report

```typescript
interface Refusal {
    path: string;           // Component path in React tree
    construct: string;     // What couldn't be represented
    reason: string;        // Why it couldn't be represented
}

interface ImportResult {
    ops: Event[];          // Generated ops
    refusals: Refusal[];   // What was refused
}
```

### Importer Implementation

```typescript
// ts/adapters/react/import.ts

class ReactImporter {
    private refusals: Refusal[] = [];
    
    import(element: React.ReactElement): ImportResult {
        this.refusals = [];
        const ops: Event[] = [];
        
        this.traverse(element, 'react/root', ops);
        
        return { ops, refusals: this.refusals };
    }
    
    private traverse(
        element: React.ReactElement, 
        path: string, 
        ops: Event[]
    ) {
        // Handle element based on type
        if (isSupportedElement(element)) {
            this.importElement(element, path, ops);
        } else {
            this.refuse(element, path, 'unsupported element type');
        }
        
        // Handle children
        if (element.props?.children) {
            this.importChildren(element.props.children, path, ops);
        }
    }
    
    private importElement(
        element: React.ReactElement, 
        path: string, 
        ops: Event[]
    ) {
        const tag = getTagForElement(element.type);
        
        // Set tag
        ops.push(createSetEvent(`${path}/tag`, tag));
        
        // Set props
        for (const [propName, propValue] of Object.entries(element.props || {})) {
            this.importProp(path, propName, propValue, ops);
        }
    }
    
    private importProp(
        path: string, 
        propName: string, 
        propValue: any,
        ops: Event[]
    ) {
        // Map React prop names to document fields
        const fieldName = mapPropToField(propName);
        
        if (fieldName === null) {
            this.refuse(path, propName, 'unsupported prop');
            return;
        }
        
        if (isStaticValue(propValue)) {
            ops.push(createSetEvent(`${path}/${fieldName}`, propValue));
        } else {
            this.refuse(path, propName, 'dynamic value');
        }
    }
}
```

## Emitter Design

### Emit Process

```
Document State
    │
    ▼
┌─────────────────┐
│  Extract Paths   │  ← Find all document paths
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Evaluate Exprs  │  ← Resolve expression trees to values
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Map to React    │  ← Paths → components, fields → props
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Generate Source │  ← React source code
└─────────────────┘
```

### Path to Component Mapping

```typescript
// Document:
//   react/root/tag = 0 (Stack)
//   react/root/0/tag = 1 (Span)
//   react/root/0/x = 10
//   react/root/0/y = 20
//   react/root/0/children = "Hello"

// React:
const Root = () => (
  <Stack>
    <Span style={{ position: 'absolute', left: 10, top: 20 }}>
      Hello
    </Span>
  </Stack>
);
```

### Expression Evaluation at Emit Time

```typescript
// Document has expression:
//   expr/0/tag = 2 (Call)
//   expr/0/op = 0 (Add)
//   expr/0/args/0/tag = 1 (Ref)
//   expr/0/args/0/path = "box/0/x"
//   expr/0/args/1/tag = 0 (Lit)
//   expr/0/args/1/value = 10

// At emit time, with clock=0:
//   eval(expr/0, state, 0) = state["box/0/x"] + 10

// Emitted React:
<div style={{ left: box0x + 10 }}>...</div>
```

**Rule:** Expressions are evaluated at emit time into plain values and derived props. The emitted app contains no evaluator.

### Emitter Implementation

```typescript
// ts/adapters/react/emit.ts

class ReactEmitter {
    emit(state: State, clock: i64 = 0): string {
        // Extract all paths from state
        const paths = extractPaths(state);
        
        // Build component tree
        const components = this.buildComponents(paths, state, clock);
        
        // Generate source
        return this.generateSource(components);
    }
    
    private buildComponents(
        paths: Path[], 
        state: State, 
        clock: i64
    ): ComponentTree {
        const tree: ComponentTree = {};
        
        for (const path of paths) {
            if (isComponentPath(path)) {
                const component = this.buildComponent(path, state, clock);
                tree[path] = component;
            }
        }
        
        return tree;
    }
    
    private buildComponent(
        path: string, 
        state: State, 
        clock: i64
    ): ReactComponent {
        const tag = state[`${path}/tag`];
        const component: ReactComponent = {
            type: tagToComponentName(tag),
            props: {},
            children: [],
        };
        
        // Extract props
        for (const [fieldName, value] of getFieldsForPath(path, state)) {
            const propName = mapFieldToProp(fieldName);
            if (propName) {
                // Evaluate if it's an expression
                const evaluated = this.evaluateField(path, fieldName, state, clock);
                component.props[propName] = evaluated;
            }
        }
        
        // Handle children
        component.children = this.buildChildren(path, state, clock);
        
        return component;
    }
    
    private evaluateField(
        path: string, 
        field: string, 
        state: State, 
        clock: i64
    ): any {
        // Check if this field has an expression
        const exprPath = findExprForPath(path, field, state);
        
        if (exprPath) {
            // Evaluate expression
            return evalExpr(state, exprPath, clock);
        } else {
            // Return literal value
            return state[`${path}/${field}`];
        }
    }
    
    private generateSource(tree: ComponentTree): string {
        // Generate React source code
        // One file per document path
        // Plain function components
        // No framework beyond React
        return generateReactCode(tree);
    }
}
```

## Round Trip

### The Gate

```
React Tree
    │
    ▼
┌─────────────────┐
│  Import          │  → Ops with w: "import"
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Edit           │  ← Drag, wire, describe motion
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Emit           │  → React source
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Build & Run     │  → Running app
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Assert DOM     │  ← Edits visible in rendered DOM
└─────────────────┘
```

### Round Trip Test

```typescript
// Test setup
const reactTree = <div><span style={{x: 100}}>Hello</span></div>;

// Import
const { ops, refusals } = importer.import(reactTree);
assert.equal(refusals.length, 0);

// Append ops
for (const op of ops) {
    core.append(op);
}

// Edit: drag the span
core.append(createDragEvent('react/root/0', {x: 200, y: 0}));

// Edit: create wire
core.append(createWireEvent('react/root/0/x', 'box/0/x'));

// Edit: describe motion
core.append(createMotionEvent('react/root/0/x', 200, 300, 1000));

// Emit
const source = emitter.emit(core.fold());

// Build and run
const app = buildReactApp(source);
const dom = renderApp(app);

// Assert edits are visible
assert.equals(dom.querySelector('span').style.left, '200px');
// Wire: span.x follows box.x
// Motion: span animates from 200 to 300
```

## File Structure

```
ts/
└── adapters/
    └── react/
        ├── import.ts       # React → Ops
        ├── emit.ts        # Document → React source
        ├── types.ts       # Shared types
        └── index.ts       # Adapter entry

core/
└── src/
    └── grammar.rs       # NO REACT KNOWLEDGE
```

## Gates

### Import Gate
```typescript
// Every unrepresentable input appears in refusal report
test('unsupported constructs are refused', () => {
    const tree = <HookComponent />;
    const { refusals } = importer.import(tree);
    
    assert(refusals.length > 0);
    assert(refusals.some(r => r.construct === 'hook'));
});
```

### Undo Across Import Gate
```typescript
// Undo crosses the import boundary
test('undo crosses import boundary', () => {
    const initial = core.fold();
    
    const { ops } = importer.import(<div>Hello</div>);
    for (const op of ops) core.append(op);
    
    core.undo();
    
    assert.deepEqual(core.fold(), initial);
});
```

### Emit Determinism Gate
```typescript
// Same document emits byte-identical source
test('emit is deterministic', () => {
    const state = core.fold();
    
    const emit1 = emitter.emit(state);
    const emit2 = emitter.emit(state);
    
    // Fold from genesis
    const state2 = foldFromGenesis(core.serialize());
    const emit3 = emitter.emit(state2);
    
    assert.equals(emit1, emit2);
    assert.equals(emit1, emit3);
});
```

### Core Ignorance Gate
```bash
# No react identifier in core
grep -r "react" core/ --include="*.rs" | grep -v test
# Should find zero matches
```

### Round Trip Gate
```typescript
// Import → edit → emit → build → assert DOM
test('round trip', async () => {
    const tree = <div><span style={{x: 100}}>Test</span></div>;
    
    // Import
    const { ops } = importer.import(tree);
    for (const op of ops) core.append(op);
    
    // Edit
    dragElement('react/root/0', {x: 200, y: 0});
    
    // Emit
    const source = emitter.emit(core.fold());
    
    // Build
    const appPath = await buildReactApp(source);
    
    // Run headless
    const { dom } = await runHeadless(appPath);
    
    // Assert
    const span = dom.querySelector('span');
    assert.equals(span.style.left, '200px');
});
```

## NOT PROVEN

- Performance of import at scale
- Performance of emit at scale
- Quality of emitted React code
- Handling of complex component trees
- Browser compatibility of emitted code

## Implementation Order

1. Importer: React tree traversal
2. Importer: Path and prop mapping
3. Importer: Refusal reporting
4. Emitter: Path extraction and component building
5. Emitter: Expression evaluation at emit time
6. Emitter: Source generation
7. Round trip integration
8. Headless DOM assertion
9. All gates

## Dependencies on Other Changes

- **expr:** Must be complete and gate-green (provides expression evaluation)
- **verbs:** Must be complete and gate-green (provides wire and motion data)
- **canvas:** Must be complete and gate-green (provides shell pattern)
- **ledger:** Must be complete and gate-green (provides core)

## Open Questions (from proposal)

1. **DOM assertion method:** Headless run with DOM assertion
   - **Status:** Decided — mechanical check, not screenshot
   
2. **Emitted source shape:** One file per path, plain function components
   - **Status:** Decided — legible as evidence
   
3. **React subset:** Smallest subset that survives real user page
   - **Status:** Decided — start small, grow against concrete failures