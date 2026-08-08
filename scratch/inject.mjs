import fs from 'node:fs';

let code = fs.readFileSync('ts/golem/index.ts', 'utf8');
const state = fs.readFileSync('scratch/call_sheet_state.json', 'utf8');

// Insert into FROZEN_PROMPTS
code = code.replace(
  /"a weather dashboard page showing the current temperature and a button to refresh"/,
  `"a weather dashboard page showing the current temperature and a button to refresh",\n  "a production call sheet for a film with schedule, cast, and departments"`
);

// Insert into MOCK_TAPE
code = code.replace(
  /"a weather dashboard page showing the current temperature and a button to refresh": {/,
  `"a production call sheet for a film with schedule, cast, and departments": ${state.trim()},\n  "a weather dashboard page showing the current temperature and a button to refresh": {`
);

fs.writeFileSync('ts/golem/index.ts', code);
