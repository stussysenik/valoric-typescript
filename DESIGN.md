# DESIGN.md — the face earns its tokens

The falsifiable claim: **every pixel the surface paints is `UI = f(theme, document)` —
a token resolved from a named scale, never a literal invented at render time.** Held
beside Figma, Resolve, or Linear (CLAUDE.md §9), a screenshot that reads as a generic
web page has failed regardless of green gates. This file is the first read of any UI
task (GEMINI.md mandate; design-system R1).

## The one principle

**Power lives in the document; simplicity lives in the surface.** A child can drive an
AWS-grade system when every hard decision was already made and gated below the surface.
Nothing is invented at render time: colors, sizes, radii, and motion come from closed
scales, and the scales become document data (the `theme:` node, task 2.1) — switching
theme is one op, journaled, undoable, replayable, never a CSS swap (PRODUCT-FULL #13).
Ephemeral interaction states (hover, selected, dragging) live in the shell's
`view_state` and never reach the log (task 4.1, R4).

## Token scales

Closed sets. A new token is a decision, not a convenience. Every value is an integer
field — a color is packed `0xRRGGBB`, a type size is px, a duration is ms
(constructive modeling, DOCS/CONSTRUCTIVE_MODELING.md). Values are exact; nothing is a
range, a ratio, or a placeholder.

### Color — neutral base + one accent, dark-first

| token | value | why |
|---|---|---|
| `color:bg` | 0x0E0E10 | near-black canvas; dark-first |
| `color:surface` | 0x17171C | panels and docks |
| `color:surface-2` | 0x1F1F26 | raised controls |
| `color:border` | 0x2C2C35 | hairlines |
| `color:border-strong` | 0x3A3A45 | focus rings, drag rails |
| `color:text` | 0xEDEDF0 | primary text |
| `color:text-dim` | 0x9A9AA6 | secondary text |
| `color:text-faint` | 0x63636E | tertiary, placeholders |
| `color:accent` | 0x5C7CFF | one accent; everything clickable |
| `color:accent-hover` | 0x7192FF | hover on accent |
| `color:accent-pressed` | 0x4665E0 | pressed on accent |
| `color:danger` | 0xFF5C5C | refusals and destructive only |

**NOT PROVEN:** the first palette is a user act (design-system proposal, confidence
0.7). These twelve values are the working set the face is served with; the user's
verdict is a `REVIEW` sitting (task 5.x), never a self-certified gate.

### Type — integer px

| token | px |
|---|---|
| `type:display` | 28 |
| `type:title` | 20 |
| `type:heading` | 15 |
| `type:body` | 13 |
| `type:label` | 12 |
| `type:caption` | 11 |

Weights: 400 default, 500 for labels, 600 for titles only. Line heights are fixed per
role: display 34, title 26, heading 20, body 18, label 16, caption 14. No `px` literal
outside the token seam (task 3.1).

### Spacing — integer px

2, 4, 8, 12, 16, 24, 32, 48, 64. Layouts compose from this set only; a half-step is a
new token, which is a decision.

### Radius

| token | px |
|---|---|
| `radius:control` | 2 |
| `radius:card` | 4 |
| `radius:panel` | 6 |
| `radius:dialog` | 8 |
| `radius:pill` | 999 — the closed-set sentinel for "full"; buttons only |

### Motion — ms durations + the document's curve set

| token | ms |
|---|---|
| `motion:instant` | 0 |
| `motion:fast` | 90 |
| `motion:base` | 150 |
| `motion:slow` | 240 |
| `motion:deliberate` | 360 |

Curves are not invented here: the document's expression set is closed at 0..=3
(rung-03) — 0 linear, 1 ease, 2 ease-out, 3 ease-in. The surface maps its motion
tokens to those curves; a curve outside the set is refused by the grammar.

## Composition law

The generated surface is not a bag of boxes. Every application SHALL be composed
from named regions with a clear reading order. A region owns a content role, an
interaction role, and its responsive behavior. Component count is only a
structural floor; it is never evidence that a region is useful.

Before publish, the plan and runtime packet must account for:

- `orientation`: what the person should understand first, second, and third
- `regions`: shell, primary content, supporting content, and action area
- `content`: real labels, values, empty states, and error copy where requested
- `behavior`: primary action, resulting state, undo/retry path, and disabled state
- `responsive`: what changes at 320, 768, and 1440 without hiding primary content
- `review`: the served face at each target width, judged by the user

Placeholder rectangles, repeated labels, unbound actions, and visible refusal
strings are defects. They may be useful in a private fixture, never in a delivered
artifact. The runtime gate names the failed region or action; it does not convert
absence into a visual opinion.

## Components

The inventory is a named list, not a library: every component is an emission of the
document (proposal: no component library as code). Six components today:

| component | what it is |
|---|---|
| Canvas box | the pointable box on the canvas: fill, border, radius from tokens |
| Text | document text; the point verb edits it |
| Button (wired) | a wire-verb control: one journaled click op |
| Playhead | the motion verb's playhead on the timeline |
| Inspector field | the inspector's value field; edits journal ops |
| Wire node | a node in the wire graph; wires connect to it |

## Interaction states — named, ephemeral, never in the log

States are names in the shell's `view_state`, never document fields (task 4.1). A
crash mid-drag loses the drag state; replay of the journaled events produces the same
document (R4).

| component | states |
|---|---|
| Canvas box | idle, hover, selected, dragging |
| Text | idle, selected, editing |
| Button (wired) | idle, hover, pressed, disabled |
| Playhead | idle, scrubbing |
| Inspector field | idle, focused, editing |
| Wire node | idle, hover, selected, wiring-from, wiring-to |

## What this file is not

- **Not a Figma variables export.** Tokens become document data (task 2.1); Figma
  variables would be a bridge, and bridges are not built (CLAUDE.md §1).
- **Not a Storybook.** No component library as code; the inventory is a named list.
- **Not a prose style guide.** Scales, composition law, inventory, and states are
  the minimum design contract. Copy quality and visual taste remain user-reviewed.

**NOT PROVEN:** the token seam's grep gate (task 3.2) does not exist yet, so no gate
currently proves the face consumes tokens; and the canvas spec's UI task list and the
workspace shell spec do not yet name this file as the first read (R1) — that naming is
an unowned edit, ownership note filed with the swarm register.
