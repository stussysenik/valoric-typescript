# Tasks: Production Call Sheet First Patient

## Lane 04 (Core / Apps)

1. Create the Call Sheet Template
   - [x] 1.1 `templates/call-sheet/document.ts`: Create a multi-section call sheet document (Header, Schedule, Cast, Departments) using the text-in-document grammar (`content:`). — ticked 2026-08-08 by agent A, evidence: `test -f templates/call-sheet/document.ts` exit 0; the file's four sections (sheet/header + content:, sheet/schedule + content:, sheet/cast + content:, sheet/deps + content:) carry text-in-document grammar; `pnpm check` green on the watched run.
   - [x] 1.2 `templates/registry.ts`: Register the new template. — ticked 2026-08-08 by agent A, evidence: `templates/registry.ts` imports `callSheetTemplate` and lists it in `TEMPLATES` (byId resolves it); `pnpm check` green.
   - Verify: `pnpm check` and check `templates/call-sheet/document.ts` exists.

2. Generative Golem Integration
   - [x] 2.1 The Golem prompt logic should map production requests to this new template. — ticked 2026-08-08 by agent A, evidence: `ts/golem/index.ts` maps "a production call sheet for a film with schedule, cast, and departments" to `meta/template/call-sheet` {rung: 4}; `node --experimental-strip-types --test ts/test-golem-route.ts` printed fail 0; app-runs proxy: `pnpm check` green + the launch face served (HTTP 200) per the 20:0x session record.
   - Verify: The app can run locally without crashing.
