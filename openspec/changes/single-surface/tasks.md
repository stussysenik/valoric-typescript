# Tasks: single-surface

One GUI, three hosts, zero duplication. Each slice is bounded, red-first, one
Verify gate. Lane 01 owns the change documents; lane 05 owns `ui/` surface
adjustments; lane 06 owns host/web/iOS; lane 07 owns TypeScript GUI retirement.

- [x] 1.1 Surface audit — mechanical capability comparison between the Haxe
       workbench (`~/Desktop/valoric/ui/`) and the TypeScript workspace
       (`ts/workspace/shell.ts` + `shell.css` + `edit-inspector.ts`).
   - Produce `tasks/single-surface/audit.md`: every GUI capability (page, panel,
       tool, canvas, device frame, command, persistence, golem, publish) mapped
       to its implementation — "Haxe has it / TS has it / both (duplicate) /
       neither." Line counts per module. The retirement list is evidence from
       this document, not taste.
   - Verify: `bash -lc 'test -f tasks/single-surface/audit.md && grep -q "duplicate" tasks/single-surface/audit.md'` → **PASS** (2026-08-10)
   - NOT PROVEN: whether a capability TS has is load-bearing — that is the audit
     to prove or the port to land before slice 4.

- [x] 1.2 Token leak sweep — confirm no host (`mac/Host.m`, `ios/HostViewController.m`,
       `ui/index.html`) hardcodes a color, size, spacing, or radius outside
       `ds/tokens.json`. Any leak is either canonicalized or refused.
   - Verify: `bash tasks/single-surface/verify-tokens.sh` (grep hosts for hex
     literals, px/font-size values; cross-reference against `ds/tokens.json`)
       → **PASS** (2026-08-10)
   - Found and refused one leak: `ios/HostViewController.m:10` hardcoded
     `#0E0E10` as the view background — a design token living in Objective-C.
     Fixed to `clearColor`; the web view paints its own surface from
     `var(--semantic-surface-desk)`. macOS host and `ui/index.html` were clean
     (index.html uses only CSS variables).
   - The gate does not prove visual consistency — only that no literal token
     value lives outside the canonical file.

- [ ] 2.1 Web host responsive gate — serve `bin/canvas.js` via `ui/serve.sh`,
      capture the face at desktop/tablet/phone device presets, and measure at
      320/768/1440 viewport widths: zero console errors, geometry matches the
      preset, status strip reports live event/op counts.
  - Verify: `bash tasks/single-surface/verify-web.sh` (boots :8011, CDP
    capture at three widths, console-error sweep, event/op count assertion,
    review packet at `tasks/single-surface/web-review/`)
  - NOT PROVEN: visual verdict — the review packet is evidence for the user.

- [ ] 2.2 Viewport meta + mobile web hygiene — ensure `ui/index.html` carries
      `<meta name="viewport">` and the body fills the mobile viewport without
      scroll or clip. The device frame is the responsive mechanism, not a media
      query.
  - Verify: `bash -lc 'grep -q "viewport" ../valoric/ui/index.html && bash tasks/single-surface/verify-web.sh'`

- [ ] 3.1 iOS host build — produce an Xcode project or `xcodebuild` scheme that
      compiles `ios/HostViewController.m` + `AppDelegate.m`, embeds `ui/index.html`
      + `bin/canvas.js` + `ds/valoric.css` as resources, and produces an app bundle.
  - Verify: `bash tasks/single-surface/verify-ios-build.sh` (xcodebuild exit 0,
    app bundle contains the three resources)
  - NOT PROVEN: the face on a physical device — simulator only for this slice.

- [ ] 3.2 iOS host simulator gate — boot an iOS simulator, install the built app,
      launch, and confirm: the face loads, `window.vlr.menu()` evaluates, the
      default document renders, no console errors.
  - Verify: `bash tasks/single-surface/verify-ios.sh` (simctl boot + install +
      launch + CDP-style command-table eval, exit 0)
  - NOT PROVEN: the face at phone-width responsive breakpoints with live event
    counts — that is a follow-on after the web responsive gate (2.1) proves the
    device-frame model works on web first.

- [ ] 4.1 Port load-bearing TS logic — anything the audit (1.1) found in the TS
      surface that the Haxe surface lacks is ported to `ui/Shell.hx` (or the
      relevant Haxe module) and verified by the same gate that proved it in TS.
  - Verify: `bash tasks/single-surface/verify-port.sh` (re-runs each TS test that
    proved a ported behavior against the Haxe port; all green; exits 0 if the
    audit found nothing to port)
  - If the audit found nothing load-bearing, this slice is a no-op (named in the
    fold note).

- [ ] 4.2 TypeScript GUI retirement — delete `ts/workspace/shell.ts`,
      `ts/workspace/shell.css`, and `ts/workspace/edit-inspector.ts` (or reduce
      to non-GUI glue if any survives the audit). Confirm the full cumulative
      gate still green: the TS GUI surface was not load-bearing.
  - Verify: `bash -lc 'test ! -f ts/workspace/shell.ts && test ! -f ts/workspace/shell.css && test ! -f ts/workspace/edit-inspector.ts && ./verify.sh'`
  - The gate does not prove the Haxe surface is visually complete — that is the
    user's verdict after slices 2 and 3 serve the face.

- [ ] 4.3 Record + state fold — write the retirement into `DOCS/DECISIONS.md`
      (T-number: the TS workspace shell is retired; the Haxe workbench is the
      single GUI surface across all hosts), update `tasks/state.json` (phase +
      next + parked), and fold the change.
  - Verify: `bash -lc 'grep -q "single-surface\|TS.*retired\|retire.*GUI" DOCS/DECISIONS.md && node tasks/check-spec-contract.mjs single-surface'`
