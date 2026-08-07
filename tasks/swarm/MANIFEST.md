# SWARM MANIFEST — the 12-lane board

Single source of truth for the parallel factory. `tasks/swarm/PROTOCOL.md` is the law
of the swarm; this file is the allocation. Regenerate dossiers and budgets after edits:
`node tasks/swarm/gen.mjs`. `check-swarm.mjs` refuses drift.

The launch phrase is: **"continue working on the product, you're agent X"** (X =
01..12). Each session owns one slice and stops.

## The board

| id | lane | mission | owned paths | deps | status | first slice |
|---|---|---|---|---|---|---|
| 01 | specification authority | Validate every new change against the implementation-ready contract; own all change documents | openspec/changes/**; openspec/SPEC-CONTRACT.md | — | READY | audit model-contract |
| 02 | Rust document core | Implement grammar, fold, merge, durability, and core property tests | core/** | 01 | READY | next approved core task |
| 03 | relay and persistence | Implement server relay and stores with headless tests | server/** | 01,02 | READY | next approved persistence task |
| 04 | TypeScript algebra and adapters | Implement TypeScript bindings, golem boundary, importers, emitters, and pure tests | ts/** | 01,02 | READY | next approved TS task |
| 05 | application surfaces | Implement launch, media, rung, and model-contract application logic with unit/integration tests | apps/** | 01,04 | READY | model-contract corpus |
| 06 | desktop surface | Implement Tauri integration and desktop persistence; no GUI verification by default | src-tauri/** | 02,03 | READY | next approved desktop task |
| 07 | shell and canvas | Implement shell documentation and headless view-state logic; canvas code remains with the TypeScript lane | DESIGN.md | 01,04 | READY | next approved shell task |
| 08 | test harness | Implement standalone test fixtures and test-only utilities | tests/**; ui/tests/** | 01 | READY | inventory test harness |
| 09 | cumulative gates | Own verify.sh and swarm checks; run cumulative headless gates only | verify.sh; package.json; tasks/swarm/check-swarm.mjs; tasks/swarm/gen.mjs | 01 | READY | wire spec-contract gate |
| 10 | durable register | Record checkpoints and state; never invent implementation claims | tasks/state.json; tasks/session.log; tasks/SESSION.json; tasks/SESSION.md; tasks/swarm/budget/** | — | READY | fold next checkpoint |
| 11 | dispatch and audit | Route ownership, audit robustness, and maintain reports without product-code writes | tasks/swarm/reports/** | 01 | READY | audit next refusal |
| 12 | scholarship and decisions | Read external and sibling sources; maintain readings and proposed decisions; no implementation or GUI work | DOCS/**; CLAUDE.md; CODEX.md; GEMINI.md; AGENTS.md | — | READY | record 12-agent ruling |

## Ownership law

- Single writer per path. `owned paths` is the complete write right for a lane.
- A path not owned by the current lane is read-only. If a slice needs it, file an
  ownership note and stop.
- `pnpm factory close` is the sanctioned writer for task ticks and register records.
- Lane 01 owns all change documents so specs cannot drift away from implementation.
- No lane opens a GUI, calls browser/MCP tooling, or performs visual verification
  without an explicit user request.
