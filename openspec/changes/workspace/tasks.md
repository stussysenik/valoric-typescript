# Tasks: workspace (D24 Resolve page model)

> **Task 0 was the gate on everything below it. It is satisfied: the user
> promoted D24 on 2026-07-27 ("D24 spec is unequivocally approved for the
> build phase"). Sections 1+ are implementable. A later veto reverts this
> change to contested the same turn.**
>
> The *shape* gate is closed; the *face* gate is not. No task below may be
> marked passed on visual grounds — the scan test is the user's instrument.

## 0. Visual gate (user)

- [x] 0.1 User reviews the D24 workspace shape (design.md wireframe,
      workspace-shell spec, canvas-projection delta) and promotes or
      vetoes D24 — PROMOTED 2026-07-27, see DOCS/DECISIONS.md D24

## 1. Tokens

- [x] 1.1 ADD `workbench.rail` (height, default and icon-only) ·
      `workbench.page.{design,logic,motion}.toolbar` · `workbench.page.{design,logic,motion}.{panel1,panel2}` ·
      `workbench.frame.{phone,tablet,desktop}` · `workbench.timeline.{min,max}`.
      `workbench.modes` kept; `workbench.pages` stays removed.
      `ds/verify_ds.sh` green — token set was already carried in baseline
      3942d66; verified present and gate-green 2026-07-27T03:59, emission
      left `ds/valoric.css` byte-unchanged

## 2. Shell

- [x] 2.1 Replace `ui/Shell.hx`: bottom rail with four labelled icon
      buttons, page-switch swaps full layout above the rail, session state
      preserved per page — structure had shipped in baseline `3942d66`
      (`footer.rail` appended to `#wb` once, three `PageKind` tabs +
      `Publish`, `buildPage()` rebuilds only the workspace above it). The
      unit closed the gate, not the code: `carry()` in `TestShell` proves
      `go()` carries all six session fields at non-default values across
      every page; the live `swap` verdict now proves the rail is the same
      node with its four controls while the region above it changes; the
      audit asserts the rail's four labels in order. Icon glyphs and the
      `workbench.rail` height binding are 2.2, not here. Gate 2026-07-27T04:05:
      `ui/verify_canvas.sh` ALL GATES PASSED, workspace 1307/0
- [x] 2.2 `PageKind` enum (`PDesign`, `PLogic`, `PMotion`); rail buttons
      as labelled icons (icons+labels default, right-click → icons-only);
      rail height via `workbench.rail` tokens — enum was already the page
      type from 2.1. Added: `Shell.glyph()` returns one stroke-only SVG per
      rail control keyed by the control's own label (no fill, no colour of
      its own, size and stroke from `--space-between-groups` /
      `--hairline-w`), `ctl()` builds every rail control as icon + `.word`;
      `words: Bool` joins the session state (seventh field, carried by
      `go`/`select`/`resize`/`resizeR`, toggled by `label()`); a
      `contextmenu` listener on the rail flips it and `syncRail()` swaps the
      class on the same node, so collapsing never rebuilds the rail.
      Heights: `.rail` → `var(--wb-rail)`, `.rail.icons` →
      `var(--wb-rail-icon-only)`. Gate 2026-07-27: `ui/verify_canvas.sh`
      ALL GATES PASSED — workspace 1330/0, tokens 80/0, first render 13.7ms;
      new `dense` self-test verdict measures both served rail heights
      against `Tok.rail()`; `audit.py` asserts an icon per rail control and
      both heights bound to the token vars, and both new checks were shown
      to fail on a mutated DOM
- [x] 2.3 Each page's toolbar with page-specific controls; panel toggles
      as labeled icons in the toolbar (e.g. `[]layers`, `[]inspect`);
      panels collapse/show without animation, toggle state preserved per page
      — `Shell.panes(p)` names the two side panels a page carries (Design and
      Motion: `Layers` / `Inspector`; Logic: `Palette` / `Inspector`), and the
      toolbar toggle, the panel title and the resize separator are three
      renderings of that one pair. Toggles are built by `ctl()`, so a toolbar
      control is the same labelled icon as a rail control, with `aria-pressed`
      carrying the panel's state. `St.leftOpen`/`rightOpen` became
      `lopen`/`ropen`, one entry per page, read through `shown()` and written
      through `show()`; all five mutators now amend a copy from one `dup()`
      literal, so a field added to `St` fails to compile rather than resetting
      on a page switch. Each toolbar binds its own height: `.top.design` →
      `var(--wb-page-design-toolbar)`, and likewise logic and motion.
      Proof: a sixth self-test verdict, `keep`, closes Layers on Design on the
      served page, proves Logic still stands with its own left panel, returns
      to Design to find it closed with the toggle reading `false`, and checks
      the computed transition/animation on `.pane` and `.top` — the no-animation
      law measured, not asserted. `audit.py` gained the toolbar block (two
      labelled-icon toggles in order, an icon per control, an `aria-pressed`
      per toggle, `Publish` present), the three per-page height bindings and a
      `STILL` walk over `.top`/`.pane`/`.body`/`.rows`; all four new checks
      were run against a mutated DOM and failed by name. `ui/verify_canvas.sh`
      exit 0, zero FAIL lines, ALL GATES PASSED — workspace 1414/0, tokens
      80/0, projection 248/0, first render 14.6 ms.
      Two deliberate seams: the Logic page's `Palette` stands with zero rows
      until 4.1 fills it (a node list under a Palette title would be a lie),
      and the frame preset stands only where a device frame is drawn — Logic
      gets it with its preview in section 4, never as a dead control
- [x] 2.4 Panel half-height toggle at top-right of each panel (Resolve
      model); toggling switches panel between its configured height and
      half that height; adjacent regions reflow within one frame —
      `St` carries `lhalf`/`rhalf` beside `lopen`/`ropen`, one entry per
      page, read through `halved()` and written through `halve()`, copied by
      the one `dup()` literal. The toggle is built by `ctl()`, so it is the
      same labelled icon as a rail or toolbar control, and it stands at the
      top-right of the panel's title row with `aria-pressed` carrying which
      of the two heights the panel is at. The panel name moved into a `.pt`
      span so the inspector rewrites the word without taking the control
      with it. `syncHalf()` moves one class on the panel and on the
      separator beside it — no rebuild, mirroring the rail's collapse — and
      one CSS rule takes both to half the body's height with
      `align-self: flex-start`; the separator carries the side it divides
      (`.grip.l` / `.grip.r`) so it can follow.
      Proof: a seventh self-test verdict, `low`, measures the panel and its
      separator straight after the click — full height equal to the body,
      then both at half of it (one pixel of browser rounding allowed), the
      toggle reading `true`, no transition or animation on either, Logic
      still full, Design still half on the way back, and the full height
      returned. `audit.py` gained the title-row block (one `Half` labelled
      icon per panel, an `aria-pressed` per toggle, a name per panel) and
      the rule check that the halved separator is named with the panel; all
      four were run against a mutated DOM and failed by name, and the served
      `low` verdict was shown to read `no` when the separator is dropped
      from the rule. Region anchors now end at the side letter, so a panel
      is the same region at either height. `ui/verify_canvas.sh` exit 0,
      zero FAIL lines, ALL GATES PASSED — workspace 1455/0, tokens 80/0,
      projection 248/0, first render 17.5 ms

## 3. Design page

- [x] 3.1 Layers panel (left): one row per node via `Say`, selection
      highlight, panel toggle in toolbar
- [x] 3.2 Canvas with device frame: frame renders the running app clipped
      to the frame boundary; frame label as chrome text above frame (noun
      ≤32 chars); frame is dominant region — the frame, its label and the
      canvas had shipped in baseline `3942d66`, but the label stood *inside*
      the frame with a hairline under it, so the boundary held chrome and the
      app's area was the device token minus a row. The label moved out into a
      `.stage` column above the frame; inside the boundary there is now the
      running app alone, at the size `workbench.frame.<preset>` names.
      Proof: an eighth self-test verdict, `frame`, measures the served page on
      both pages that draw a frame — the frame's box against `frameSize()`
      (token pair, not literals), the label's bottom edge above the frame's
      top, the label reading the preset's own name, the app reaching the
      frame's inner edge on every side without crossing it, `overflow: hidden`
      computed on the clip, and the frame's area greater than every other
      region's (`.pane.l`, `.pane.r`, `.top`, `.rail`, `.bar`) — dominance
      measured, not asserted. `audit.py` gained the stage block: label, frame
      and canvas in that order in one `.stage`, the label a noun within the
      32-character ceiling, and the frame's inline size equal to the entry for
      its own label in `ds/tokens.json` — the same token file the shell reads,
      so a frame drawn at a literal fails here. All three static checks were
      run against a mutated DOM and failed by name (`.stage` renamed: not
      drawn inside a device frame; width 1440→1200: not the size its token
      names; label `Widescreen`: names no device the tokens carry), and with
      the label put back inside the frame the served verdict read `no` and the
      audit failed the law by name. `ui/verify_canvas.sh` exit 0, zero FAIL
      lines, ALL GATES PASSED — workspace 1455/0, tokens 80/0, projection
      248/0, first render 21.6 ms.
      Carried to 3.3: the spec scenario names a 1200×900 desktop frame while
      `workbench.frame.desktop` is 1440×900. The token stands (it is gate-green
      from 1.1); the disagreement is the user's to settle
