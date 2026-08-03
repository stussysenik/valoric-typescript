# Delta: canvas-projection (workspace change, D24 Resolve page model)

> The canvas substrate — backend algebra, pure projection fold, evaluated
> stage, selection, accessibility, perf and determinism gates — stands
> unchanged (D13 standing consequence). This delta removes the page set
> (affirmed from D19) and re-words the two shell-facing requirements to
> bind to workspace-shell (D24).

## REMOVED Requirements

### Requirement: PageModality is a closed enum
**Reason**: The class invariant makes a separate Run page a contradiction —
the preview is never a modal step; edit and result share one screen
(READINGS: *Panel taxonomy & always-live preview*). Two live reviews (D13,
D15) rejected the page-set shell; D19 already removed it; D24 affirms.
**Migration**: workspace-shell's bottom-rail page switcher replaces page
switching; "the app alone, as its user will see it" becomes the view-grade
URL behind the `Publish` verb (READINGS: *Figma / Framer / Rive — publish
surfaces*), not a workbench page. `workbench.pages` tokens stayed removed.

## MODIFIED Requirements

### Requirement: DockShell is built from workbench tokens only
The chrome SHALL be a DOM shell whose regions are exactly those
workspace-shell defines per page (rail + toolbar + panels + work area +
status strip — no activity rail, no page set, no one-slot). Every chrome
dimension SHALL be a workbench token or a multiple of the `unit` space
token (1px hairlines exempt, per the Face Law). Side panels are
user-resizable between their min and max tokens; panels collapse toggling
between zero width and their configured token width. Colors SHALL be
semantic aliases only (`surface-desk`, `text-primary`, and kin) — never
ramp values, never hex. The identity serif appears only as display identity
per the Face Law type tokens.

#### Scenario: Lint gates the chrome
- **WHEN** `ds/lint.sh` runs over `ui/`
- **THEN** it exits zero — and a test fixture containing one raw hex color
  and one off-lattice pixel literal placed under `ui/tests/fixtures/` makes
  it exit non-zero naming both

#### Scenario: Panel resize respects the lattice
- **WHEN** a side panel is toggled closed
- **THEN** its width is zero, and reopening it returns to its previous token
  width (not a hardcoded pixel value)

### Requirement: Every screen answers what, do, and happened
The workspace SHALL answer three questions structurally across every page —
never in prose (Face Law), and never requiring prior knowledge of the
codebase to operate:

1. **What is this** — the creation's name (noun) in the page toolbar; every
   panel named in its title row; the rail labels each page; the device
   frame label says which form factor.
2. **What can I do** — every page shows at least one visible, labelled,
   focusable command; the rail buttons carry text labels; the toolbar's
   panel toggles are labeled icons; the device preset dropdown is a visible
   control.
3. **What happened** — every action produces a visible value change within
   one frame; the status strip carries the current values; switching pages
   shows a visibly different layout.

The structure panel SHALL list the creation's parts in plain language
derived from the IR (a button that adds 1 is "adds 1 to the number", never
`NButton(AIncr)`). The words `cell`, `edge`, `node`, `slot`, `stack` SHALL
NOT appear on any user surface. A surface with nothing to show SHALL show
its real structure with zero rows — never a sentence.

#### Scenario: No grammar words on the surface
- **WHEN** the rendered DOM in each of the three pages is searched for
  `cell`, `edge`, `node`, `slot` or `stack` as visible text
- **THEN** none appear

#### Scenario: Every page offers an action
- **WHEN** each page is rendered
- **THEN** each contains at least one labelled, focusable command, each rail
  button shows its page name as text (icons+labels mode), and the toolbar
  contains at least one panel toggle with its panel name as text beside the
  icon
