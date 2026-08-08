---
name: build-template
description: Build a new template for the Valoric template registry. Use when creating templates for the generative loop.
---

# Build a Template

A template is a function that builds a Valoric document (event log) for a
specific app archetype. Templates are the factory's depth source — generation
from templates reaches 500-2000 LOC artifacts by construction.

## Before you start

1. Read `templates/model.ts` for the Template interface
2. Read `templates/gate.ts` for the depth gate
3. Read `templates/registry.ts` for the current registry
4. Read `DESIGN.md` for the token set
5. Read `ts/design/tokens.ts` for the code-level tokens

## Template contract

A template is a TypeScript file that exports a `Template` object:

```typescript
import type { Template } from './model.ts';

export const myTemplate: Template = {
  id: 'my-template',
  root: 'frame/root',
  build(): string {
    // Return NDJSON event log
    return events.join('\n') + '\n';
  },
};
```

## The depth gate (templates/gate.ts)

Every template must pass `gateTemplate()`:
1. Fold must produce valid state (`validateState` returns null)
2. Lineage node must exist at `meta/lineage/<id>`
3. Version node must exist at `meta/version`
4. Component count ≥ MIN_COMPONENTS (currently 5)
5. Emitted bytes must be deterministic (build twice, same bytes)

## The five ladder layers

The gate measures five layers from the folded state:
- **structure**: components ≥ MIN_COMPONENTS
- **content**: expression references exist (kind=1, non-slot paths)
- **design**: theme node exists with active field
- **style**: geometry keys (x/y/w/h) on structure nodes
- **motion**: motion nodes or clock expressions exist

## Registration

After the template passes the gate, add it to `templates/registry.ts`:
```typescript
import { myTemplate } from './my-template.ts';
// Add to TEMPLATES array
```

## Test

Add a test case to `templates/test.ts` using the existing pattern.

## Token discipline

All visual values (colors, sizes, spacing) must come from the token
set in `ts/design/tokens.ts`. The template builds events that carry
integer values matching the token definitions.