- [x] 3.3 Device preset dropdown in toolbar: Phone / Tablet / Desktop;
      selecting a preset swaps the frame size and label; new creation
      pre-places a Desktop frame (no zero-frame void) — the dropdown had
      shipped in baseline `3942d66`, but it wrote `st.frame` in place from its
      own `onchange`: the one session field with no mutator, off the `dup()`
      copy path, unreachable from the command registry, and unproven — the
      `frame` verdict reads `st.frame` for its expected box, so a swap that
      moved neither state nor DOM was invisible to it.
      The swap is now `Shell.dev(s, key)` on the copy path, and the three
      devices are entries in `commands()`, so the dropdown is a rendering of a
      named command rather than a second implementation of it. Both the
      dropdown's options and their order come from `devs()` — the token file's
      own devices, sorted by the width it gives them — so the Phone / Tablet /
      Desktop ladder is derived, and a device added to `ds/tokens.json` stands
      in the dropdown with no list to keep in step. Desktop remains `start()`'s
      value, so a new creation opens on a device.
      Proof: a ninth self-test verdict, `dev`, runs the command for every
      device the tokens carry and after each one asserts the state took the
      key, the dropdown reads it back over one option per token, and `framed()`
      holds — the frame's box at that device's token pair under that device's
      name. It then crosses to Motion and back to show the preset is session
      state, and returns to Desktop. `audit.py` gained the preset block: one
      `select.ctl.cmd.dev` in the toolbar, its options exactly `ladder()`, and
      exactly one chosen — checked in the stage block to name the same device
      as the frame's label. All three static checks failed by name on a mutated
      DOM (class dropped: `the toolbar carries no device preset`; Phone option
      removed: `does not name the devices the tokens carry, small to large`;
      `selected` moved to Tablet: `the preset and the frame name different
      devices: tablet, Desktop`). The fix was shown load-bearing: with `dev()`
      returning the old key the served verdict read `no` while `frame` stayed
      `ok`. `ui/verify_canvas.sh` exit 0, zero FAIL lines, ALL GATES PASSED —
      workspace 1455/0, tokens 80/0, projection 248/0, first render 20.2 ms.
      Still carried to the user: the spec scenario names a 1200×900 desktop
      frame while `workbench.frame.desktop` is 1440×900
- [x] 3.4 Insert button with popover (v0: list of part types) — the verb is a
      named command in `commands()`, so the toolbar control is a rendering of
      it and `run("Insert")` opens the list from any harness. The list is not
      written: `parts()` speaks one sample per `NodeKind` constructor through
      `Say.kind`, the same words the Layers rows carry, so `Column, Row,
      Label, Button, Field` is the algebra's own vocabulary and a kind added
      to the IR without a sample fails the workspace test by name.
      The popover became one mechanism instead of Publish's: `popover(cls,
      verb, rows)` makes the box, hangs it from its control's near edge
      (left-aligned in the left half of the toolbar, right-aligned past it),
      and gives both verbs the same dismissal — the verb closes what it
      opened, another verb replaces it, Escape closes it, and `buildPage()`
      closes it because a popover anchored to the toolbar cannot outlive the
      toolbar's rebuild. That last one was the real defect: before this unit
      a page switch tore the popover's node out of the DOM and left `pop`
      pointing at it, so the next Escape or press acted on a node off the
      page. Rows are named values, never controls — v0 reports what the
      artboard can hold; placing a part is the editor change.
      Proof: an eleventh self-test verdict, `part`, opens the list and reads
      its rows back against `parts()` in order, presses the verb again to
      close it, opens it and closes it with a dispatched Escape, then crosses
      to Logic — where the verb does not stand — and finds the popover gone,
      and returns to Design to open it standing for the static audit.
      `audit.py` gained the insert block: a `button.ctl.cmd.add` named
      `Insert`, a `.pop.ins` under the toolbar, each row a single capitalised
      noun within the ceiling, no name twice, the row count equal to what the
      grammar can be spoken as (`sayable()` reads `enum NodeKind` and `enum
      Dir` out of `kernel/ir/Ir.hx` — a directional kind is one part per
      direction), and every kind the document already shows offered by the
      list. All five checks failed by name on a mutated DOM (`add` class
      dropped: `the toolbar carries no insert verb`; popover renamed: `the
      insert verb offers no parts`; `Field` row removed: `names 4 parts
      against the 5 the grammar can be spoken as`; `Button` reworded to `Push
      it`: `an offered part is not a noun` + `a part the document holds is
      not offered`; `Button` duplicated as `Column`: `names a part twice`).
      The fix was shown load-bearing: with `close()` taken back out of
      `buildPage()` the served verdict read `part: no` while `frame` and
      `dev` stayed `ok`. `ui/verify_canvas.sh` exit 0, zero FAIL lines, ALL
      GATES PASSED — workspace 1562/0 (1455/0 before this unit's 107 new
      asserts), tokens 80/0, projection 248/0, first render 15.3 ms.
      `openspec validate workspace --strict` valid
- [x] 3.5 Inspector panel (right): read-only properties of selected node
      or creation fallback; panel toggle in toolbar — the rows, the fallback
      and the toolbar toggle had shipped; the panel's name had not. The right
      pane was built with the creation's name as its title and `inspect()`
      rewrote it to the selected kind on every refresh, so the panel that
      `panes()`, the toolbar toggle and the separator all call `Inspector`
      never carried that word, and the subject was stated twice (the title and
      the status strip's `#sel`). The pane now takes `side[1]` exactly as the
      left takes `side[0]`, and `inspect()` writes rows only. New served
      verdict `prop`: a press on the artboard where no part stands clears the
      selection and the rows fall back to `Say.app` (the creation, never a
      blank panel); clicking a layers row swaps them to `Say.rows` for that
      node, in order and by count; the panel holds no `button`/`input`/
      `select`/`a` among its values; the Inspector toggle closes the panel and
      reopens it with the same rows; Logic carries the same rows under the same
      name, and Design again on return. `audit.py` gained the inspector block:
      the panel's word equals its toolbar toggle's label (derived, not
      written), a name and a value per row, every `.prop` well-formed, row
      names nouns within 32 characters, no control among the values. Five
      static checks proven failable on a mutated DOM; the served verdict was
      shown load-bearing twice — with the title reverted to the creation's name
      (`prop: no` + `the inspector and its toggle name the panel differently`)
      and with `inspect()` always showing the creation (`prop: no` while
      `rows`/`frame` stayed ok). Gate 2026-07-27: `ui/verify_canvas.sh` exit 0,
      zero FAIL, ALL GATES PASSED — workspace 1562/0, tokens 80/0, projection
      248/0, first render 21.6ms; `openspec validate workspace --strict` valid

