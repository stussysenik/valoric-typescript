# ts/golem/ — the generative/agent interface (car-part: mcp)

OWNS:
The single authority for turning a natural-language brief into a typed document
diff, deterministically offline. `index.ts` — `propose(prompt, currentState, apiKey?)`
and `proposeApp(brief, apiKey?)` (both `Promise<Op>`); `diffStates(current, target)`;
the frozen prompt tape `FROZEN_PROMPTS` (20) and `MOCK_TAPE`; showcase prompt sets
`SHOWCASE_FROZEN_PROMPTS`/`_B`; types `Refusal`, `GenerativeBrief`. Routes
Cerebras → Groq → Modal → local tape. `brief.ts` — `ShowcaseBrief`, `BriefSection`,
`BriefRefusal`, `SHOWCASE_BRIEF`, `SHOWCASE_BRIEF_B`, `validateBrief(brief)` (rules:
`brief_empty`, `brief_too_long`, `brief_unknown_refusal`, `brief_too_few_sections`).
`run-measurement.ts` / `ts/gl-rate.ts` — the rejection-rate leg (`propose` over
`FROZEN_PROMPTS`, validate each op via `validateOpAgainstState`, print the rate).
Imports `initWasm`, `hashOp` from `ts/canvas/binding.ts`.

REFUSES:
- A test process stays keyless regardless of the developer's shell
  (`isTestProcess()` is the single switch; `VALORIC_MOCK=1` opts the CLI into the
  same keyless path).
- Refuses to treat generated code volume as success.
- Refuses non-State-shaped output (`cleanJsonResponse` + strict `JSON.parse`; a bad
  parse throws `Failed to parse … response as JSON`).
- A proposal that fails `validateOpAgainstState` is a refusal, not an accept.
- Does not read `.env.local` or `process.env` keys when `isTestProcess()` /
  `forceMock()`.

INTERFACE:
Neighbors call:
- `import { propose, proposeApp, diffStates, FROZEN_PROMPTS, MOCK_TAPE }
  from './golem/index.ts'`
- `propose(prompt: string, currentState: State, apiKey?: string): Promise<Op>`
- `proposeApp(brief: GenerativeBrief, apiKey?: string): Promise<Op>`
- Validation: `import { validateOpAgainstState } from './canvas/binding.ts'`
- Briefs: `import { validateBrief, SHOWCASE_BRIEF } from './golem/brief.ts'`

DONE-LIST:
Mechanically proven, with gates:
- `node --experimental-strip-types ts/gl-rate.ts` — rejection rate measured over 20
  frozen prompts, offline, printed as the number it is.
- `node --experimental-strip-types --test ts/test-gl-rate.ts` — counting law (named
  refusals + errors both count, passes don't) + frozen-tape pin.
- `node --experimental-strip-types --test tests/ir/golem/output-shape.test.ts`
  (IR-6) — `propose`/`proposeApp` emit State-shaped diffs; `toApp` converts all
  golden prompts.
- `node --experimental-strip-types --test tests/golem/brief.test.ts` (GS-1) —
  `validateBrief` boundary.
- `node --experimental-strip-types --test ts/test-mvp.ts` — a proposal accepts
  through the log with `w:"golem"`; a refusal is byte-neutral and named.
