# Design: golem — the model proposes, the grammar disposes

> **Change:** golem
> **Release:** v0.7.0 — "the golem proposes"
> **Status:** design complete
> **Depends on:** expr closed and gate-green

## Overview

The golem change puts a model behind the `w: "golem"` writer tag that has existed since the ledger. A model proposal is an ordinary op, validated by the same grammar gate a human edit faces, and committed through the identical path. There is no proposal subsystem, no staging area, and no second code path.

## Architecture

### The Unified Path

```
┌─────────────────────────────────────────────────────────────┐
│                    User Sentence                              │
│  "Move the red box to the right of the blue one"              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Model Call (Shell Layer)                    │
│  - Sends sentence to model provider                           │
│  - Receives proposed ops back                                 │
│  - NEVER touches core                                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Grammar Validation                          │
│  - Same rules as human edits                                  │
│  - Path validity, field types, integers only                  │
│  - Expression well-formedness, depth bound                    │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────────────┬───────────────────────┐
              ▼                       ▼                       
      ┌───────────────┐       ┌───────────────┐
      │   REFUSED      │       │    ACCEPTED    │
      │   (byte-      │       │   (append as   │
      │   neutral)    │       │   w: "golem")  │
      └───────────────┘       └───────────────┘
```

**Core Principle:** A proposal is an ordinary op with `w: "golem"`. It goes through the identical grammar gate a human's drag faces.

## Model Integration

### Shell Layer Only

```
┌─────────────────────────────────────────────────────────────┐
│                    TypeScript Shell                            │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  Model Service                                          │  │  │
│  │  - Provider interface                                    │  │  │
│  │  - Sentence → Proposed Ops                               │  │  │
│  │  - NO core knowledge                                     │  │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Rust Core                                  │
│  - Log, Fold, Grammar, State                                │
│  - NO model knowledge                                        │
│  - NO provider, prompt, API endpoint references                │
└─────────────────────────────────────────────────────────────┘
```

### Model Service Interface

```typescript
// ts/golem/service.ts

interface ModelProvider {
    propose(sentence: string, context: ProposalContext) -> Promise<Proposal>;
}

interface ProposalContext {
    // Current document state for context
    state: State;
    // Recent ops for context
    recentOps: Op[];
    // Available paths
    paths: Path[];
}

interface Proposal {
    ops: Op[];           // Proposed ops
    explanation: string; // Human-readable explanation
}

class GolemService {
    private provider: ModelProvider;
    
    async propose(sentence: string): Promise<ProposalResult> {
        const context = this.buildContext();
        const proposal = await this.provider.propose(sentence, context);
        
        return this.validateProposal(proposal);
    }
    
    private validateProposal(proposal: Proposal): ProposalResult {
        // Validate each op against grammar
        const validation = grammar.validateOps(proposal.ops);
        
        if (validation.valid) {
            return { 
                status: 'accepted', 
                ops: proposal.ops,
                explanation: proposal.explanation 
            };
        } else {
            return { 
                status: 'refused', 
                ops: proposal.ops,
                explanation: proposal.explanation,
                refusals: validation.errors
            };
        }
    }
}
```

### Provider Selection

**Recommendation:** One provider behind one interface, chosen for latency (first token under 1s).

```typescript
// ts/golem/providers.ts

class OpenAIProvider implements ModelProvider {
    private apiKey: string;
    private model: string;
    
    async propose(sentence: string, context: ProposalContext): Promise<Proposal> {
        // Call OpenAI API
        // Parse response into ops
        // Return proposal
    }
}

// Interface allows swapping providers
let provider: ModelProvider = new OpenAIProvider(apiKey);
```

**Decision:** User owns the provider choice. The interface is minimal.

## Proposal Flow

### User Interaction

```typescript
// In shell
async function handleGolemInput(sentence: string) {
    const result = await golemService.propose(sentence);
    
    if (result.status === 'refused') {
        // Show refusal on screen
        showRefusal(result.refusals, result.explanation);
    } else {
        // Accept proposal
        for (const op of result.ops) {
            core.append(op);
        }
    }
}
```

### Refusal Display

```typescript
interface RefusalDisplay {
    rule: string;      // Which grammar rule was violated
    path: Path;       // Offending path
    message: string;  // Human-readable message
    suggestion: string; // How to fix (if any)
}

function showRefusal(refusals: ValidationError[], explanation: string) {
    // Display on screen:
    // "Proposal refused: [rule] at [path] - [message]"
    // "The model proposed an invalid edit."
    // "Reason: [explanation]"
}
```

## Grammar Gate

### Validation Rules

The grammar validates proposed ops against the same rules human ops face:

```rust
// core/src/grammar.rs

pub fn validate_op(op: &Op) -> Result<(), ValidationError> {
    // Path validity
    validate_path(&op.path)?;
    
    // Field types
    validate_field_types(op)?;
    
    // Integer-only
    validate_integers(op)?;
    
    // Expression well-formedness
    validate_exprs(op)?;
    
    // Depth bound
    validate_depth(op)?;
    
    Ok(())
}

pub fn validate_ops(ops: &[Op]) -> ValidationResult {
    let mut errors = Vec::new();
    
    for (i, op) in ops.iter().enumerate() {
        if let Err(e) = validate_op(op) {
            errors.push(ValidationError {
                op_index: i,
                error: e,
            });
        }
    }
    
    ValidationResult {
        valid: errors.is_empty(),
        errors,
    }
}
```

