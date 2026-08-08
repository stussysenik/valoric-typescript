# Templates — tasks

Owner: no lane owns `templates/**` today (LAUNCH-01: "no lane of its own yet").
This change files an ownership note for PM-03; until a lane is named, spot
sessions implement from these tasks. Each task closes only when its `Verify:`
command exits 0. Red first: `templates/test.ts` lands before the code it gates.

## 1. The change

- [x] 1.1 `proposal.md` ships: the strongest objection, the user need, the
      artifact, the refusal list, the open questions, and the `NOT PROVEN` list.
  - Verify: `bash -lc 'test -f openspec/changes/templates/proposal.md && grep -q "no first instance" openspec/changes/templates/proposal.md && grep -q "template_not_registered" openspec/changes/templates/proposal.md && grep -q "NOT PROVEN" openspec/changes/templates/proposal.md'`
- [x] 1.2 `specs/templates/spec.md` ships: the canonical-state clause, the ADDED
      Requirements with one Scenario each, the refusal names, and the out-of-scope
      list.
  - Verify: `bash -lc 'test -f openspec/changes/templates/specs/templates/spec.md && grep -q "## ADDED Requirements" openspec/changes/templates/specs/templates/spec.md && grep -q "#### Scenario:" openspec/changes/templates/specs/templates/spec.md && grep -q "template_below_depth" openspec/changes/templates/specs/templates/spec.md'`

## 2. The registry and the gate

- [x] 2.1 `templates/model.ts` ships the typed template record: `id`, `rung`,
      `root`, `build()`, `describe()`; the closed `TemplateLadder` layers
      (structure, content, design system, style, motion); the lineage-version
      constants the gate pins. Red first: `templates/test.ts` fails to import
      before this file lands.
  - Verify: `bash -lc 'test -f templates/model.ts && grep -q "meta/template" templates/model.ts && grep -q "TemplateLadder" templates/model.ts'`
- [x] 2.2 `templates/gate.ts` ships the depth gate: fold -> validateState ->
      lineage -> version -> emit -> component count -> ladder record ->
      determinism re-emit -> `NOT PROVEN` print. Every refusal names its rule
      (`template_missing_version`, `template_not_derived`,
      `template_folds_invalid`, `template_below_depth`,
      `template_deterministic_drift`, `template_not_registered`,
      `template_unnamed_refusal`). Red first: the corrupt/underived/shallow
      probes in `templates/test.ts` fail before this file lands.
  - Verify: `bash -lc 'test -f templates/gate.ts && grep -q "template_below_depth" templates/gate.ts && grep -q "template_not_derived" templates/gate.ts'`
- [x] 2.3 `templates/test.ts` ships the gate suite: registry refusal,
      version/lineage/fold refusals, depth floor, determinism, ladder-union
      completeness, honest `NOT PROVEN` print — all headless.
  - Verify: `node --experimental-strip-types --test templates/test.ts`
- [x] 2.4 `templates/registry.ts` ships the closed registry and the union gate
      over the shipped set.
  - Verify: `bash -lc 'test -f templates/registry.ts && grep -q "TEMPLATES" templates/registry.ts'`

## 3. The first templates (one per verb family)

- [x] 3.1 `templates/landing.ts` — the landing template, born rung-01 (point):
      main/section/div tree, `theme:active` node (design system), integer
      geometry, a display expression (content). Derivation node names rung 1.
  - Verify: `bash -lc 'test -f templates/landing.ts && grep -q "rung-01" templates/landing.ts'` + the depth gate on `landing` green.
- [x] 3.2 `templates/tool.ts` — the interactive-tool template, born rung-02
      (wire): button wired to a count node, display readback, clock. Derivation
      node names rung 2.
  - Verify: `bash -lc 'test -f templates/tool.ts && grep -q "rung-02" templates/tool.ts'` + the depth gate on `tool` green.
- [x] 3.3 `templates/hero.ts` — the motion-hero template, born rung-03 (motion):
      clock + one typed motion on the hero box, styled geometry. Derivation node
      names rung 3.
  - Verify: `bash -lc 'test -f templates/hero.ts && grep -q "rung-03" templates/hero.ts'` + the depth gate on `hero` green.

## 4. The close

- [x] 4.1 Every task gate above exits 0 on a settled tree, `npx oxlint templates/`
      exits 0, and `tsc --noEmit` stays at zero.
  - Verify: `bash -lc 'npx oxlint templates/ && node --experimental-strip-types --test templates/test.ts'`
- [x] 4.2 The register records the close: session.log line, state.json
      next/parked/not_proven fold, and the `NOT PROVEN` list (text, the tenth
      template, generation depth, visual verdicts).
  - Verify: `bash -lc 'grep -q "templates" tasks/session.log && grep -q "templates" tasks/state.json'`
