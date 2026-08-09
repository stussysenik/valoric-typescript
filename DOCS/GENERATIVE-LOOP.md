# GENERATIVE LOOP — the factory that makes apps

Status: active, 2026-08-08. The protocol for the generative flywheel: every
app the factory produces feeds back into the factory's quality. The more apps
we build, the more we learn — but only if the loop is closed and the learning
is mechanical, not anecdotal.

The law is `CLAUDE.md`. The mechanism is `DOCS/FACTORY.md`. This file is
the protocol for the generative half of the factory — the part where a model
takes a brief and produces a running app.

## The claim

**Any model, reading the same documents, following the same protocol, produces
apps that pass the same quality gates.** The quality is in the documents, the
gates, and the protocol — never in the model's training data. DeepSeek V4
Flash, Claude, Gemini, GPT — all are replaceable builders. The packet, typed
boundaries, and gates are the control loop.

## The loop

```
brief (prompt | import | template | remix)
  → preserved brief plan (model-agnostic, 650-word floor)
  → information architecture (regions, content, actions, states, responsive rules)
  → document events (NDJSON, FORMAT.md)
  → fold (deterministic, core/pkg WASM)
  → validate (grammar gate: validateState)
   → emit cross-platform wireframe / Haxe projection
   → emit target projection (React | Flutter | Svelte | Vue | Inertia | named future target)
  → responsive check (320/768/1440)
  → runtime evidence gate (regions, content, actions, states, errors)
  → depth gate (templates/gate.ts)
  → delivery (serve | publish)
  → review (user judges the face)
  → accept or refuse (journaled)
  → corpus update (the learning)
```

Every step is typed. Every boundary parses. Every refusal names its rule.

## Input contract: the structured brief

A model does not receive freeform text. It receives a structured brief:

```typescript
interface GenerativeBrief {
  /** What kind of app: landing, tool, hero, dashboard, portfolio, etc. */
  readonly archetype: string;
  /** The derivation: template id, import source, or remix source */
  readonly derivation: { kind: 'template' | 'import' | 'remix' | 'blank'; source: string };
  /** What the user described, in their words */
  readonly description: string;
  /** Design constraints: theme, tokens, responsive targets */
  readonly design: { theme: 'dark' | 'light'; responsive: readonly number[] };
  /** What the user explicitly refused */
  readonly refusals: readonly string[];
  /** Budget: max events, max components, max emitted bytes */
  readonly budget: { maxEvents: number; maxComponents: number };
}
```

The boundary preserves the original description byte-for-byte and derives only
word count, paragraph order, and explicit headings. It does not pretend that
keyword extraction is information architecture. The structure stage must turn
that evidence into a named application plan before mutation; later stages consume
the plan and report evidence against its paths.

A brief without a derivation is a defect — every creation derives from
something (CLAUDE.md §12).

## Generation contract: what the model emits

The model emits **events**, not JSX, not CSS, not HTML. Events are the
universal currency. The events must:

1. Be valid NDJSON per `DOCS/FORMAT.md`
2. Fold to a valid state (`validateState` returns null)
3. Use writer `"golem"` for model-generated events
4. Carry monotonic dense sequence numbers starting at 0
5. Use only integer field values (no floats, CONSTRUCTIVE_MODELING.md)

A model that emits JSX is building a React app. A model that emits events
is building a Valoric document. The difference is the moat.

The first surface emitted from that document is the cross-platform wireframe and its Haxe
projection. It is the stable visual explanation of the IR: regions, relationships, states,
and treatment decisions are inspectable before a target runtime is chosen. Target emitters
are variables after this seam. They may introduce target-specific code or refuse a capability,
but they must not fork the document model or replace the Haxe understanding of the artifact.

## Quality contract: the depth gate

Before delivery, every generated artifact passes:

| Check | Gate | Failure mode |
|---|---|---|
| Grammar | `validateState(fold(log))` returns null | `template_folds_invalid` |
| Lineage | derivation chain recorded in meta/lineage/ | `template_not_derived` |
| Version | version recorded in meta/version | `template_missing_version` |
| Depth | component count ≥ MIN_COMPONENTS | `template_below_depth` |
| Determinism | `fold(build()) === fold(build())` | `template_deterministic_drift` |
| Tokens | all colors/sizes from ts/design/tokens.ts | grep gate |
| Responsive | readable at 320/768/1440 | overflow/clip refusal |
| Information architecture | every named region has a document path and role | `artifact_region_missing` |
| Content | required content and non-placeholder labels exist | `artifact_content_missing` |
| Runtime states | requested empty/loading/error/disabled states are reachable | `artifact_state_missing` |
| Actions | primary actions have a reachable result and recovery path | `artifact_action_unreachable` |
| Runtime | no visible unbound refusal or broken mount | `artifact_runtime_failed` |

A generated app that fails any gate is refused with a named reason, never
delivered with a disclaimer.

## Token enforcement gate

The token seam (`ts/design/tokens.ts`) is the closed set. The grep gate:

```sh
# Find hex color literals outside the token seam
grep -rn '#[0-9a-fA-F]\{3,6\}' ts/ templates/ apps/ \
  --include='*.ts' --include='*.css' \
  | grep -v 'tokens.ts' \
  | grep -v 'test-' \
  | grep -v '\.d\.ts'
# Exit 0 = clean; any output = defect
```

This gate is wired into `verify.sh` as the design-lint leg.

## Feedback contract: how refusals improve the next generation

Every accept and every refusal is journaled:

```typescript
interface GenerationOutcome {
  readonly briefId: string;
  readonly model: string;
  readonly events: number;
  readonly components: number;
  readonly bytes: number;
  readonly gateResult: 'pass' | 'fail';
  readonly refusals: readonly { rule: string; path: string }[];
  readonly userVerdict: 'accepted' | 'refused' | 'pending';
  readonly timestamp: number;
}
```

The corpus is not training data — it is evidence. Each outcome answers:
- Did the model produce a valid document?
- Did the depth gate pass?
- Did the user accept the face?
- What was refused and why?

### Reveal journaling — the loop's second input

Conversations are corpus inputs too. Every reveal — a verdict, a finding, a
user turn that changes anything — is a record of kind `reveal` carrying the
mechanism it changes: `prompt | gate | spec-requirement | refusal-rule |
brief`. A reveal that names no mechanism is refused (`loop_unmechanized`);
prose-only learning is a defect. Landing a lesson is a red-first diff to the
named mechanism through the openspec machinery — a spec requirement, a gate,
a refusal rule, or a prompt — never a note. Sessions read the corpus and the
last lessons delta before acting; acting without reading is guessing
(`CLAUDE.md` §15). The full contract: `openspec/changes/agentic-loop/`.

### Learning placement

The loop separates three kinds of learning so runtime evidence cannot silently rewrite the
IR:

| Layer | Learns | Lands in | Falsifier |
|---|---|---|---|
| Atomic | grammar, replay, convergence, typed refusals | Rust, format, specs, gates | invalid fold, nondeterministic replay, or unnamed refusal |
| Workbench | treatments, interaction patterns, style vocabulary, wireframe conventions | versioned Haxe workbench and projection fixtures | a user cannot understand or revise the treatment |
| Runtime | acceptance, latency, reachable states, recovery, target gaps | corpus, runtime gates, prompts, projection policies | emitted app fails its declared journey or loses the trace |

External reading, model output, and books are evidence inputs. They are not hidden training
state and they do not change canonical semantics without a red-first requirement and gate.
Every generated application records the Haxe projection identity alongside target outputs so a
target switch remains a projection change rather than a rewrite.

## Corpus contract: the learning

The corpus lives at `tasks/corpus/` (one JSON file per generation outcome).
The factory reads the corpus to answer:
- What archetypes have the highest acceptance rate?
- What refusal rules fire most often?
- Which model produces the fewest refusals?
- What is the average component count per archetype?

These are mechanical reads, not inferences. A session that reads the corpus
before generating has evidence; a session that generates without reading the
corpus is guessing.

## The flywheel

```
more apps → more corpus → better prompts → fewer refusals → higher quality
           ↑                                                          ↓
           └──── user accepts → evidence → corpus ←── user refuses ──┘
```

The flywheel compounds when:
1. Every generation goes through the same gate (consistency)
2. Every outcome is recorded in the corpus (memory)
3. Every new generation reads the corpus (learning)
4. Every refusal names its rule (debuggability)

The flywheel stalls when:
1. Models bypass the gate (no quality signal)
2. Outcomes are not recorded (no memory)
3. Models ignore the corpus (no learning)
4. Refusals are unnamed (no debuggability)

## Model-agnostic discipline

The protocol is model-agnostic by design:
- The brief is structured, not freeform
- The output is events, not model-specific text
- The gate is mechanical, not aesthetic
- The corpus is evidence, not training data

A model swap changes the builder, not the protocol. DeepSeek V4 Flash at
night, Claude during the day, Gemini in parallel — all use the same brief,
emit the same events, pass the same gates, and feed the same corpus.

## Explicitly NOT this file's scope

- The golem's prompt engineering (model-specific, lives in prompts/)
- The UI for the generative panel (shell concern, ts/workspace/)
- Template authoring (DOCS/APP-LADDER.md, templates/ directory)
- The relay sync protocol (DOCS/FORMAT.md §6)
- Pricing and billing (DOCS/PRODUCT-STRATEGY.md)

## NOT PROVEN

- The corpus directory does not exist yet
- The grep gate for token enforcement is not wired into verify.sh
- The structured brief type is specified here, not implemented
- The flywheel has not been observed in practice
- The acceptance rate across models has not been measured
- The loop's mechanics (reward journaling, the lessons delta, the dogfooding
  rollout, evidence-driven planning) are proposed in
  `openspec/changes/agentic-loop/` and made law in `CLAUDE.md` §15; their
  implementation is NOT BUILT