### Error Reporting

```rust
pub enum ValidationError {
    InvalidPath(PathBuf),
    UnknownField(PathBuf, String),
    NonIntegerValue(PathBuf),
    InvalidExpr(PathBuf, ExprError),
    DepthExceeded(PathBuf),
    // ...
}
```

**Invariant:** Refusal names the rule and the path, readable from the log alone.

## Acceptance

### Ordinary Commit

```typescript
// Accepting a proposal
function acceptProposal(ops: Op[]) {
    for (const op of ops) {
        // Tag with golem writer
        const golemOp = { ...op, w: 'golem' };
        core.append(golemOp);
    }
}
```

**Invariant:** An accepted proposal is one op with `w: "golem"`, undoable with one ⌘Z like anything else.

### Undo Behavior

```typescript
// User presses ⌘Z after accepting a proposal
core.undo();

// The golem ops are reversed
// Document returns to pre-proposal state
// One undo reverses the entire proposal
```

## Rejection Rate Measurement

### The Honest Gate

```typescript
// In verify.sh or test suite
async function measureRejectionRate() {
    const prompts = loadFrozenPromptSet();
    let refused = 0;
    
    for (const prompt of prompts) {
        const result = await golemService.propose(prompt);
        if (result.status === 'refused') {
            refused++;
        }
    }
    
    const rate = refused / prompts.length;
    console.log(`Rejection rate: ${rate.toFixed(2)}`);
    
    // Gate prints the rate, whatever it is
    return rate;
}
```

**Critical:** If the grammar refuses so often that the loop is annoying rather than magic, the grammar is too tight. This finding ships as a dated decision, not as a quiet retune.

### Frozen Prompt Set

**Recommendation:** Twenty sentences the user writes themselves against a real document, frozen before the first measurement.

```typescript
// DOCS/GOLEM_PROMPTS.md
const FROZEN_PROMPTS = [
    "Move the red box to the right of the blue box",
    "Make the header twice as wide",
    "Center the button horizontally",
    "Create a copy of the card and place it below",
    // ... 16 more
];
```

**Invariant:** The prompt set cannot be changed to game the rejection rate.

## File Structure

```
ts/
└── golem/
    ├── service.ts       # Model service
    ├── providers/
    │   ├── base.ts      # Provider interface
    │   └── openai.ts    # OpenAI implementation
    ├── validation.ts    # Client-side validation (optional)
    └── index.ts         # Golem entry

core/
└── src/
    └── grammar.rs      # Validation (NO model knowledge)
```

## Gates

### Refusal Gate

```typescript
test('refusal is byte-neutral', () => {
    const initialBytes = core.serialize();
    const initialState = core.fold();
    
    // Propose something invalid
    const result = await golemService.propose('invalid edit');
    
    assert.equals(result.status, 'refused');
    
    // Document unchanged
    const finalBytes = core.serialize();
    const finalState = core.fold();
    
    assert.equals(finalBytes, initialBytes);
    assert.deepEqual(finalState, initialState);
});
```

### Partial Refusal Gate

```typescript
test('partly-valid proposal is refused whole', () => {
    // Proposal with 4 ops, 3rd is invalid
    const result = await golemService.propose('mixed valid/invalid');
    
    assert.equals(result.status, 'refused');
    assert.equals(result.refusals.length, 1); // Only the invalid one
    assert.equals(result.refusals[0].op_index, 2); // 3rd op (0-indexed)
    
    // No ops applied
    const state = core.fold();
    assert.deepEqual(state, initialState);
});
```

### Core Ignorance Gate

```bash
# No model knowledge in core
grep -r "model\|provider\|prompt\|api" core/ --include="*.rs" -i | grep -v test
# Should find zero matches
```

### Rejection Rate Gate

```bash
# In verify.sh
rate=$(measure_rejection_rate)
echo "golem rejection rate: $rate"
# Prints whatever the rate is, even if high
```

### Acceptance Gate

```typescript
test('accepted proposal is one undo', () => {
    const initialState = core.fold();
    
    const result = await golemService.propose('valid edit');
    assert.equals(result.status, 'accepted');
    
    // Apply ops
    for (const op of result.ops) {
        core.append(op);
    }
    
    // One undo should reverse
    core.undo();
    
    assert.deepEqual(core.fold(), initialState);
});
```

## NOT PROVEN

- Model quality and capability
- Rejection rate in practice
- User experience of model interaction
- Performance of model calls
- Cost of model usage

## Implementation Order

1. Model provider interface
2. Proposal context building
3. Grammar validation extension (if needed)
4. Refusal display
5. Acceptance flow
6. Rejection rate measurement
7. Frozen prompt set
8. All gates

## Dependencies on Other Changes

- **expr:** Must be complete and gate-green (provides expression validation)
- **emit-react:** Recommended but not required (provides emit target)
- **verbs:** Must be complete and gate-green (provides wire and motion data)
- **canvas:** Must be complete and gate-green (provides shell pattern)
- **ledger:** Must be complete and gate-green (provides core)

## Open Questions (from proposal)

1. **Model and key location:** One provider, chosen for latency
   - **Status:** User decision — DECISE sitting required
   
2. **Fixed prompt set:** User-written, frozen before measurement
   - **Status:** Decided — 20 prompts, cannot be gamed
   
3. **Refusal display:** Error or offer
   - **Status:** Face decision — REVIEW sitting required