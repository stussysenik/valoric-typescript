# Tasks: text-in-document

1. The text grammar refusal (Core)
   - [x] 1.1 `core/src/grammar.rs`: Enforce text is path-carried `content:<node-path>/<escaped-text>`. Refuse unescaped text (`text_unescaped`), unanchored text (`text_unanchored`), length > 256 (`text_too_long`), and rich text (`text_rich`).
   - Verify: `cargo test -p valoric-core --test text_grammar`

2. The importer boundary
   - [x] 2.1 `ts/adapters/markup/read.ts`: Parse text nodes, escape them (percent-encoding), and emit `content:` paths. Remove the blanket 'text nodes are not representable' refusal.
   - Verify: `node --experimental-strip-types --test ts/adapters/markup/test-text-import.ts`

3. The emitter render
   - [x] 3.1 `ts/adapters/react/emit.ts` and `ts/adapters/flutter/emit.ts`: Decode `content:` paths and render as text children.
   - Verify: `node --experimental-strip-types --test ts/test-text-emit.ts`

4. Undo of a text edit
   - [x] 4.1 Verify that editing text is a remove+add pair, and undo restores the previous text perfectly.
   - Verify: `node --experimental-strip-types --test ts/test-text-undo.ts`

5. Two-device LWW on text conflict
   - [x] 5.1 `core/tests/text_merge.rs`: Verify that `content:` nodes merge using LWW correctly on two offline devices.
   - Verify: `cargo test -p valoric-core --test text_merge`

6. The depth gate
   - [x] 6.1 Measure real content via `templates/leg.sh`.
   - Verify: `bash templates/leg.sh`
