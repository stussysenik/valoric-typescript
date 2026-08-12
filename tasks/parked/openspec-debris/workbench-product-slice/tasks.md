# Tasks: workbench-product-slice

## 0. Contract and ownership

- [ ] Replace the superseded browser-first scope with this canonical Haxe/Rust
      product slice in the decision and task maps.
  - Acceptance: every task names Haxe GUI, Rust kernel, or TS adapter ownership;
    no competing GUI is introduced.
  - Verify: OpenSpec validation and ownership-map review.

- [x] Add web and iOS host rows to the ownership map, shared fixture contract,
       and platform-specific verification plan.
  - Acceptance: iOS is a named product host with no second schema; web and iOS
    share kernel bytes, paths, commands, themes, and replay fixtures.
   - Verify: `bash verify_haxe_slice.sh` prints one matching fingerprint for the web
     and pinned Haxe hosts; the iOS execution remains NOT PROVEN until its host exists.

## 1. Data and history foundation

- [ ] Audit the starter document, stable component paths, relationship edges,
      presentation namespace, and persisted event/history representation.
  - Acceptance: component, layout, content, relationship, theme/device choice,
    and authored panel composition have explicit data ownership; transient UI
    state is separate.
  - Verify: Rust replay/persistence tests plus Haxe fixture fold comparison.

## 2. Canonical workbench shell

- [ ] Build the Haxe Design workbench around Layers, structural canvas, live
      device preview, Inspector, History, and collapsible Golem sidepanel.
  - Acceptance: the first viewport reads as an application-building tool and
    contains no raw fixture labels or unexplained empty primary regions.
  - Verify: native/web Haxe smoke run at 320/768/1440.

## 3. Direct editing and relationships

- [ ] Close create -> select -> edit -> connect -> undo through typed intents and
      the shared command/path registry.
  - Acceptance: every mutation appends one named reversible operation; Layers,
    canvas, Inspector, Logic, preview, and History agree on the result.
  - Verify: red-first interaction tests, replay tests, and offline reload.

## 4. Theme and device treatment

- [ ] Finish canonical Light/Dark token resolution and live Phone/Tablet/Desktop
      preview frames across all workbench regions.
  - Acceptance: no second palette, no clipped frame, no unreadable state, and
    switching theme/device does not mutate canonical document content.
  - Verify: token audit and browser/native captures at the three widths.

## 5. Golem doorway

- [ ] Mount the existing Golem proposal seam in a sidepanel with conversation,
      proposal preview, accept/reject, named refusal, and history integration.
  - Acceptance: accepted proposals are ordinary Golem ops and one undo reverses
    them; rejected proposals are byte-neutral.
  - Verify: fixed prompt suite, rejection-rate output, and end-to-end sidepanel
    journey with no provider logic in Rust.

## 6. Offline publish and integrated gate

- [ ] Complete local publish/reopen and add one integrated gate for the entire
      first-time-builder cycle.
  - Acceptance: create, connect, edit, theme, preview, Golem, undo, and publish
    are all evidenced together; subsystem green alone is insufficient.
  - Verify: `pnpm check`, Rust tests/clippy, Haxe workbench gate, browser smoke,
    review packet, and explicit user visual verdict.

## 7. iOS host slice

- [ ] Implement the same first-time-builder vertical slice in the iOS host after
      the shared kernel and fixture contract are green.
  - Acceptance: iOS supports create, connect, edit, preview, Golem proposal
    verdict, undo, and offline publish with platform-native UI.
  - Verify: actual iOS simulator/device run, shared fixture fingerprint, and
    accessibility interaction evidence.
