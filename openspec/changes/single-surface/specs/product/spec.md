# Single Surface — Product Contract

## ADDED Requirements

### Requirement: one GUI implementation exists
The system SHALL have exactly one implementation of the workbench GUI (pages,
panels, tools, canvas, chrome). A second implementation is a named refusal
(`refuse_dual_gui`).

#### Scenario: a second GUI implementation is proposed
- **WHEN** a change proposes to draw a page, panel, toolbar, or canvas in a layer other than the Haxe `ui/` workbench
- **THEN** the change SHALL be refused with `refuse_dual_gui` and the named Haxe capability that already covers the behavior
- **AND** the needed behavior SHALL be added to the Haxe workbench, not duplicated

#### Scenario: a host draws its own chrome
- **WHEN** the macOS host, iOS host, or web host draws an inspector, toolbar, or page switch outside `canvas.js`
- **THEN** the host SHALL be refused with `refuse_host_logic`
- **AND** the surface's own chrome (read from `Shell.chrome`) SHALL be the only chrome

### Requirement: all hosts load the same compiled face
The macOS host, iOS host, and web host SHALL load the identical `bin/canvas.js`
artifact (byte-identical SHA-256) and `ui/index.html`. A host that embeds a
different GUI artifact is refused.

#### Scenario: the web host serves canvas.js
- **WHEN** `ui/serve.sh` is run
- **THEN** the server SHALL serve `bin/canvas.js` compiled from `ui/Main.hx` AND the face SHALL report the kernel's document fingerprint on load

#### Scenario: the iOS host loads canvas.js from the bundle
- **WHEN** `HostViewController` loads in a simulator
- **THEN** it SHALL load `ui/index.html` → `bin/canvas.js` AND `didFinishNavigation` SHALL evaluate the command table without error

### Requirement: macOS host stays the reference
The macOS host (`mac/Host.m` + `mac/run.sh`) SHALL remain a thin WKWebView shell
that loads the compiled face, builds its menu bar from `Shell.chrome`, and
carries zero GUI logic.

#### Scenario: the macOS app is built
- **WHEN** `bash mac/run.sh --build` is run
- **THEN** it SHALL produce a `bin/Valoric.app` bundle AND `mac/verify_mac.sh` SHALL exit 0

### Requirement: web host is responsive across device presets
The web host SHALL render the surface at desktop, tablet, and phone device
presets without page errors, with correct geometry, and with live event/op
counts visible. A preset transition that throws, clips the canvas, or silents
the status strip is a defect.

#### Scenario: the device preset cycles desktop → tablet → phone
- **WHEN** the web surface is served and each device preset is selected
- **THEN** the artboard SHALL re-frame to the preset dimensions AND the status strip SHALL report the current event/op count AND the browser console SHALL report zero errors at each width (320/768/1440 viewport)

#### Scenario: the user reviews the web face
- **WHEN** the web host gate runs
- **THEN** it SHALL produce a real-browser capture at 320/768/1440 (the review packet) AND the packet SHALL name every unjudged line

### Requirement: iOS host loads the face in a simulator
The iOS host SHALL be buildable and SHALL load the face in an iOS simulator.
A face that fails to load, fails to evaluate the command table, or fails to
render the default document is a defect.

#### Scenario: the iOS app launches in a simulator
- **WHEN** the iOS host is built and installed on a simulator
- **THEN** the face SHALL load AND `window.vlr.menu()` SHALL evaluate AND the default document (one root frame, no cells) SHALL render

### Requirement: TypeScript GUI surface is retired
The system SHALL NOT implement GUI behavior in `ts/workspace/shell.ts`,
`ts/workspace/shell.css`, or `ts/workspace/edit-inspector.ts` after this change.
Any load-bearing logic they contained SHALL be ported to the Haxe workbench
before deletion, proven by the audit (slice 1). The system SHALL refuse any
future TypeScript GUI code with `refuse_dual_gui`.

#### Scenario: a GUI behavior exists only in TypeScript
- **WHEN** the audit (slice 1) finds a capability in the TS surface not present in Haxe
- **THEN** the capability SHALL be ported to `ui/Shell.hx` (or the relevant Haxe module) before deletion
- **AND** the port SHALL be verified by the same gate that proved the TS behavior

#### Scenario: after retirement, a GUI task lands
- **WHEN** a future change adds a panel, page, tool, or canvas behavior
- **THEN** the change SHALL land in the Haxe `ui/` workbench
- **AND** the `refuse_dual_gui` rule SHALL apply to any TypeScript GUI code

### Requirement: the design system stays authored once
Design tokens SHALL be authored in `ds/tokens.json` + `ds/valoric.css`. A surface
or host that defines its own color, size, radius, or motion value outside the
workbench token file is refused (`refuse_dual_gui` — it is a second design
system).

#### Scenario: a host hardcodes a color
- **WHEN** `mac/Host.m`, `ios/HostViewController.m`, or `ui/index.html` defines a color, spacing, or size value
- **THEN** the value SHALL be refused as a token leak AND the canonical token SHALL be added to `ds/tokens.json` if missing

## Removed Requirements

- The TypeScript `ts/workspace/shell.ts` is **retired as a GUI surface**. The "workspace shell" requirement is fulfilled by the Haxe `ui/Shell.hx` which already implements the same page system, panels, device frames, tools, and canvas.

## NOT PROVEN

- Visual verdict on the web or iOS surface — Face Law §9: the user judges. No review packet self-certifies the face.
- The iOS host on physical device — the gate runs in simulator; device testing is a user act.
- The web host under load or on a slow network — the gate measures geometry and event counts, not latency distributions.
- The Cmd+K command registry running across all hosts — the registry exists in `Shell.chrome` and is read by the macOS menu bar; the web/iOS doorstep is a follow-on delta.
