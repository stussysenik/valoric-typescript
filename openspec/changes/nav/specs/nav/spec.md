## ADDED Requirements

### Requirement: The router is a node with tag 7 whose children are screens

A router node SHALL be identified by a field `tag: 7` in the State (representing `NScreen`). Its child screens SHALL be stored as child nodes at paths `<router-path>/<index>` for `index = 0, 1, ...`. 

The router node SHALL carry an `at` field (an integer) naming the index of the screen currently shown. No schema changes SHALL be made to the Rust core; the State stays a flat map of paths to integer fields.

#### Scenario: A two-screen app is one document
- **GIVEN** a document whose root `react/root` has `tag: 7` (router), with kids `react/root/0` and `react/root/1`, and a cell `at` initialized to `0`
- **WHEN** it is parsed and folded
- **THEN** it is accepted, and the parsed document round-trips byte-identically

#### Scenario: A screen may be any layout node
- **GIVEN** a router whose child screen `react/root/0` has `tag: 0` (Stack) and `react/root/1` has `tag: 5` (Img)
- **WHEN** it is parsed
- **THEN** both are accepted as screens

### Requirement: Grammar validation refuses a malformed router

Grammar validation (in `core/src/grammar.rs`) SHALL refuse a router node (`tag: 7`) that:
- Has zero child screen nodes.
- Has two child screens with duplicate paths/indices.
- Has no `at` field or whose `at` field is not an integer.
- The `at` field's initial value is not a valid child screen index (i.e. not in `0..count`).

Every refusal SHALL carry the path of the router and a message naming the violated condition (e.g., `G1Shape` or specific rule name).

#### Scenario: A router with no screens is refused
- **GIVEN** a router node in the State with `tag: 7` but no child paths of the form `<router-path>/<index>`
- **WHEN** it is validated
- **THEN** a refusal is returned whose path names the router

#### Scenario: A router over a non-existent or invalid screen index is refused
- **GIVEN** a router with two child screens and `at` field set to `2`
- **WHEN** it is validated
- **THEN** a refusal is returned naming the invalid screen index

### Requirement: Navigation is the existing set action

Navigation SHALL be a standard `set` operation changing the `at` field of the router. No new event kind or action variant SHALL be introduced. Pressing a navigation button appends one op through the ordinary history pipeline.

#### Scenario: A navigation changes the active screen
- **GIVEN** a running two-screen app showing screen `0`, with a button whose action sets `router.at` to `1`
- **WHEN** the button is pressed
- **THEN** screen `1` is active, and the history log contains exactly one new op

#### Scenario: Undo is back
- **GIVEN** the app state after that navigation press
- **WHEN** undo is invoked
- **THEN** screen `0` is shown again, with no navigation-specific code on the undo path

### Requirement: A navigation set leading to an invalid screen is refused statically

Grammar validation SHALL refuse a proposal containing a `set` operation on a router's `at` cell if the value is not a valid screen index of that router. Because the set operation carries a literal integer value, this is decided at validation time.

#### Scenario: A dead link is refused before application
- **GIVEN** a router with two screens, and a button operation setting `router.at` to `5`
- **WHEN** the op is validated
- **THEN** a refusal is returned and the op is rejected

### Requirement: Routers do not nest and do not repeat

Grammar validation SHALL refuse a router that is a descendant of another router, or a router that is a descendant of a repeater node (`tag: 4`, representing `NEach`).

#### Scenario: A nested router is refused
- **GIVEN** a document containing a router node `react/root` (`tag: 7`) and a descendant node `react/root/0/inner` with `tag: 7`
- **WHEN** it is validated
- **THEN** a refusal is returned naming the inner router's path

### Requirement: Every screen is indexed, one screen is rendered

The canvas scene renderer (`ts/canvas/render.ts`) SHALL read the active screen index from the router's `at` cell and project only the active screen's layout boxes as drawable boxes. Offscreen child screens and their descendants SHALL contribute no layout boxes and no hit boxes.

#### Scenario: Offscreen components are invisible to hit tests
- **GIVEN** a router showing screen `0`
- **WHEN** layout boxes are rendered and a hit test is performed on coordinates inside screen `1`
- **THEN** no boxes from screen `1` are returned
