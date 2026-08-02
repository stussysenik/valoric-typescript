# Tasks: golem

One commit per task. One `tasks/session.log` line per commit.

Release: **v0.7.0**, target 2027-02-28 (`DOCS/ROADMAP.md`).

## 1. The grammar gate

- [ ] 1.1 `core/src/grammar.rs` — validate an op: path validity, field types, integers
      only, expression well-formedness, depth bound. Returns a named refusal carrying
      the rule and the offending path. **The same function validates human ops.**
- [ ] 1.2 **Gate:** a human op and a golem op with the same defect produce the identical
      refusal; `core/` references no model, provider, prompt, or endpoint.

## 2. Byte-neutral refusal

- [ ] 2.1 Validate the whole proposal before any append. Nothing partial lands.
- [ ] 2.2 **Gate:** a document serialized before and after a refused four-op proposal
      whose third op is invalid is byte-identical, and the refusal names the third.

## 3. The golem field

- [ ] 3.1 `ts/golem/` — a sentence in, proposed ops out, one provider behind one
      interface at the shell layer. First token under 1s (`DOCS/PRODUCT.md`).
- [ ] 3.2 **Gate:** an accepted proposal is one op and one ⌘Z; the shell holds no
      proposal state across a render.

## 4. The refusal is readable from the log

- [ ] 4.1 The refusal record is log data, not a UI string.
- [ ] 4.2 **Gate:** with no other record available, three refusals, their rules, their
      paths, and their wall-clock positions are recovered from the log alone.

## 5. The honest measurement

- [ ] 5.1 Freeze the prompt set — twenty sentences written by the user against a real
      document, frozen **before** the first measurement.
- [ ] 5.2 **Gate:** `verify.sh` prints the measured rejection rate as a number, whatever
      it is. A later grammar loosening requires a dated decision entry naming the rate
      before and after.

## Parked (user sittings)

- `DECIDE` — which model and where the key lives (confidence 0.7; the user owns it).
- `DECIDE` — the twenty frozen prompts. **The user writes them.** Freezing them before
  the first measurement is what makes the number honest.
- `REVIEW` — whether a refusal reads as an error or as an offer. A face decision.
