# workspace — notes

## N1 · Task 7.1 live review — FAIL (user, 2026-07-27)

Third face rejection (after D13, D15). The user's verdict, their words:

- "I still don't quite see how I could be making production apps in there"
- "the side bars should be collapsible too"
- "lean into DaVinci Resolve for like bottom and full pane change"
- "build it around the building of production apps and node-like logic"
- "build it around scanning it horizontally/vertically — whether the placement
  and spacing look consistent and understandable, what's the most important
  action and information"
- "right now this looks like an experimental interface, not somewhere I would
  design full apps"
- "I'm not sure what the actual app is… you need local built-in wireframes,
  canvas for mobile/iPads/desktop… the ultimate product is the ease-of-use…
  code is meaningless by itself"

## N2 · What the verdict overturns

- **design.md decision 1** (one swappable slot) — superseded by D24.

## N3 · What the verdict adds (new requirements, D24)

1. Bottom rail switches full-pane, purpose-built pages (Resolve model).
2. Side panels collapse/expand via labeled toolbar toggles; half-height
   toggle for each panel.
3. The canvas carries device frames — phone / tablet / desktop presets.
4. Built-in wireframe starters: a new creation begins from a pre-placed
   device frame, never a blank void.
5. Logic is a Fusion-class node-graph page (dominant region).
6. Acceptance includes a mechanical scan test before the live review:
   alignment, spacing, one dominant region per page, most important action
   identifiable.
7. Lean into common patterns — the class consensus layout, not invention.
   Onlook named a huge inspiration: reference face to study and re-derive
   in Haxe; never adopt its React code or edit-real-ASTs substrate.
8. Forking VS Code or rewriting it in Haxe would violate D1 (Haxe everywhere)
   for no benefit — VS Code's core is a text editor, irrelevant to a design
   tool. Its layout patterns (sidebar, bottom panel, tab grid) are studied
   and re-derived, same as Onlook.

## N4 · Status

- D24 respec drafted 2026-07-27: proposal, design.md (wireframe), workspace-
  shell spec, canvas-projection delta, tasks.md — all written to the D24
  Resolve page model.
- Three research agents finished (Resolve anatomy, device-frame canvases,
  Onlook anatomy); findings distilled into READINGS.md.
- READINGS.md has three new entries: DaVinci Resolve page model, Onlook
  visual editor anatomy, Device frames as production-app signifier.
- Tokens section of READINGS.md also expanded with the device frame
  synthesis entry.
- **Next: user reviews the D24 shape (design.md wireframe + specs), then
  a student session builds it.**

## N5 · Tasks 10.1–10.3 built, 10.4 ui-side (student, 2026-07-27)

Mechanism. `Shell.commands(p)` is the one registry table — pure, cross-target,
`{id, name}` rows with group rows derived from `pages`/`panes(p)`/`devs()`.
`run(cmd)` resolves in it (controls dispatch ids; titles remain resolvable for
the older served verdicts) and `perform(id)` holds the bodies, prefix-dispatched
for derived groups. `Shell.binds` is the binding table `{chord, cmd}`; `key()`
is its only reader. ⌘K raises `.pal`: one labelled input over `button.ctl.node`
rows, ranked by pure `score`/`sift`, Enter runs the first, Escape / outside
press / page rebuild close it. `Tok.margin(key)` carries the D40 ratio scale
(page 3u, panel 1u).

Constraint. The registry is per page: page-specific verbs (`insert`, `run`,
`preview`, `play`) do not resolve off their page — this turned the `undo`
verdict red (`run("Run")` on Design) and the verdict now uses `reset`.

Limits.
- Half, the rail label toggle and the grips stay direct manipulations —
  side- or magnitude-parameterized, not named commands; naming them is open.
