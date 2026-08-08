# Tasks: Production Call Sheet First Patient

## Lane 04 (Core / Apps)

1. Create the Call Sheet Template
   - [ ] 1.1 `templates/call-sheet/document.ts`: Create a multi-section call sheet document (Header, Schedule, Cast, Departments) using the text-in-document grammar (`content:`).
   - [ ] 1.2 `templates/registry.ts`: Register the new template.
   - Verify: `pnpm check` and check `templates/call-sheet/document.ts` exists.

2. Generative Golem Integration
   - [ ] 2.1 The Golem prompt logic should map production requests to this new template.
   - Verify: The app can run locally without crashing.
