# Generative Quality Contract

This rule governs every model-generated artifact: templates, rung apps, golem
proposals, and any code that a model writes for the user's document.

## The depth ladder

Every generation must cover these layers in order:
1. **Structure** — layout tree, component hierarchy, frame containment
2. **Content** — real text, real labels, real data shapes (never lorem ipsum)
3. **Design system** — tokens from `ts/design/tokens.ts` only
4. **Style** — geometry (x/y/w/h), visual treatment, professional density
5. **Motion** — transitions, hover states, micro-interactions (when applicable)

A generation that skips a layer is incomplete. A generation that invents tokens
outside the closed set is a defect.

## Token enforcement

The grep gate for token compliance:
- No hex color literals (#xxx, #xxxxxx, 0xNNNNNN) outside `ts/design/tokens.ts`
- No px literals outside `ts/design/tokens.ts` and `DESIGN.md`
- No `rgb()`, `rgba()`, `hsl()` calls outside the token seam
- Colors are referenced by token name, never by value

## Determinism

Every generated artifact is deterministic: `fold(build()) === fold(build())`.
The template depth gate (`templates/gate.ts`) enforces this for templates.
Golem proposals are deterministic by construction (same events → same fold).

## Refusal quality

Every refusal names:
- The rule that was violated (a string, not a code)
- The path where the violation occurred
- Zero bytes changed in the document

A refusal without a name is a bug in the grammar, not a product state.

## Responsive contract

Every emitted surface is verified at three widths:
- 320px (phone)
- 768px (tablet)
- 1440px (desktop)

No accidental overflow, no clipped content, no unreachable actions.
Unsupported constraints become named refusals.

## NOT PROVEN

The visual quality of generated output is always NOT PROVEN until the user
judges it. An agent serves the face and stops. The depth gate, determinism
gate, and responsive gate are mechanical; the aesthetic verdict is the user's.
