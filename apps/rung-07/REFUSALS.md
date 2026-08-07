# rung-07 refusals — named, never guessed

Every construct this rung refuses, by name, with zero bytes appended. The
gate that pins each one is `node --experimental-strip-types --test
apps/rung-07/test-rung-07.ts` (the rung's contract test).

| Construct | Refusal | Pinned by |
|---|---|---|
| Server unreachable | `relay_unreachable` (seam law; zero local bytes) | offline-default test |
| Server refusal | `relay_refused` carrying the server's named reason (seam law) | clone/malformed tests |
| Malformed wire log | `relay_malformed` (400, byte-neutral — relay law) | refusal-hygiene test |
| Unknown project | `clone_unknown_project` (404, byte-neutral — relay-clone law) | refusal-hygiene test |
| A sync adopting bytes the grammar refuses | `replay refused <rule>: <path>` (T23 boot law; log byte-neutral) | adoption-refusal test |
| A sync adopting a body that is not valid v0.1.0 NDJSON (a lying relay, a torn line) | `corrupt_log_line` — the stable FORMAT §1 name every seam uses; the parse detail rides in the refusal's path (zero local bytes; never an uncaught throw) | lying-relay test (lane 25 sweep 5 P1) |
| A conflict | none — merge is automatic (T12); the UI reports, it never asks | same-field conflict test |
| Device identity in the log | none by format — there is no device id (T20); `w` stays `human \| golem \| import` | writer-classes assertion |
| Auto-sync | none by construction — sync is a manual act (T20) | sync is a button |
| A grammar-invalid journaled write | the rule's own name, zero bytes (the journal validates before append) | journal gesture test |
| A rejected document save (disk full, quota, IPC failure) | `persist_failed` — named at the seam, never an unhandled throw; the in-memory log stays authoritative and the next settle point retries | flaky-io test (sweep 7 FINDING 1) |

A refused act appends zero bytes and names the construct.
