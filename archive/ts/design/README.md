# ts/design/ — design tokens (car-part: studio)

OWNS:
The single token seam: every color and size the surface paints. `tokens.ts` owns
the theme maps (`DARK_COLOR`, `LIGHT_COLOR`, `ColorToken`), the theme switch
(`setTheme`), the color resolvers (`css()`, `rgba()`, `gridLine`), the type ramp
(`TYPE`, `TypeToken`, `font()`), spacing (`SPACING`, `SpacingToken`), radius
(`RADIUS`, `RadiusToken`), motion durations (`MOTION`, `MotionToken`), and stroke
widths (`STROKE`, `StrokeToken`). Tokens are integers — colors packed `0xRRGGBB`,
sizes px, durations ms (constructive modeling, no ranges/ratios). `DESIGN.md` is
the authority; a hex or px literal outside this seam is a defect.

REFUSES:
- Will not carry a range or a ratio — tokens are constructive literal integers
  only.
- Will not add a stroke as a document decision — strokes are surface constants,
  not document tokens (the closed token set stays theme data).
- Will not let a raw hex/px literal reach any paint call (the hex/px-literal
  defect gate).
- Will not ship a color that fails WCAG AA where contrast is required (e.g.
  `textFaint` clears 4.5:1 on `bg`).

INTERFACE:
The one way neighbors talk in is `ts/design/tokens.ts`: `css(token)`,
`rgba(token, a)`, `font(role)`, `setTheme(theme)`, and the constant maps
`DARK_COLOR`/`LIGHT_COLOR`, `TYPE`, `SPACING`, `RADIUS`, `MOTION`, `STROKE`,
`gridLine`, plus the token-key types `ColorToken`/`TypeToken`/`SpacingToken`/
`RadiusToken`/`MotionToken`/`StrokeToken`. `ts/canvas/painter.ts` is the canonical
consumer — it paints exclusively through `css()`/`font()`/`SPACING`/`STROKE`.

DONE-LIST:
No tests live in this folder. Mechanically proven done indirectly:
- `node --experimental-strip-types --test ts/adapters/tokens/test-import.ts` pins
  the token seam for emit.
- `pnpm lint` (`oxlint ts`) enforces the hex/px-literal-outside-seam defect gate
  at review/lint time.
- `NOT PROVEN`: `ts/design/` has no direct unit test of its own; coverage is the
  indirect token-seam gate plus the lint grep.
