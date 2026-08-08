import { callSheetTemplate } from '../templates/call-sheet/document.ts';
import { foldEvents } from '../ts/index.ts';
import { initWasm } from '../ts/canvas/binding.ts';

async function main() {
  await initWasm();
  const log = callSheetTemplate.build();
  const state = foldEvents(log);
  console.log(JSON.stringify(state, null, 2));
}

main().catch(console.error);
