# Generation Corpus

This directory holds the evidence from every generative loop iteration.
Each file is one `GenerationOutcome` (see `DOCS/GENERATIVE-LOOP.md`).

## Format

Files are named `<timestamp>-<archetype>-<model>.json` and contain:

```json
{
  "briefId": "2026-08-08-landing-001",
  "model": "deepseek-v4-flash",
  "archetype": "landing",
  "events": 42,
  "components": 7,
  "bytes": 2100,
  "gateResult": "pass",
  "refusals": [],
  "userVerdict": "accepted",
  "timestamp": 1723123456000
}
```

## Rules

- Every generation writes an outcome, even on failure
- `gateResult` is mechanical; `userVerdict` is the user's act
- The corpus is evidence, not training data
- A session that reads the corpus before generating has evidence;
  a session that generates without reading is guessing
