import { journalGeneration } from "../tasks/corpus/journal.mjs";
const r = journalGeneration("d", {});
const p: string = r.ok.path;
console.log(p);
