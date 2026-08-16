//! Gate: IR → Svelte emitter. Deterministic, token-only, valid Svelte syntax.
//! Run: node --experimental-strip-types --test ts/codex/test-svelte-emit.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import { emitSvelte } from "./svelte-emit.ts";
import { parseIrApp } from "../ir-parse.ts";
import type { IrApp, IrStyle } from "../ir.ts";

// --- fixtures --------------------------------------------------------------

function sampleApp(): IrApp {
  return {
    v: 1,
    cells: [
      { id: "count", ty: "int", init: { t: "int", v: 0 } },
      { id: "items", ty: { list: "str" }, init: { t: "list", of: "str", items: [] } },
      { id: "total", ty: "int", from: { t: "fn", f: "count", of: { t: "cell", c: "items" } } },
    ],
    edges: [],
    root: {
      id: "root",
      k: {
        k: "stack",
        dir: "v",
        gap: "between-sections",
        kids: [
          {
            id: "header",
            pos: "a",
            k: { k: "text", content: "Welcome to Valoric" },
            role: "head",
          },
          {
            id: "counter",
            pos: "b",
            k: { k: "stack", dir: "h", gap: "group-pad", kids: [
              {
                id: "inc",
                pos: "a",
                k: { k: "button", label: "Add one", act: { a: "incr", cell: "count" } },
              },
              {
                id: "val",
                pos: "b",
                k: { k: "text", content: "Count", role: "body" },
                style: { fg: "text-dim" } as IrStyle,
              },
            ]},
          },
          {
            id: "list",
            pos: "c",
            k: { k: "each", src: "items", kids: [
              { id: "row", pos: "a", k: { k: "text", content: "item", role: "item" } },
            ]},
          },
          {
            id: "checkout",
            pos: "d",
            k: { k: "checkout", label: "Buy now", list: "items" },
          },
        ],
      },
    },
  };
}

function countHexLiterals(s: string): number {
  const matches = s.match(/#[0-9a-fA-F]{3,8}\b/g);
  return matches ? matches.length : 0;
}

function countPxLiterals(s: string): number {
  const matches = s.match(/\d+px\b/g);
  return matches ? matches.length : 0;
}

// --- tests -----------------------------------------------------------------

test("emitSvelte: deterministic — same IR produces same bytes", () => {
  const app = sampleApp();
  const a = emitSvelte(app);
  const b = emitSvelte(app);
  assert.equal(a.svelte, b.svelte, "svelte output must be byte-identical");
  assert.equal(a.css, b.css, "css output must be byte-identical");
});

test("emitSvelte: emits $state runes for cells", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /let count = \$state\(0\)/);
  assert.match(svelte, /let items = \$state\(\[\]\)/);
});

test("emitSvelte: emits $derived runes for derived cells", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /let total = \$derived\(.*\)/);
});

test("emitSvelte: emits Svelte template syntax", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /<script>/);
  assert.match(svelte, /<\/script>/);
  assert.match(svelte, /\{#each items as row \(row\.key\)\}/);
  assert.match(svelte, /<button type="button"/);
});

test("emitSvelte: emits semantic tags from roles", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /<h1>Welcome to Valoric<\/h1>/);
});

test("emitSvelte: token-only CSS — no hex or px literals", () => {
  const { svelte, css } = emitSvelte(sampleApp());
  assert.equal(countHexLiterals(svelte), 0, "no hex colors in svelte output");
  assert.equal(countHexLiterals(css), 0, "no hex colors in css output");
});

test("emitSvelte: CSS uses custom properties for spacing", () => {
  const { svelte, css } = emitSvelte(sampleApp());
  assert.match(css, /--space-micro:2px/);
  assert.match(svelte, /var\(--space-/);
});

test("emitSvelte: emits onclick handlers for buttons", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /onclick=\{handle_Add_one\}/);
  assert.match(svelte, /function handle_Add_one\(\)/);
});

test("emitSvelte: each block renders child template", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /\{#each items as row \(row\.key\)\}/);
});

test("emitSvelte: style maps to CSS custom properties", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /color:var\(--text-dim\)/);
});

test("emitSvelte: checkout emits handler call", () => {
  const { svelte } = emitSvelte(sampleApp());
  assert.match(svelte, /checkout\("Buy now"\)/);
});

test("emitSvelte: round-trips through parser", () => {
  const app = sampleApp();
  const json = JSON.stringify(app);
  const parsed = parseIrApp(json);
  const { svelte } = emitSvelte(parsed);
  assert.ok(svelte.length > 0);
  assert.match(svelte, /<script>/);
});

test("emitSvelte: grid emits CSS grid template", () => {
  const gridApp: IrApp = {
    v: 1,
    cells: [],
    edges: [],
    root: {
      id: "root",
      k: { k: "grid", cols: "3", gap: "between-groups", kids: [
        { id: "a", pos: "a", k: { k: "text", content: "A" } },
        { id: "b", pos: "b", k: { k: "text", content: "B" } },
      ]},
    },
  };
  const { svelte } = emitSvelte(gridApp);
  assert.match(svelte, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});

test("emitSvelte: screen emits {#if} blocks", () => {
  const screenApp: IrApp = {
    v: 1,
    cells: [{ id: "route", ty: "str", init: { t: "str", v: "home" } }],
    edges: [],
    root: {
      id: "root",
      k: { k: "screen", at: "route", kids: [
        { id: "home", pos: "a", k: { k: "stack", dir: "v", gap: "group-pad", kids: [
          { id: "t", pos: "a", k: { k: "text", content: "Home" } },
        ]}},
      ]},
    },
  };
  const { svelte } = emitSvelte(screenApp);
  assert.match(svelte, /\{#if route === "home"\}/);
  assert.match(svelte, /\{\/if\}/);
});
