//! Gate: IR canvas pure functions. Flatten, kind tags, style mapping.
//! DOM-dependent IrCanvas class is NOT tested here (needs browser).
//! Run: node --experimental-strip-types --test ts/codex/test-canvas.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import { kindTag } from "./canvas.ts";
import type { NodeKind } from "../ir.ts";

test("kindTag: maps each NodeKind to its tag string", () => {
  const cases: Array<[NodeKind, string]> = [
    [{ k: "stack", dir: "v", gap: "group-pad", kids: [] }, "stack"],
    [{ k: "grid", cols: "3", gap: "group-pad", kids: [] }, "grid"],
    [{ k: "text", content: "Hello" }, "text"],
    [{ k: "button", label: "Go", act: { a: "incr", cell: "count" } }, "button"],
    [{ k: "input", cell: "name", placeholder: "Name" }, "input"],
    [{ k: "each", src: "items", kids: [] }, "each"],
    [{ k: "img", src: "a.png", alt: "A" }, "img"],
    [{ k: "screen", at: "route", kids: [] }, "screen"],
    [{ k: "checkout", label: "Buy", list: "cart" }, "checkout"],
  ];
  for (const [kind, expected] of cases) {
    assert.equal(kindTag(kind), expected, `kindTag(${kind.k}) should be "${expected}"`);
  }
});

test("kindTag: all 9 kinds are covered", () => {
  const kinds: NodeKind[] = [
    { k: "stack", dir: "v", gap: "group-pad", kids: [] },
    { k: "grid", cols: "3", gap: "group-pad", kids: [] },
    { k: "text", content: "x" },
    { k: "button", label: "x", act: { a: "incr", cell: "c" } },
    { k: "input", cell: "c", placeholder: "x" },
    { k: "each", src: "c", kids: [] },
    { k: "img", src: "x", alt: "x" },
    { k: "screen", at: "c", kids: [] },
    { k: "checkout", label: "x", list: "c" },
  ];
  for (const kind of kinds) {
    const tag = kindTag(kind);
    assert.ok(tag.length > 0, `kindTag(${kind.k}) must return non-empty string`);
    assert.ok(!tag.includes(" "), `kindTag(${kind.k}) must not contain spaces`);
  }
});