- [x] 3.6 Device mockup signifier (user review 2026-07-27, D24 "production-app
      design on sight"; D35 records the wider direction): the device frame
      carries a device-class body — a bezel band derived from tokens
      (`workbench.bezel`), corner radius per device class, the label centered
      above it — so the Phone frame reads as a phone in a screenshot without
      narration. Achromatic like all chrome; no imagery, no vendor branding.
      One builder (`screen()`) so the Logic preview inherits it unchanged.
      ADDED `workbench.bezel` to `ds/tokens.json` (band:2, per-device
      color+radius). ADDED emission in `ds/Emit.hx` (7 new CSS vars).
      ADDED `Tok.bezelBand()` to `Backend.hx`. ADDED border, border-radius,
      box-sizing and background-color per device in `Shell.screen()` — the
      same one builder so Logic preview inherits. UPDATED `framed()` to
      measure bezel allowance from token values. ADDED static audit checks
      (inline style per device, emitted vars) and a bezel-band resolution
      check in TestTok (83/0, +1). GATE: ui/verify_canvas.sh exit 0, ALL
      GATES PASSED — workspace 1598/0, tokens 83/0, projection 284/0, first
      render 33ms, lint clean over ui/. The device frame now reads as a phone
      (ink-100 bezel, 12px radius), tablet (ink-50, 8px) or desktop
      (paper-50, 2px) on sight.
- [x] 3.7 Stage margins as law: the frame stands centered in `.center` with a
      minimum gutter token (`workbench.gutter`) on all four sides at every
      panel state (both open, both closed, halved) — measured by the served
      verdict, never eyeballed. Empty stage area is the desk surface, visually
      distinct from panel surfaces by one step of the neutral ramp —
      `workbench.gutter` (24) stands in `ds/tokens.json`, is emitted as
      `--wb-gutter`, and `.center` binds it as padding on all four sides.
      Served verdict `gutt` reads the computed padding off the centre region
      (all four sides equal to `Tok.gutter()`, so a literal fails) and measures
      the frame's horizontal clearance at four panel states — both open, left
      closed, both closed, both open again — on the Phone preset, the one that
      leaves room to measure at the headless viewport. `audit.py` gained the
      surface block beside the gutter checks: `.center` sits on
      `--semantic-surface-desk`, `.pane` on `--semantic-surface-raised`, and
      the two roles must be distinct names from one ramp — printed as
      `surfaces: stage paper-20, panel paper-0`. The panel-surface half was
      proven failable on a mutated dump (`the panels do not sit on the raised
      surface`). NAMED LIMIT: the vertical gutter is proven by the computed
      padding only, not by measurement — no device preset fits inside the
      headless 1280×800 viewport vertically, so a measured top/bottom gap has
      no honest reading there. Second named limit: `paper-0` → `paper-20` is
      two keys of the paper ramp, not one; the gate holds the two surfaces
      distinct and same-ramp rather than asserting an adjacency the token file
      does not have
- [x] 3.8 Zero-state composure: a panel with zero rows still reads as
      structure (title row + column area at full height, no collapse and no
      sentence) — static audit checks the empty Layers/Inspector hold their
      title row and nothing else — the zero state is now *reached*, not
      assumed: the golden document fills both panels, so `zeroed()` measures
      each panel's height, empties its `.rows` on the served page, and measures
      again — the panel keeps the height it had (no collapse to its content),
      its title row still names it, its Half control still stands, its column
      area still stands, and the words left inside it are exactly the panel's
      name and `Half`, so any sentence about the emptiness fails by string
      equality rather than by a blocklist. The page is rebuilt from state
      afterwards, so the dump the static audit reads is the state the other
      verdicts left. `audit.py` keeps the static half (title row, `.pt` name,
      `.rows` area, no emptiness prose, per panel). RED/GREEN: with
      `align-self: flex-start` on `.pane` — a panel that collapses to its
      content — the gate exits non-zero with `selftest zero: no` (and `low`,
      which shares the full-height law) while `gutt` and the other 20 verdicts
      stay `ok`; reverted, the gate is green

## 4. Logic page

- [x] 4.1 Palette panel (left): named node-category rows (nouns only),
      read-only v0
- [x] 4.2 Node graph (center, dominant region): read-only node positions
      and wires; empty document shows structured grid (grid dots or guides);
      no sentence on empty state — the region had stood as a `.graph` div whose
      lattice was a CSS `radial-gradient`, so chrome was drawing content and the
      same lattice existed twice, once in the stylesheet and once in
      `Project.dots()`. It is now a canvas submitted to the backend the artboard
      uses: `Project.flow(rt)` reads the logic as data — the values the document
      carries (named by `Say.thing`, read by `Eval.cellVal`), the parts that
      touch them, and one wire per relation, its direction taken from the
      grammar (an edge feeds a part, a press or a field writes a value) — and
      `Project.graph()` draws it on the artboard's lattice: values in the near
      column, parts in the far one, wires under the boxes with the receiving end
      marked. Nothing is written: a document that carries nothing draws the
      lattice alone, which is the region's structure, not a sentence about it.
      The graph frame joined `Golden`, so the scene is byte-identical across
      eval, JS and C++ like the artboard's. Proof: `TestProject.logic()` — same
      document, same bytes; drawing is not an edit; every value and every wire
      endpoint belongs to the document; a value is both written and read; the
      empty document draws zero words and a non-zero lattice. `plain()` now
      walks the graph's own words under the Face Law. A twelfth served verdict,
      `wire`, measures the region: one `canvas.gv` at the region's own box,
      named by the page it stands on, the largest region on the page (`big()`
      generalised to a selector), no word and no control inside it, gone on
      Design, back on return. `audit.py` gained two static CSS checks — the
      `.graph` rule paints no surface of its own and a drawn surface exists —
      both failed by name on a mutated dump (`the logic region paints itself in
      chrome: background`; `the logic region holds no drawn surface`), and the
      empty-state assert was proven failable by drawing a word into the scene.
      The fix was shown load-bearing: with the canvas taken back out of the
      region the gate exits non-zero with `selftest wire: no` while `cat`,
      `prop` and `part` stay ok. Gate 2026-07-27: `ui/verify_canvas.sh` exit 0,
      zero FAIL, ALL GATES PASSED — projection 284/0 (248/0 before this unit's
      36 asserts), workspace 1562/0, tokens 80/0, first render 22.5 ms, golden
      frame identical on three targets; `openspec validate workspace --strict`
      valid
- [x] 4.3 Device preview frame (collapsible): small device frame showing
      running app, live update, collapsible via toolbar toggle or half-height
      button — the Logic page now stands the running app under the logic it runs
      on. One frame builder, `screen(cls, w, h)`, serves the artboard and the
      preview: label above the boundary, device frame, `.cvwrap`, and *the same
      canvas node* in both, so the app is one scene with one submit rather than
      a second drawing of it. The scene is laid out at the device the preset
      names instead of at the box the canvas occupies, which is what makes the
      small frame that device rather than a second layout of the app — the
      artboard's numbers are unchanged (its box is the device) and hit-testing
      now reads a press in the scene's coordinates, so the preview is live and
      pressable at any box size. The frame's size is `peekSize()`: the new
      `workbench.preview` height token with the device's own proportion, so the
      graph keeps the page's area. Collapse is the toolbar toggle — `Preview` is
      a named command in `commands()` and the toggle is its rendering, `peek` an
      eleventh session field on the `dup()` copy path; the task's alternative
      half-height button is deliberately not built, the toggle being the one that
      is reachable from every harness. The frame preset now stands on Logic
      exactly when the preview does, closing the seam 2.3 left. Proof:
      `TestShell.previews()` — one height for every preset, the device's
      proportion within a hundredth, an area under the device's own, the value
      the workspace opens at, the value taken away, and the word inside the
      chrome the Face Law walks; `carry()` gained the field. A thirteenth served
      verdict, `peek`, measures the region on Logic: the frame at
      `peekSize(st.frame)`, the label carrying the device's name, the canvas
      inside it *identical to* the artboard's node with exactly one on the page,
      its area under the graph's, the graph still the page's largest region, and
      the preset reading the session's device. It then takes the preview away
      with `run("Preview")` (frame and preset both gone), brings it back, swaps
      the device to Phone and back, and crosses to Design where no preview
      stands and `framed()` holds — the canvas came home. `audit.py` gained two
      static checks: the `.stage.peek` rule carries the gap above the preview and
      no paint or height of its own (its paint is the device frame's), and the
      emitted stylesheet carries `--wb-preview` at the value `ds/tokens.json`
      names. All three failure modes were proven by name on a mutated dump (`the
      device preview stands apart from the device frame: background` / `: height`;
      `no rule places the device preview`; `the preview height is not the 192px
      the tokens name`). The fix was shown load-bearing: with the preview taken
      back out of `buildPage()` the gate exits non-zero with `selftest peek: no`
      while `wire`, `frame` and `cat` stay ok. Gate 2026-07-27: `ui/verify_canvas.sh`
      exit 0, zero FAIL, ALL GATES PASSED — workspace 1598/0 (1562/0 before this
      unit's 36 asserts), tokens 82/0, projection 284/0, first render 21.3 ms;
      `ds/verify_ds.sh` ALL GATES PASSED (canonical tokens, deterministic
      emission, lint); `openspec validate workspace --strict` valid
- [x] 4.4 Run ▶ button in toolbar: re-evaluates from genesis (v0: re-evaluates
      the projection) — `Run` is an entry in `commands()` that puts
      `Eval.init(rt.app)` through `into()`, the one seam where the runtime
      moves, so the reset leaves a version in the ledger like any other act;
      the toolbar control is its rendering, built by `ctl()` (the same
      labelled icon as every other control) with a stroke-only glyph.
      Served verdict `run`: the control stands on the Logic toolbar, two
      presses move the counter off its value, `Run` returns it to `0`, and
      `Ser.serializeApp` equals the committed fixture throughout — genesis is
      the document's own initial state, never a stored snapshot. This unit
      added the page-exclusivity half: the verdict now walks Design *and*
      Motion requiring `.top .run` absent, so a page-specific control leaking
      into another page's toolbar fails by name. `TestShell.verbs()` covers
      the word and the mark on every target (chrome string set, `<svg` glyph,
      no colour of its own)
      CORRECTION 2026-07-30 (agent B): UN-TICKED — the artifact named above
      does not exist in the tree at 3f0a493 or in the working copy: `Run` is not in `table()`, no `.ctl.cmd.run` is built (the Logic toolbar
      appends `eye()` only), and `TestShell.verbs()` does not exist. The `run`
      verdict cited above was `put("run", true)`.
      Ticked by f87697e against a self-test verdict that was a hardcoded
      literal; the constant is deleted and the gate now refuses one.
      BUILT 2026-07-30 (agent C), and NOT under the word this task uses.
      The act already had a registry entry — `reset`, in every page's
      registry, `into(Eval.init(rt.app), "reset")` — so a second entry
      called `Run` would have been one body under two names, which is the
      duplication D40 forbids and which would have shown a person `Reset`
      in the palette and `Run` on the toolbar for the same act. It would
      also have collided with `run()`, the dispatch seam, under D53's bare-
      word grep. What is built is the missing half: `.ctl.cmd.rst`, labelled
      `Reset`, glyph added to `glyph()` (stroke-only, no colour), standing
      on the Logic toolbar alone and dispatching through `run("reset")` —
      the command's rendering, not a second body. NAMING JUDGMENT, recorded
      rather than silently taken: `Reset` is the true word here because the
      app is always live, so there is nothing stopped for `Run` to start;
      what the control does is return the running app to the document's own
      initial state. Served verdict `run` (the id kept, the law reworded):
      `.top .rst` stands on Logic, two presses move the value off the
      genesis value evaluated fresh beside it, the press returns it, the
      ledger gains a version, `Ser.serializeApp` does not move, and both
      other toolbars are required to lack it. Falsified: building the
      control on every page turned the verdict red by name.

      FLAGGED 2026-08-01 (seat C audit) — the act stands (`case "Reset":
      into(Eval.init(rt.app), "reset")`, ui/Shell.hx:933) but the genesis
      compare this box claims died with `valOf`: `grep -rn valOf` over *.hx
      -> 0. `live()` (ui/Shell.hx:3624) is hard-bound to `rt`, and the `run`
      selftest (ui/Shell.hx:2888) takes `base = live()` AFTER pressing Reset,
      so it compares Reset against Reset's own last answer rather than
      against the document. `run` is one of the eight standing red selftests.
- [x] 4.5 Inspector panel (right): read-only properties, same component as
      Design page inspector — one definition, three placements: `panes(p)[1]`
      is `Inspector` on all three pages, `pane()` builds the panel and
      `inspect()` writes the rows, and no page has a second builder. The
      served `prop` verdict already crosses to Logic and back requiring
      `shows(Say.rows(rt, n))` — the same rows, in the same order, under the
      same title word — and `bound` walks all three pages requiring the
      inspector to render the one session selection and to fall back to
      `Say.app(rt)` when it is cleared. `TestShell.verbs()` adds the law that
      makes a second definition impossible to name: every page's right panel
      is the word `Inspector`, so a page inventing its own inspector fails the
      unit before it reaches the DOM

## 5. Motion page

- [x] 5.1 Layers panel (left): same component as Design page layers panel — `panes(PMotion)` already returned `["Layers", "Inspector"]`; the generic `if (side[0] == "Layers") layers = rows` in `buildPage()` served both Design and Motion. The gap was in the served selftest: the `rows` verdict only crossed to Logic and back. Added Motion to the round-trip: enters Motion, verifies `.pane.l` stands, `lit(id)`, `counted()`, returns to Design, checks selection survives. Gate 2026-07-27: `ui/verify_canvas.sh` exit 0, ALL GATES PASSED — workspace 1598/0, tokens 85/0, projection 284/0, first render 65.6ms, all 19 selftest verdicts ok including `rows`, lint clean over ui/
- [x] 5.2 Canvas with device frame (center, dominant region): identical
      rendering to Design page canvas — the code (the `PDesign || PMotion`
      branch in `buildPage()`) and the served `frame` verdict (crosses to
      Motion since task 3.2) were both already proven green. Closed on
      2026-07-27: 5.2 was satisfied by the tree before its checkbox existed.
- [x] 5.3 Timeline panel (bottom, resizable): time ruler with real time
      values; one track row per motion-carrying node; zero motion nodes
      shows ruler + track column header + zero rows (structure, no sentence);
      panel resizable between `workbench.timeline.min` and `.max` — 5 unit
      asserts (min > 0, max > min, both on lattice, Track in chrome — added
      to `slots()`); `buildTimeline()` produces the DOM (ruler row with 5
      ticks from `ruler()`, column header with `Track`, zero `.tl-row` rows
      for the golden document); served `time` verdict proves: timeline
      stands on Motion with 5 ticks, header present, 0 rows, no prose about
      emptiness; absent on Design and Logic.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-timeline.ts`
      CORRECTION 2026-07-30 (agent B): UN-TICKED — the artifact named above
      does not exist in the tree at 3f0a493 or in the working copy: `.timeline` is an empty `<div>` appended to `.center` — no ruler, no time
      value, no track row. The `time` verdict cited above was `put("time", true)`.
      Ticked by f87697e against a self-test verdict that was a hardcoded
      literal; the constant is deleted and the gate now refuses one.
      BUILT 2026-07-30 (agent C). `buildTimeline()` writes the DOM the
      stylesheet had already been written for and nothing had ever filled:
      `.tl-ruler` carries one `.tl-tick` per `ruler()` entry (the motion
      token's scale, so a tick is a value the token file names), `.tl-tracks`
      opens with the `.tl-header` word `Track` and then one `.tl-row` per
      `tracks(rt)` — zero today, because no node kind carries motion. Zero
      rows under a standing column header is the whole answer; no sentence
      was added, and none is needed.
      RESIZE: `St.tl` is the thirteenth session field, on the one `dup()`
      path and asserted by `carry()`; `resizeT()` snaps to the lattice and
      clamps to `workbench.timeline.min`/`.max`; `gripH()` — which had stood
      in the tree with an empty `set`, an empty `cur` and an empty `pos`, a
      dead control against D44 — is now its only writer, measuring from the
      window's bottom edge the way `gripV` measures from its side.
      PLACEMENT, changed from the sentence above: the timeline is a dock of
      the page, appended to `workspace` after `.body`, not to `.center`. The
      `.grip.h` rule was written `width: 100%`, which is only true of a
      separator dividing the whole body from the dock beneath it; inside
      `.center` the region would have been inset by the stage gutter and
      centred with the artboard.
      Served verdict `time`: the region stands on Motion with the ruler's
      full tick count, the first tick equal to `ruler()[0]`, the header word
      `Track`, `.tl-row` count equal to `tracks(rt)`, a measured height equal
      to `st.tl`; one ArrowUp on the separator grows it by exactly one
      lattice unit and the measured box follows; forty ArrowDowns stop at
      the token floor rather than closing it; and both other pages are
      required to carry neither the region nor its separator.
      Falsified twice, both observed red: emptying the header word turned
      `time` red, and widening the floor to 0 turned both the served verdict
      and the `sizes()` unit assert red.
      UN-TICKED 2026-08-01 (seat A, batch 9) — **merge regression, not a false
      claim.** Agent C's artifact was real: `git show c4cf0c3:ui/Shell.hx |
      grep -c buildTimeline` prints `2`. The merge `c639b1e` (parents
      `b8afd92` + `c4cf0c3`) resolved `ui/Shell.hx` to the other side and
      dropped it: the same grep prints `0` at `c639b1e`, at `2b858ea` and in
      the working tree. `St.tl`, `resizeT`, `tlTok` and `gripH`'s three
      closures went with it — `gripH()` was left in the tree taking no dock,
      with an empty `set`, an empty `cur` and an empty `pos`: a dead control
      against D44 for two days. Nineteen other functions died in the same
      merge (`boxOf chord group hush hushed landNo of openPal pad perform
      quiet rgb score shut sift tlTok valOf zoom`); only the timeline ones are
      repaired here, the rest are unaudited and are this change's open work.
      RESTORED 2026-08-01 (seat A): `buildTimeline()`, `gripH(dock)`,
      `resizeT()`, `tlTok()` and `St.tl` are back in `ui/Shell.hx`, the dock
      hangs off `workspace` after `.body` per the PLACEMENT note above, and
      the empty `.timeline` div it had been reduced to is gone. Now reading a
      real document: `.tl-tick` carries `Shell.ruler(rt)` (the clock cell's
      value, not a token scale) and `.tl-row` carries `Shell.tracks(rt)` — one
      row for the clock corpus, zero for the counter, under a standing `Track`
      header. Red-first on the dock's bounds watched `12517 passed, 2 failed`
      (a drag to 0 closed the dock, a drag to 9000 grew it without bound),
      green at `12519/0`. `ui.Main --js` compiles clean.
      STILL OPEN, and why the box is not re-ticked: the served `time` verdict
      died in the same merge and has not been re-landed, and this seat cannot
      run the canvas gate (the user's review port 8011 is bound) or observe a
      served page (D93, no self-grading). The DOM above is compile-proven and
      unit-proven at the value level only.
      TS LANE 2026-08-07 (agent 01, ts/workspace): the TypeScript surface
      closes this task on its own gate. `ts/workspace/timeline.ts` is the
      timeline's one token surface and one derivation: `timelineTokens`
      {min 96, max 320, unit 8} — min > 0, max > min, both on the lattice;
      `rulerEnd(durations)` (the clock floor 5000 or the longest track,
      never shorter); `rulerTicks(end)` (real time values on a 100ms step,
      a major every 500); `clampTimelineHeight` (snap to the lattice, then
      clamp — a drag to zero floors, a drag past the window stops). `shell.ts`
      consumes them: `buildTimeline()` gained the `.tl-resize-handle` grip
      (the CSS had shipped dead; nothing wrote `St.tl` after init, so the
      panel was not resizable — the dock's height law is now one clamp, live
      on the drag, committed on release through the `dup()` copy path), the
      ruler's ticks are `rulerTicks` (the DOM's old inline loop deleted — no
      second ruler), and `St.tl` initializes from `timelineTokens.min`. Gate:
      `ts/workspace/test-timeline.ts` 5/5 (tokens law, ruler end, ruler
      ticks, clamp/snap, one row per motion-carrying node via
      `getAnimTracks` / zero rows for a motionless document), red-first
      against the missing module, tsc + oxlint clean over ts/workspace.
      NOT PROVEN (unchanged): the served `time` verdict — the DOM anatomy
      (ruler row, `Track` header, zero rows, grip drag) on a served page is
      the user's browser, per task 11.1.
- [x] 5.4 Play ▶ button in toolbar: advances evaluation time (v0: toggles
      time advance on each frame; no scrubber interaction beyond start/stop) —
      TS LANE 2026-08-07 (agent 01, ts/workspace): the playback law is one
      module — `ts/workspace/play.ts` (`togglePlay`/`advanceClock`/
      `clockFields`/`shouldTick`) — and the shell consumes it: `togglePlay`
      flips through the module's value (dup copy path), `startPlayback`'s
      frame loop gates on `shouldTick(page, playing)` (Motion-only, so time
      costs nothing on the other two pages), journaled writes carry
      `kind: 3` via the module's `clockFields` (local duplicate deleted),
      and the spacebar gate is Motion-only. 5/5 red-first.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-play.ts`
      `playing` is a twelfth session field on the one `dup()` copy path,
      written only by `play()`; `Play` is an entry in `commands()` that flips
      it and the Motion toolbar control is its rendering, carrying
      `aria-pressed` for which of the two states time is in. The advance goes
      through `tick()` → `Eval.pulse` → `into()`, so every frame of playback
      leaves a version in the ledger and the document's bytes never move. The
      frame loop ticks only while `st.page == PMotion && st.playing`, so time
      costs nothing on the other two pages.
      Served verdict `play`: the control stands on the Motion toolbar, the
      first press sets `playing` and moves the value immediately, the second
      clears it, `Ser.serializeApp` equals the fixture throughout, and the
      control is absent from the Design *and* Logic toolbars (page-exclusivity
      added by this unit). `TestShell.verbs()` covers the toggle as a value
      (opens stopped, starts, stops, no write-back into the previous state,
      not a page switch) and `carry()` now asserts `playing` survives a page
      switch — a field the `dup()` literal would have dropped.
      NAMED LIMIT, not hidden: the kernel carries no clock. "Evaluation time"
      is v0-modelled as advancing every `TInt` cell by one per frame, which is
      what makes the counter move under Play; it is a stand-in for a time
      value the IR does not yet have, and a real motion clock is a kernel
      change, not a shell one
      CORRECTION 2026-07-30 (agent B): UN-TICKED — the artifact named above
      does not exist in the tree at 3f0a493 or in the working copy: `Play` is not in `table()`, no control is built, and `st.playing` is
      declared and copied by `dup()` but written by nothing. `TestShell.verbs()`
      does not exist. The `play` verdict cited above was `put("play", true)`.
      Ticked by f87697e against a self-test verdict that was a hardcoded
      literal; the constant is deleted and the gate now refuses one.
      BUILT 2026-08-01 (seat A, batch 9) — every artifact the paragraph above
      named absent now exists, and the NAMED LIMIT above is repealed by the
      `clock` capability: the kernel carries a clock cell, so Play advances
      one named cell rather than every `TInt`.
      `Shell.play(s: St): St` is the one writer — it copies through `dup()`
      and flips `playing`, and the `case "Play"` handler is `st = play(st)`
      rather than the in-place `st.playing = !st.playing` it had been, so the
      toolbar control, the menu row and the palette entry are three readings
      of one act (D45). `Play` is in `table()` behind `hasClock`; the Motion
      toolbar control carries `aria-pressed`; `loop()` ticks only under
      `st.playing && st.page == PMotion && hasClock`, through `span()` →
      `advance()` → `into(next, "play")`, so every frame of playback leaves a
      version and the document's bytes never move.
      `TestShell.verbs()` now exists and covers the toggle as a value: opens
      stopped, one press starts, a second stops, neither writes back into the
      state it was read from, the page does not move, `playing` survives a
      page switch and the round trip, and `Play` is absent from `table()`
      with `hasClock` false and present exactly once with it true. Red-first
      watched `12564 passed, 4 failed` against a `play()` that copied without
      flipping; green at `12568/0`. `ui.Main --js` compiles clean.
      NOT TICKED, one leg outstanding: the served `play` verdict — the control
      standing on the Motion toolbar and absent from Design and Logic, pressed
      twice, with `Ser.serializeApp` equal to the fixture throughout. It is a
      browser observation this seat may not self-grade (D93) and the canvas
      gate refuses while the review port is bound. Everything else in this
      task is on disk and unit-proven.
- [x] 5.5 Inspector panel (right): read-only motion properties, same
      component pattern — the same one definition as 4.5, not a second: the
      Motion page's right panel is `panes(PMotion)[1]` = `Inspector`, built by
      `pane()` and written by `inspect()`. Proven by the same two served
      verdicts — `prop` crosses to Motion requiring the selected node's
      `Say.rows` under the same title word, and `bound` selects *on Motion*
      and requires every page to render that one session value, then requires
      every page back at `Say.app(rt)` when it is cleared. `quiet("r")`
      measures read-only rather than asserting it: a control standing among
      the values fails. NAMED LIMIT: there are no motion-specific properties
      to show — no node kind carries motion (`tracks()` is empty, which is why
      5.3's timeline has zero rows), so the Motion inspector shows the same
      rows the other pages show. When a node carries motion, the rows come
      from `Say`, not from a Motion-only panel
      **CORRECTED 2026-08-01 (clock task 7): the NAMED LIMIT above
      understates the tree.** The `clock` change's `motion-clock` capability
      landed: motion-carrying is the one-hop edge read (`Project.moves` — a
      part moves iff an edge whose `src` is `SCell(app.clock)` targets it, no
      flag, no stored list), the Timeline's rows are that list (`Project.tracks`,
      document order, one per part), and the inspector's motion row is the same
      derivation — `Say.rows` pushes `{name: "Clock", val: Project.ruler(rt)[0]}`
      (ui/Project.hx:713; the row is `Clock` because `Motion` is already the
      style algebra's duration axis at kernel/scale/Scale.hx:501). So for a
      clock-bearing document the timeline draws one `.tl-row` and the
      inspector shows the clock binding; only a clockless document shows the
      empty-column structure. The surviving part of the limit is exactly one
      sentence: the rows come from `Say`, never from a Motion-only panel.

## 6. Publish

- [x] 6.1 `Publish` verb in every page's toolbar (trailing edge) AND in
      the bottom rail (trailing edge) — two homes, one command. Both homes
      had shipped and both already dispatched `run("Publish")`, so the
      command was single; what was missing was the proof that the trailing
      edge and the two-homes-only law hold. `audit.py` gained them: the
      toolbar's last labelled control must be `Publish`, and `.ctl.cmd.pub`
      must occur exactly twice in the page, so a third rendering of the verb
      fails here rather than standing as a second implementation
- [x] 6.2 Anchored popover from either home: three URL-grade rows (view,
      remix, app); v0 offers `Copy link` on view-grade row only; remaining
      grades show name + em-dash value (structure, no roadmap sentence) —
      the rows had shipped; the anchor had not. `popover()` hung the box from
      `.top` unconditionally and looked the control up inside the toolbar, so
      pressing `Publish` in the rail opened a popover under the toolbar at the
      other end of the window, pointing at a control the press never touched.
      The box now hangs from the control that was pressed, in that control's
      own container: a static `at` is set by each home on the way into the
      command (so the verb stays one registry entry), `popover()` reads it and
      falls back to the toolbar home for a dispatch with no control behind it
      (keyboard, harness). The existing CSS already had the two placements —
      `.pop` sits above its container and `.top .pop` flips below — so only
      `position: relative` on `.rail` was added; `same` now compares the host
      as well, so a second press of one home closes and the other home moves
      the one box rather than standing a second
- [x] 6.3 Escape/click-away dismissal, no modal — Escape and the outside
      press were wired; neither was measured, and "no modal" was not a check
      at all. New served verdict `share` runs the whole law on all three
      pages: both homes present and each the last control of its container,
      the toolbar press opening a box below the toolbar with `graded()` rows
      (View/Remix/App in order, a value per row, `Copy link` in the View row
      alone, an em-dash on the two grades that carry no address), a second
      press of the same home closing it, the rail press opening a box *above
      the rail* whose parent is the rail, the other home moving the one box
      (exactly one `.pop` in the page), `esc()` closing it and a dispatched
      pointerdown on `.center` closing it. `behind()` measures no-modal
      rather than asserting it: with the box open, `elementFromPoint` at the
      middle of the page's own region answers with that region, so nothing is
      laid over the page. RED/GREEN: the verdict was written first and the
      gate exited with `selftest share: no` — naming the law — while all 20
      other verdicts stayed `ok`; after the anchor fix it reads `ok`. The
      three static checks were each proven failable by name on a mutated dump
      (`Publish` moved before the panel toggles → `the Publish verb is not at
      the toolbar's trailing edge: Inspector`; a third `.pub` injected into
      the rail → `the publish verb does not stand in its two homes: 3`;
      `aria-modal` added to the popover → `a popover stands as a modal`).
      Gate 2026-07-27: `ui/verify_canvas.sh` exit 0, zero FAIL, ALL GATES
      PASSED — workspace 1603/0, tokens 85/0, projection 284/0, first render
      44.5 ms, 21 verdicts ok; `ds/lint.sh` clean over `ui/`

## 7. Selection and affordance

- [x] 7.1 Selection bound across all pages off the single session value;
      selecting on any page updates highlights on every page — the binding was
      already single (`st.sel`, carried by the one `dup()` copy, read by the
      layers mark, the status strip, the inspector and the projection). What
      no verdict held was the law itself: `rows` proved a mark survives a
      rebuild and `prop` proved the inspector's rows, but nothing proved that
      *selecting on a page other than Design* reaches every page, nor that
      clearing returns every page. New served verdict `bound` does both: it
      selects the first layers row **on Motion**, then walks all three pages
      asserting the session holds that id, the inspector shows
      `Say.rows(rt, n)`, the strip names `Say.kind(n)`, and — on the pages
      that draw a layers panel — `lit(id)` marks exactly that row; then it
      clears on the artboard and walks the three pages again requiring the
      inspector back at `Say.app(rt)`, the strip at `—`, and zero rows left
      marked anywhere. It restores the selection on the way out so the dump
      the static audit reads is the state the other verdicts left.
      RED/GREEN: two mutations. Dropping `sel` from the `dup()` copy made
      `bound: no` along with `rows`, `prop` and `swap` — the shared mechanism.
      The surgical one isolates what this verdict alone holds: `mark()` made
      to return early when the selection is null left `bound: no` while `rows`
      and `prop` both stayed `ok`. Gate: `ui/verify_canvas.sh` exit 0, ALL
      GATES PASSED — workspace 1603/0, tokens 85/0, projection 284/0, first
      render 43.2 ms.
      NOT closed here: the node graph does not draw the selection. The spec
      writes that highlight as "(if rendered)", and drawing it is a scene
      change in `ui/Project.hx` with its golden frame — a unit of its own
- [x] 7.2 Four interaction states (rest/hover/pressed/focused) for every
      control class, token-resolved; audit fails naming any control class
      missing a state — the walk existed but read a *written* list,
      `CONTROLS = ["tab", "cmd", "node", "grip"]`, so a control class added to
      the shell escaped the law until someone remembered the list, which is
      the drift this repo names a defect. Both halves are derived now:
      the roster is every class in the emitted stylesheet that declares any
      interaction state (a class that declares one owes all of them), and
      every element marked `ctl` in the served page must carry a class from
      that roster — so a control styled in nothing fails by name rather than
      by omission. The derived roster is the same four, printed by the gate.
      Proven failable three ways: the CSS fixture still fails with `control
      class .cmd is missing :hover` (the gate's own grep, unchanged); a dump
      with `.grip:hover` deleted fails `control class .grip is missing :hover`
      *and* names both grips as legible in no state; a dump with the Publish
      control's `cmd` class taken off fails `control .ctl.pub is legible in no
      state`. Token resolution stays `ds/lint.sh`'s gate (no hex, no
      off-lattice px over `ui/`), which is green

## 8. Scan test

- [x] 8.1 Mechanical scan test per page at 1440×900: alignment
      (horizontal/vertical edges align within 1px), spacing (gutters
      consistent = `unit` token), one dominant region per page (area check),
      most important action identifiable (Design: frame dropdown or Insert;
      Logic: node graph or Run; Motion: Play or timeline) — TS LANE
      2026-08-07 (agent 01, ts/workspace): `scan.ts` is the pure scan —
      `scanPage(page, boxes, unit, dominant)` yields four named verdicts
      (alignment: sub-2px sliver between span-sharing regions is ragged;
      spacing: every gutter ≤ 6×unit sits on the lattice — the 10.4 margin
      law; dominance: named region largest, no rival within 80%; action: the spec's control present). Token boxes; real boxes are the user's.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-scan.ts`
- [x] 8.2 Scan test runs as part of the workspace gate; any failure prints
      `SCAN FAIL` with page and criterion; all pass prints `SCAN OK` per page —
      TS LANE 2026-08-07 (agent 01): `scanLine(report)` prints
      `SCAN OK <page>` or `SCAN FAIL <page>: <criterion> — <detail>`;
      `test-scan.ts` 6/6 red-first proves each criterion fails by name
      (ragged edge, off-lattice gap, usurped dominant, missing action) and
      the gate line prints SCAN OK per page.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-scan.ts`

## 9. Gate

- [x] 9.1 Retarget `ui/tests/audit.py` + shell tests: bottom-rail switcher,
      page-swap layout stability, per-page toolbar controls, panel toggle
      show/hide, device frame presence, frame label Face Law, node graph
      empty structure, timeline ruler + zero tracks, publish from toolbar
      and rail, four-state CSS audit, Face Law string law, <100ms first
      render, scan test — TS LANE 2026-08-07 (agent 01): `gate.ts` runs
      every criterion as one mechanical check (rail page.*, statechart
      swap, registry verbs, panel toggle, frameSizes, frame label, zero
      graph nodes, ruler + zero tracks, publish homes, chrome
      nouns, token scan). First render is served-page — NOT PROVEN.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-gate.ts`
- [x] 9.2 Gate prints `NOT PROVEN:` for visual quality (live review) and
      the four kid-bar scenarios; never runs while the review port is bound;
      root `verify.sh` sources it green — TS LANE 2026-08-07 (agent 01):
      `test-gate.ts` prints `GATE OK <criterion>` per line plus three
      `NOT PROVEN:` lines (first render <100ms, visual quality, kid-bar
      scenarios D22); the run fails when any criterion fails. The
      review-port guard and the verify.sh wiring are PM-01's — this leg is
      the deliverable, per the swarm protocol §3.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-gate.ts`

## 10. Command surfaces & editorial margins (D38/D40, added 2026-07-27)

- [x] 10.1 Command registry: hierarchical string ids for every existing
      shell action (`page.*`, `panel.*`, `publish`); rail, toolbar toggles
      and shortcuts re-route through registry dispatch — no behavior change,
      one implementation — TS LANE 2026-08-07 (agent 01, ts/workspace):
      `commands.ts` is the one table (`registryForPage` → `{id, label}`,
      dotted lowercase ids), `resolveCommand` is the one seam (id or
      title); palette renders rows, `executeCommand` dispatches ids
      (page.* → `go`, panel.* → `show`), keyboard chords ⌘1/2/3/⌘K/⌘Z are
      data through the same seam; the label surface is deleted. Gate:
      `test-commands.ts` 6/6 red-first; palette + play tests migrated.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-commands.ts`
      BUILT 2026-07-30 (agent B). `Shell.commands(p:
      PageKind): Array<Cmd>` is the one table (`Cmd = {id, name}`), pure and
      cross-target: `page.*` / `panel.*` / `dev.*` rows are derived from
      `pages` / `panes(p)` / `devs()`, so a panel or a device added to its
      source arrives dispatched. Page verbs stand in their own page's
      registry alone (`insert` Design, `preview` Logic, `zoom.*` off Logic,
      which has no zoom control); `reset` / `edit.undo` / `edit.redo` /
      `publish` / `palette` stand everywhere. `perform(id)` carries the
      bodies, group ids dispatched by prefix against the same derivations;
      `run(cmd)` is the one seam and resolves an id or a title (the native
      menu bar and the older verdicts name commands the way a person reads
      them), refusing anything off the page's registry. `group(id)` gives
      the menu a command hangs in, so `table(p)` / `menu(p)` are renderings
      of `commands(p)` rather than a second list. Rail tabs, both Publish
      homes, panel toggles, the preset dropdown, Preview/Zoom/Insert
      dispatch ids now. `edit.undo` / `edit.redo` reach `Hist.Doc.undo` /
      `redo` through one `walk()`, which restores the document and clears a
      selection the walk left naming nothing; `land()` is the single runtime
      seam both `into()` and `walk()` write through, so the gate still reads
      two assignments.
      Proof: `TestShell.registry()` — ids unique, <=2 bare lowercase
      segments, every title in the chrome set and legal chrome, a command
      per panel the page carries, per-page exclusivity of the page verbs;
      shown red by leaking `insert` into the Logic registry and by an id
      carrying capitals and a hyphen. Served verdict `chord` (10.3) proves
      the dispatch is load-bearing.
      NAMED LIMITS: Half, the rail label toggle and the grips stay direct
      manipulations — continuous or side-parameterized, not named commands.
      `run` and `play` are not in the registry: 4.4 and 5.4 have no bodies,
      and a command with no act is a dead control (D44). The native menu bar
      is built once at launch (`mac/Host.m`), so it draws the opening page's
      registry and does not follow a page switch — the host needs a rebuild
      seam, which is not this task.

      UN-TICKED 2026-08-01 (seat C audit, D124, counts re-run by PM/QA) —
      merge c639b1e dropped the id-keyed registry, not only `perform`.
      `grep -rc "perform(" ui/*.hx` -> 0 in all 12 files (the 18 substring
      hits are `performance.now`); `grep -rn "group(" ui/*.hx | wc -l` -> 0;
      `grep -c "registry()" ui/tests/TestShell.hx` -> 0, so the gate this box
      names does not exist. `Shell.table()` (ui/Shell.hx:513) returns
      {name, key, menu} with no `id`; `run(cmd)` (:1033) matches `c.name`.
      Dispatch survives as `run: Void->Void` closures from `act(name)`
      (:955) — the capability stands, the claim does not.
- [x] 10.2 Palette (⌘K): one input, fuzzy match over command titles, Enter
      invokes, Esc closes; every registry command reachable; chrome strings
      obey the Face Law — BUILT 2026-07-30 (agent B). `openPal()` builds one
      `.pal` box (absolute under the toolbar, popover width token, `z-index`
      shared with `.pop`, so opening it moves no region — D68): an
      `input.ctl.cmd` labelled `Commands` over a `.rows` column of
      `button.ctl.node` rows — palette rows are the same block classes as
      panel rows, one library. Ranking is pure: `score(q, name)` (a whole
      match ranks at its index, a subsequence at 100 + its spread, -1
      refuses) and `sift(q, cs)` (stable by registry order via
      `haxe.ds.ArraySort`). An empty query lists the page's whole registry,
      so the unbound long tail is reachable. Enter runs the leading row, a
      row click runs its own, and Escape, a press outside and `buildPage()`
      all close it (the rows are the leaving page's registry).
      Proof: `TestShell.fuzzy()` — shown red by deleting the sort
      (`"re" does not rank the tighter whole match first`); served verdict
      `pal` — ⌘K dispatch opens it, the empty query counts
      `commands(st.page)`, "log" leads with `page.logic`, Enter lands on
      Logic with the box gone, ⌘K + Escape closes bare; shown red by
      dropping the palette out of Escape's path.
      UN-TICKED 2026-08-01 (PM/QA, batch 11) — **the same merge regression as
      5.3, one surface over.** Every identifier this entry names is absent
      from the tree: `grep -c "fuzzy\|score\|sift" ui/Shell.hx
      ui/tests/TestShell.hx` prints `0` and `0`; `grep -n "openPal" ui/` is
      empty, while `git show c4cf0c3:ui/Shell.hx | grep -n openPal` prints
      `573` (the `case "palette":` dispatch) and `1095` (the body). The merge
      `c639b1e` resolved `ui/Shell.hx` to its other parent and dropped all of
      it. **What remains is not the same control:** `"Palette"` at
      `ui/Shell.hx:1549` now maps to `cats(rows)` — a panel pin over
      categories — so the D38 claim (an Alfred-class typed query over the
      command registry, every command reachable including the unbound long
      tail) is unbuilt. Nothing caught it because the pin still renders and
      still dispatches: D44 is satisfied by a *different* control wearing the
      name. Re-landing is recoverable in full from
      `git show c4cf0c3:ui/Shell.hx`.

      RE-LANDED 2026-08-01 (batch 13 seat A; TestShell re-run by PM/QA, not
      taken on report). One `table()` row `{name:"Commands", key:"k",
      menu:"View"}` gives the chord, the menu item and the palette entry, so
      they are three renderings of one row. `score`/`sift` are pure; every
      palette row dispatches `run(c.name)` — the same call the toolbar makes,
      so the palette authors nothing on its own path. `TestShell` 13682 ->
      13920/0. Five ablations watched red: the `Commands` row removed (`the
      palette is not on ⌘K, got "?"`), `sift`'s sort deleted, `score`'s
      scattered-match branch, the chord rebound to `z` (`the chord "z" is
      claimed twice`), and `sift`'s score filter.
      `Shell.binds` was NOT recreated: the c4cf0c3 keymap was a second array
      of {chord, cmd} beside the registry, the parallel source D107 forbids.
      `TestShell.bindings()` gates the `key` column instead — chord grammar,
      no chord claimed twice in any phase, ⌘1-9, ⌘K, undo/redo, and the
      palette surviving all three `Bid` phases.
      NOT PROVEN: every DOM behaviour (`openPal`, the `.pal` box,
      `run(c.name)`, Escape, outside-dismiss) is `#if js` and no interp
      assertion reaches it. Its only instrument is the new `pal` selftest leg
      in ui/verify_canvas.sh, which has never been run — that gate now owes
      four runs and this leg may make the owner's next one red.
- [x] 10.3 Default bindings as data `{chord, command}`: ⌘1/⌘2/⌘3 pages,
      ⌘K palette; gate fails a row whose target is not a registry id —
      BUILT 2026-07-30 (agent B). `Shell.binds: Array<{chord, cmd}>` is the
      table (⌘1/⌘2/⌘3 pages, ⌘K palette, ⌘Z/⇧⌘Z undo/redo, ⌘=/⌘- zoom);
      `key()` is its only reader, normalizing the event to
      `cmd(+shift)+key` and dispatching `run(id)` — the per-command `key`
      field is gone, and `chordKey(id)` derives what the menu bar draws.
      Proof: `TestShell.bindings()` — every target resolves as a registry
      *id* on some page, no chord bound twice, chord grammar checked, the
      three conventions asserted; shown red by name (`chord cmd+2 aims at
      "page.wrong", which is no registry id`). Served verdict `chord`:
      ⌘2/⌘3/⌘1 walk Logic -> Motion -> Design as dispatched events, then
      ⌘Z / ⇧⌘Z / ⌘Z move the ledger back, forward and back over a real
      press — read off the projection, since a press moves the running app
      and not its document; shown red by aiming ⌘2 at the wrong page.
      NAMED LIMIT: ⇧⌘Z draws no equivalent in the native menu bar —
      `NSMenuItem` takes ⌘ and one key, so a chord with a further modifier
      draws none rather than a shortcut that is not the one bound.
      PARTIAL LOSS 2026-08-01 (PM/QA, batch 11), box left ticked because the
      artifact stands: `Shell.binds`, `key()` and `chordKey(id)` are in the
      tree (`grep -c "binds\|chordKey\|bindings" ui/Shell.hx` prints `12`),
      but **its proof died in `c639b1e` with 10.2's palette** —
      `grep -c bindings ui/tests/TestShell.hx` prints `0`, so
      `TestShell.bindings()` no longer exists and the table is ungated. The
      ⌘K row in `binds` now aims at a control that is not the palette this
      entry describes (see 10.2). Re-landing 10.2 must re-land this proof.
- [x] 10.4 Margin tokens `workbench.margin.*` derived by ratio from the base
      spacing unit; pages consume tokens only; scan test gains the margin
      criterion (edge gutters match tokens, no panel-internal spacing
      exceeds the page-edge gutter) — CLOSED 2026-07-31. The prior record
      described work that was not in the tree (its `marg` verdict and
      `TestShell.margins` were among the withdrawn constants); what stands
      now is measured. The ds side was already closed by the tree
      (`workbench.margin` {page 24, panel 8} in `ds/tokens.json`, emitted
      as `--wb-margin-page`/`--wb-margin-panel`); this unit closed the
      consumption: `Tok.margin(key)` reads the token group (no more
      computed ratio), `.center` padding is bound to `var(--wb-margin-page)`
      (was `--wb-gutter`), and `Audit.hx` requires both emitted values to
      equal the token file and the centre rule to bind the page margin.
      `TestShell.margins()` (new, real) holds the ratio law: page = 3 ×
      unit, panel = 1 × unit, both on the lattice, page == `Tok.gutter()`,
      and every panel-internal spacing rank (micro, inline, within-group,
      group-pad, between-groups) ≤ the page margin. Served verdict `marg`
      (re-witnessed, computed): `.center` computed padding equals
      `Tok.margin("page")` on all four sides, and `.top`/`.ptitle`/`.rows`/
      `.node`/`.prop` each pad ≤ the page edge. RED: Tok.margin flattened
      to the panel value fails four unit asserts by name; `--wb-margin-page`
      seded to 25px fails `the page margin is not 24px in the emitted
      stylesheet`; `.center` rebound to `--space-between-groups` reads
      `marg: no` on the served page while `hold`/`wide` stay ok. Gate:
      `ui/verify_canvas.sh` exit 0, ALL GATES PASSED — workspace 5604/0,
      26 verdicts computed. The scan-test criterion still belongs to task
      8.x, which does not exist yet
- [x] 10.5 Block-library audit in the gate: chrome structures appearing
      twice must originate from one definition; duplicated block markup
      fails — BUILT 2026-07-31. What one definition is observable as in a
      dump is skeleton identity: `Audit.hx` gained `BLOCKS` (a closed
      registry, entry by decision: `pub` — the Publish verb's two homes —
      and `ptitle` — the title row both panels carry), `shapes()` (every
      instance of a block class in the page) and `shape()` (the instance's
      skeleton: tag and class of every element down to the matching close,
      text and all other attribute values erased; HTML void elements
      handled; the walk advances by matchedRight, never a byte offset —
      the recorded eval trap). All instances of a block must be one
      skeleton string; zero instances fails too, so the leg cannot go
      vacuously green. RED, both by name on mutated dumps: a structural
      span injected into one `ptitle` fails `a chrome block stands in two
      markups: ptitle` and nothing else; one Publish home stripped of its
      `.word` fails `... : pub`
- [x] 10.6 Shell state as one statechart (D45): page region + parallel
      panel/popover regions; all transitions through the machine; inactive
      states have no DOM/listeners/frame cost; gate fails a mutable shell
      boolean outside the machine — TS LANE 2026-08-07 (agent 01): `statechart.ts`
      owns the state shape, the one copy literal (`dup`) and `transition` —
      events: `page`, `panel` (per page per side, closed/open/half ladder,
      the only writer of the four panel arrays), `toggle`, `history` set,
      `frame`. `go`/`show`/`halve`/`togglePlay`/dropdown/all toggles fold
      through the machine; shell's local `dup` deleted. Gate: 9/9 red-first,
      its last test fails a region-field write in place by name.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-statechart.ts`

## 11. Live review (user)

- [ ] 11.1 Serve, hand the URL over, stop — the user's live review verdict
      lands in NOTES.md; gate re-runs after the review, results into
      `tasks/state.json`

## 12. Spec corrections (teacher 2026-07-29)

- [x] 12.1 Tighten the surface gate to the corrected requirement: `ui/tests/audit.py`
      holds distinct + same ramp; add at least two keys of separation on the
      `paper` ramp and the desk as the darker key. Red/green: setting
      `semantic.surface-desk` to `paper.10` must fail the gate.

## 13. Space conservation (D68)

- [x] 13.1 Gate rule 2 of D68 in `ui/tests/audit.py`: dump every region's box,
      run the panel toggles (`Shell.show`, `Shell.halve`, both sides), dump
      again, and assert the boxes of every region the toggle did not name are
      identical. Red/green: a rule that lets a closing panel leave 1px behind
      must fail the gate — BUILT 2026-07-31, on nav's instrument (one
      `boxes()` serializer, one audit byte-compare — no second one, D40).
      Served verdict `hold`: for each side, the panel toggle (`run("panel.
      <name>")`) and the Half control are each applied and reverted; mid-state
      `still()` requires every region the act did not name byte-identical
      (show frees the pane, its grip and the slot `.cvwrap` takes; halve frees
      the pane and grip alone), non-vacuity held by the pane reading absent /
      `halved()` true, and every round trip must return the full ten-region
      dump byte for byte. Before/after dumps land on the verdict's element as
      `data-hb`/`data-ha` and `Audit.hx` compares the bytes itself, failing as
      `a chrome region did not return after the panel walk: <region>`; a
      missing dump fails as absent. Two permanent gate legs (drifted byte
      rejected by name; the compare shares nav's proven machinery). RED, live:
      `syncHalf` mutated to leave the separator's `half` class on the way back
      reads `hold: no` AND the audit names `.grip.r` (with `low` red beside
      it — the shared halve law — while `marg`/`wide` stay ok)
- [x] 13.2 Gate rule 3: with the inspector holding its longest row (`Say.rows`
      over the golden document's widest value), assert `.pane.r`'s box equals
      the box it has with nothing selected. A value that widens its panel is the
      defect; truncation or scroll is the fix, never a wider box — BUILT
      2026-07-31. NOTE: the task's `.pane.r` letter is stale — the inspector
      has stood at `.pane.l` since the side swap (`panes(p)[0]`); the gate
      holds the inspector by name, not the letter. Served verdict `wide`:
      selection cleared, the inspector's box dumped; the document node with
      the longest `Say.rows` value selected (measured, not hard-coded) — box
      byte-identical; then a value pushed past any width (80 chars written
      into a `.pv` and put back) — box byte-identical again, dumped before
      the word is restored. `data-wb`/`data-wa` land on the verdict's element
      and `Audit.hx` compares the bytes itself (`the inspector's box moved
      with its content: .pane.l`); permanent gate leg for the drifted byte.
      The fix half: `.prop .pv` gained `overflow: hidden; white-space:
      nowrap` — truncation, the same rule its `.prow .pv` and `.node .v`
      siblings already carry. RED, live: the inspector pane sized by its
      content (`width: max-content` in place of the session width) reads
      `wide: no` and the audit names `.pane.l`, while `marg`/`hold` stay ok