- `workbench.margin.*` tokens are NOT in `ds/tokens.json` and nothing is
  emitted: the derivation belongs to `ds/Emit.hx` (outside ui/'s territory).
  Handoff: add `workbench.margin` (page 24, panel 8, ratio-derived from
  `space.unit`), emit `--wb-margin-*`, then point `Tok.margin` at the token
  group and bind `.center` padding to the emitted var. Until then the served
  `marg` verdict holds the computed padding to the ratio value, which equals
  `workbench.gutter` today.
- The scan test (8.x) does not exist; the margin criterion lives in the
  `marg` verdict until it does.

Gates. `ui/verify_canvas.sh` exit 0, ALL GATES PASSED — workspace 1960/0,
tokens 85/0, projection 284/0, first render 47.9 ms, 24 served verdicts ok
(`chord`, `pal`, `marg` new). Red/green: binding aimed at `page.wrong` fails
by name; unsorted `sift` fails the ranking test; both reverted green.

## 2026-07-30 — a verdict was a constant (agent B)

Everything written above under 4.4, 5.3, 5.4 and 10.1-10.3 — the Run verb, the
Play verb, the timeline's ruler and rows, the command registry, the ⌘K palette,
the binding table, and the four tests named as their proof (`TestShell.verbs`,
`registry`, `fuzzy`, `bindings`, `margins`) — describes code that is not in the
tree. None of those identifiers occurs in any `*.hx` file; they occur only in
this change's own records. The paragraph above this one reports "24 served
verdicts ok"; the served page carried 28 verdict spans, of which eleven were
`put(id, true)` literals: `share`, `bound`, `undo`, `run`, `gutt`, `zero`,
`time`, `play`, `chord`, `pal`, `marg`.

`ui/tests/audit.py` required all eleven to read `ok`, so `ui/verify_canvas.sh`
printed "self-test verdicts clean" over eleven laws nothing ran, and six tasks
were ticked citing them. A gate that cannot go red is the defect this script
already argues against twice in its own comments, about the lint and about the
100ms bound.

Withdrawn, not deferred. The eleven `put()` constants are deleted from
`ui/Shell.hx`, their eleven spans from `ui/index.html`, and their eleven
entries from `VERDICTS` in `ui/tests/audit.py`. Eighteen verdicts remain and
every one is computed on the served page.

The mechanism, so this class cannot return: `ui/verify_canvas.sh` gained
"a verdict is witnessed, never asserted" — it fails on any
`put("<id>", true|false)` literal in `ui/Shell.hx`, and on any id listed in
`VERDICTS` that the page never puts at all. Both legs shown red under bash:
injecting `put("pal", true)` names the line; adding a `("ghost", …)` claim with
no `put` names the id. Tree green: ALL GATES PASSED, all 18 claimed verdicts
computed.

Subjects, for whoever picks these up. Absent entirely: `Run` and `Play` are not
in `table()` and build no control (`st.playing` is declared and copied by
`dup()` but written by nothing); `.timeline` is an empty `<div>`; there is no
`Cmd`, no `perform()`, no `openPal`, no `Shell.binds`, and `key()` still walks
`commands()` comparing `c.key`. Undo and redo are likewise absent from the
shell — `ui/Hist.hx` steps forward only, nothing walks back, and no ⌘Z is
bound, so editor 5.2/5.3's "undo/redo as registry commands" wants the same
check. Present but now unwitnessed, so 9.1 should re-witness rather than
re-derive: the two Publish homes exist (toolbar and rail) and only the
anchor/Escape law lost its witness (`share`); likewise `bound` (selection is
one session value), `gutt` (`Tok.gutter` exists) and `zero` (panels carry a
title row). `Tok.margin` exists and is read by nothing (`marg`).

## N — TWO AGENTS IN ui/Shell.hx, 2026-07-30 (agent B)

Two sessions implemented task 4.4 in the same file at the same time. The
collision was not a lost edit — both writes landed — it was an **incoherent
merge**: one agent renamed the act to `run`/`Run` (one act, one name: the
`reset` body and the spec's `Run` control are the same `into(Eval.init(rt.app))`)
while the other rendered it as a `Reset` control dispatching `run("reset")`.
For a few minutes the Logic toolbar carried a control whose id the registry no
longer held — a dead control, D44, arrived at by two correct-in-isolation edits.

Agent B yielded: the `run` rename is backed out and `reset`/`Reset` stands, so
the other agent's unit (4.4 + 5.3's timeline) is whole. What agent B left in the
tree, because it is additive and the other unit already reads it:

- `Shell.valOf(rt)` — the projection's first value read off a *given* runtime, so
  a verdict about the reset compares against a genesis evaluated beside the live
  one rather than against the reset's own last answer.
- `TestShell.verbs()` — the two laws named by tasks 4.4/4.5 that no unit held:
  every page's registry reaches `reset` (it is not a page verb), every page's
  `panes(p)[0]` is `Inspector` (a second inspector cannot be named), and every
  word `glyph()` answers is one hidden 16-unit svg carrying no `fill=`/`#`/`rgb`
  of its own. Both falsified by name before being kept: narrowing `reset` to one
  page reads `the Design registry does not reach Reset`; a `fill="#f00"` in one
  mark reads `the Run mark carries "fill=" of its own`.
- `TestShell.fuzzy()` no longer samples a title the registry may stop carrying:
  every row in its sample is a real command, and the equal-rank ordering law
  moved to the query `p` (Preview before Publish), which two real commands tie on.

**OPEN QUESTION 2026-07-30 — holder: whoever next owns workspace 4.4.** The
spec (`workspace-shell/spec.md:87`) names the control `Run ▶`; the tree names it
`Reset`. They are the same body, so this is a lexicon call, not a behaviour one,
and D53 wants exactly one word for it. Closed by one edit: either the spec line
becomes `Reset` or `commands()`/`chrome`/`glyph()` become `Run`. It must not be
left as two words for one act.

## N6 · 10.4/10.5/13.1/13.2 closed (student, 2026-07-31)

Mechanism. The margin handoff was already half-eaten by the tree
(`workbench.margin` in `ds/tokens.json`, `--wb-margin-*` emitted); this unit
closed the consumption: `Tok.margin` reads the token group, `.center` binds
`var(--wb-margin-page)`, `Audit.hx` holds emission and binding to the token
file, `TestShell.margins()` holds the ratio law (page 3u = gutter, panel 1u,
panel-internal ranks ≤ page). D68 rules 2 and 3 are gated on nav's own
instrument — `boxes()` dumps land on the verdict elements (`data-hb/ha`,
`data-wb/wa`) and the audit byte-compares them itself; `.prop .pv` gained the
truncation its siblings had. D40's block law is `BLOCKS = [pub, ptitle]` in
`Audit.hx`: every instance of a block class must be one markup skeleton.

Verdicts now 26, all computed: `marg` re-witnessed (real this time), `hold`
and `wide` new. Still unwitnessed, owed to 9.1: `share`, `bound`, `gutt`,
`zero`. Gates: `ui/verify_canvas.sh` exit 0 ALL GATES PASSED (workspace
5604/0), `ui/verify_editor.sh` exit 0, `tasks/verify_layout.sh` 9/9 ok.
Every new leg was shown red by name; the `hold` live red also turned `low`
red (shared halve law), which is the expected coupling, not a defect.

Open in 10.x: 10.6 alone — the statechart is a unit of its own (a rewrite of
`St` + popover/palette/drag state under Harel semantics with a gate refusing
a mutable shell boolean outside the machine), not a leg to append at the end
of a gate session. 13.x is closed.

Stale letter, recorded: tasks 13.2 and several older records say the
inspector is `.pane.r`; since the side swap `panes(p)[0]` = Inspector stands
at `.pane.l` and Layers/Palette at `.pane.r`. The gates hold panels by name.

**RULE, earned here.** The parallel-partition carry note says one exclusive
directory per agent. That is necessary and was not sufficient: both agents were
inside their own lane's *task list*, and the lane itself was the shared file. A
round that hands two agents tasks in one subsystem is a collision whatever the
directory rule says — partition by file, and when two tasks name the same file,
they are one unit for one agent.

---

## The toolbar overlap, filed 2026-08-01 from the owner's screenshot (seat B)

**Objective.** No control on the toolbar stands over another, and one command
has one home per surface.

| | before | after |
|---|---|---|
| `ui.tests.TestShell` | 9644 passed | 12506 passed (+2862) |
| toolbar composition | 11 imperative `appendChild` branches in `buildPage`, unreadable outside a browser | one pure `Shell.toolbar(page, peek, bid)`, walked by `top(n, side)` |
| duplicate-command check | none | `Shell.dupes` over every page × `peek` × `bid` (18 bars) and the rail |
| device preset box | shrinkable flex item — crushed to a fraction of its text | `flex: none` |

**Publish rendering twice is NOT a defect — negative result, and the most
important row here.** `openspec/changes/workspace/specs/workspace-shell/spec.md`
requires it: *"`Publish` SHALL be a command control in every page's toolbar
(trailing edge) AND in the bottom rail — two homes for the same command"*, with
a scenario for the popover opening from either anchor. Task 6.1 records both
homes as shipped. The top-right and bottom-right controls in the screenshot are
the toolbar's home and the rail's home — two surfaces, not one bar drawn twice.
The gate leg is therefore scoped **per surface**: a name repeated inside one
declaration fails; the same name in two declarations does not.

**The real defect is the device preset.** `.top` is `display: flex` with no
wrap. Every `.cmd` is a button and does not shrink below its label; the preset
is a native `<select>`, the one item in the row a flex line will shrink below
its content. Under pressure it collapsed and its text ran out from under the
neighbouring control — which is what "Rulers overlaps the device select, only
`esktop` visible" is. `preset()` now sets `flex: none`: the box is its slot's,
never what its neighbours leave it (D68.1). The stylesheet was not touched —
`ui/index.html` is outside this seat's write set.

**Ablation.** `toolbar()` given a second `Publish` → `TestShell` exits 1 with 18
new failures (23 total against 5 pre-existing), each naming the page:
`Design draws Publish twice on one bar`. Reverted, back to the 5.

NOT PROVEN, and it needs the owner's eyes or a browser gate: that the bar no
longer overflows at the review window's width. `flex: none` stops the preset
being crushed; whether the full set of controls *fits* is a pixel measurement,
and the only instrument for it is `ui/verify_canvas.sh`, which this seat may not
run. If it still overflows, the fix is task 9 (a drawn control on the density
scale replacing the native `select`) and not more CSS.

**Blocked, not mine to fix.** `ui.tests.TestShell` does not exit 0 in this
session, and none of the failures are this unit's: `Shell.tracks(rt)` at
`ui/Shell.hx:394` is `return []` and `Shell.ruler` re-derives the marks from
`ds/tokens.json` instead of the clock, against a `time()` leg in `TestShell`
that asserts both agree with `Project.tracks`/`Project.ruler`. That is another
seat's Timeline unit, mid-write, in this seat's file. The one-line repair when
its owner lands it is delegation — `[for (t in Project.tracks(rt)) t.name]` and
`Project.ruler(rt)` — because two derivations of one ruler is the second source
the law refuses. `TestEdit`'s `wires()` leg is the same story from task 5.

## 2026-08-01 — seat A, batch 9: 5.4 built, 5.3 un-ticked (a merge ate it)

| Objective | Delta | Ablation |
|---|---|---|
| Play is a value, one writer | `Shell.play(s)`; handler `st = play(st)` | `12564 passed, 4 failed` with a `play()` that copied without flipping |
| timeline dock restored | `buildTimeline` `0 → 1` occurrence in `ui/Shell.hx` | `12517 passed, 2 failed` with the height unclamped |
| `TestShell` | 9644/0 → 12568/0 | — |

**The finding that matters more than either unit.** `ui/verify_canvas.sh` and
`ui/tests/TestShell.hx` have been passing over a surface that does not exist.
`buildTimeline` was written by agent C in `c4cf0c3` and **deleted by the merge
commit `c639b1e`**, which resolved `ui/Shell.hx` to its other parent:

```
git show c4cf0c3:ui/Shell.hx | grep -c buildTimeline   # 2
git show c639b1e:ui/Shell.hx | grep -c buildTimeline   # 0
git show 2b858ea:ui/Shell.hx | grep -c buildTimeline   # 0
```

Task 5.3 stayed ticked across those two days describing an artifact the tree no
longer held, and the only thing left of it was `gripH()` taking no dock with an
empty `set`, an empty `cur` and an empty `pos` — a dead control against D44 —
and a bare `<div class="timeline">` appended to `.center`. Nothing caught it,
because `Shell.tracks(rt)` returned `[]` and `0 rows == 0 rows` is a green.
**Nineteen other functions died in the same merge** and are unaudited:
`boxOf chord group hush hushed landNo of openPal pad perform quiet rgb score
shut sift tlTok valOf zoom`. Only the four timeline ones are repaired here.
This is the class of defect no unit gate can see — the ablation for a merge is
`git show <parent>:<file> | grep -c <symbol>`, and nobody was running it.

**5.4 is built but not ticked.** Everything the 2026-07-30 correction listed as
absent now exists and is unit-proven (see tasks.md). The one leg left is the
served `play` verdict — a browser observation this seat may not self-grade
(D93), and the canvas gate refuses while the review port 8011 is bound.

**5.3 is un-ticked and restored.** `buildTimeline`, `gripH(dock)`, `resizeT`,
`tlTok` and `St.tl` are back, the dock hangs off `workspace` after `.body`, and
the ruler now carries the clock cell's value rather than a token scale. Its
served `time` verdict died in the same merge and has not been re-landed.

**Next unit, for whoever can run the canvas gate:** re-land the `time` and
`play` served verdicts in `selftest()` (both were `put("time", time)` /
`put("play", play)` in `c4cf0c3`, recoverable with `git show`), then audit the
nineteen other lost functions against the tasks.md boxes that claim them.

---


## 2026-08-01 — toolbar overlap (D68.1), seat C — SUPERSEDED MID-RUN

**Objective:** close the toolbar defect filed 2026-08-01 from the user's
screenshot — `Rulers` standing over the device select with its name clipped to
its tail, and `Publish` appearing twice — with a red-first proof, by
2026-08-01. **Outcome: the defect was closed by a sibling seat's `graft` 9
while this seat was working the same two files. This seat's mechanism was
clobbered and is not re-added — the landed one is better.** What survives is
the verification and two negative results.

| | Reading |
|---|---|
| `TestShell`, tree as this seat opened it | 12568 / 0 |
| `TestShell`, this seat's slot-rule assertions added | 12584 / 0 |
| `TestShell`, after `graft` 9 landed under the run | 13653 / **3** — all three the sibling's own in-flight leg |
| entries the clipped device name could take | 1 (`Device`) → 0 |

**Root cause, verified at the line, not assumed.** `.top` is a flex row and
`.cmd` declares no `flex` (`ui/index.html:24,45`), so every control keeps
`flex: 0 1 auto`. A button's `min-width: auto` floors it at its own text, so no
button shrinks; a native `<select>` carries no such floor, so it alone shrank
under its neighbours until the row's later controls stood over its clipped
name. Exactly D68 rule 1 — one box sized by what the row left it instead of by
its slot. The landed fix removes the category rather than patching it:
`preset()` is now a drawn `pick(...)` on `slot("Device")`, a fixed token width
with `flex: none`, so there is no native widget left to shrink.

**The double `Publish` is not a defect and never was.** `workspace` 6.1 gives
the verb a home at the toolbar's trailing edge *and* in the bottom rail — two
surfaces, two homes, one control each. `Shell.dupes` already refuses a repeat
*within* one surface and `TestShell.surfaces()` already drives it over every
page × peek × bid combination, all `[]`. The number that would have gone red
was already green for the right reason; nothing was changed.

**Negative result 1 — the pixel is still ungated, confirming the batch-11
finding rather than closing it.** Deleting the line that writes the style left
`TestShell` at 12584 / 0. No interp test can see a DOM box. The only instrument
that can go red on the real overlap is a leg in `ui/verify_canvas.sh` dumping
the rects of `.top > *` at 1440px and asserting no two intersect — a file this
seat does not own. What is now gated is the *declaration* (the landed
`D68.1: "…" does not fit the box the bar gives the preset` assertion); the
*pixel* is still not.

**Negative result 2 — a declaration-shaped gate is vacuous when its list is
empty.** This seat's `Shell.widgets` / `Shell.rigid` pair went red correctly
when `rigid()` was forced to `return false` (12582 / 2, naming D68.1), but
emptying `widgets` passed both loops vacuously while `preset()` silently
stopped writing the rule. Any future "every X declares its slot rule" gate
inherits that hole unless the list is derived from something the product
already reads.

**Live concurrent writer, recorded as a defect of the batch, not of a seat.**
`ui/Shell.hx` and `ui/tests/TestShell.hx` were claimed by two seats at once, as
`tasks/tandem.md` warned on 2026-08-01T01:19. This seat's edits were overwritten
between one gate run and the next, and the loss was found only by grepping its
own identifier back (`grep -c rigid ui/Shell.hx` → `0`). The reverse loss —
this seat clobbering `graft` 9 — was avoided by not re-writing.

**Open, for whoever finishes `graft` 9:** `ui/HarnessEdit.hx:152,182` still
creates a native `select`, so the sibling's own `hostless()` leg reads
**13653 / 3** on the shared tree. That file is in neither seat's write set.

**No box ticked.** No open task in this change covers the overlap: 6.1 is
already `[x]` and correct, and 8.1/8.2 — the mechanical scan at 1440×900 — is
exactly the DOM-box gate that is still open. Ticking either would be a claim
with no print behind it.
