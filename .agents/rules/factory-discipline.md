# Factory Discipline — workspace rules

These rules apply to every agent session on this workspace, regardless of model.
The law is `CLAUDE.md`. The mechanism is `DOCS/FACTORY.md`.

## Boot sequence

Every session reads, in order:
1. `CLAUDE.md` — the law
2. `AGENTS.md` — the shared bootstrap
3. `DOCS/AGENT-REASONING.md` — the -1→0→1 contract
4. `tasks/state.json` — where the build stands
5. `DESIGN.md` — the face earns its tokens (for any UI work)
6. `DOCS/PICKUP.md` — the five-minute start

## Design system enforcement

Every UI surface must consume tokens from `ts/design/tokens.ts`. The token set
is closed (DESIGN.md). A hex literal, a px literal, or a color name outside
the token seam is a defect.

- Colors: `DARK_COLOR` / `LIGHT_COLOR` maps — 12 tokens each
- Type: `TYPE` — 6 sizes (display/title/heading/body/label/caption)
- Spacing: `SPACING` — 9 values (2/4/8/12/16/24/32/48/64)
- Radius: `RADIUS` — 5 values (control/card/panel/dialog/pill)
- Motion: `MOTION` — 5 durations (instant/fast/base/slow/deliberate)
- Stroke: `STROKE` — 2 widths (hairline/selected)

A new token is a decision, not a convenience.

## Constructive data modeling

Invalid states are unrepresentable by construction (`DOCS/CONSTRUCTIVE_MODELING.md`).
Parse at boundaries. No floats for layout. No `any`, no `as` outside parser boundaries.

## Generative output quality

Every generated app, template, or component must pass before delivery:
1. Grammar-valid fold (the core's `validateState` returns null)
2. Component count ≥ MIN_COMPONENTS (templates/model.ts)
3. Deterministic: build twice, same bytes
4. Responsive: readable at 320/768/1440 px
5. Named refusals: every rejection names the rule and path
6. Token-only: no literal colors, sizes, or durations outside the seam

## The face law (CLAUDE.md §9)

Held beside Figma, Resolve, or Linear, a screenshot that reads as a generic
web page has failed. Professional tool, never a hobbyist toy. "It's early" is
not a defense. An agent never self-certifies the face — serve it and stop.

## Velocity over scope

The moat is velocity (CLAUDE.md §10). A feature that slows the next ten features
is negative value. One vertical slice, red before green, smallest correct change.

## Session hygiene

- Nothing load-bearing lives in chat (CLAUDE.md §8)
- Verdicts go to disk the same session, dated
- One commit per closed phase (GIT-PROTOCOL.md T38)
- Gates print what they did NOT prove
- No visual gate is self-certified
