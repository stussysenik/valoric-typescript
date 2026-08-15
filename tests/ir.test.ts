//! IR module tests — parser + renderer. Verifies the web seam can consume
//! what the Haxe corpus produces (the "kill the handoff" clause).

import { test, describe, expect } from "vitest";
import { parseIrApp, tryParseIrApp } from "../ts/ir-parse.ts";
import { renderIrApp, renderIrAppToString } from "../ts/ir-render.ts";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const corpusDir = resolve(__dirname, "../../valoric/kernel/corpus");

function loadCorpus(name: string): string {
  return readFileSync(resolve(corpusDir, `${name}.json`), "utf8");
}

describe("IR parser", () => {
  test("parses a minimal app", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: { id: "app", k: "text", content: "Hello" },
    });
    const app = parseIrApp(json);
    expect(app.v).toBe(0);
    expect(app.root.id).toBe("app");
    expect(app.root.k).toMatchObject({ k: "text", content: "Hello" });
    expect(app.cells).toHaveLength(0);
    expect(app.edges).toHaveLength(0);
  });

  test("parses a stack with kids", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: {
        id: "app",
        k: "stack",
        dir: "v",
        gap: "within-group",
        kids: [
          { id: "head", pos: "a0", k: "text", content: "Title" },
          { id: "body", pos: "a1", k: "text", content: "Body" },
        ],
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "stack" });
    const stack = app.root.k as { k: "stack"; kids: unknown[] };
    expect(stack.kids).toHaveLength(2);
    expect(stack.dir).toBe("v");
  });

  test("parses cells and edges", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [
        { id: "count", ty: { t: "int" }, init: { t: "int", v: 0 } },
        { id: "name", ty: { t: "str" }, init: { t: "str", v: "world" } },
      ],
      edges: [
        { src: "count", fn: "show-int", dst: "display", slot: "text" },
      ],
      root: { id: "app", k: "text", content: "" },
    });
    const app = parseIrApp(json);
    expect(app.cells).toHaveLength(2);
    expect(app.cells[0]!.id).toBe("count");
    expect(app.edges).toHaveLength(1);
    expect(app.edges[0]!.fn).toBe("show-int");
  });

  test("parses grid with cols", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: {
        id: "app",
        k: "grid",
        cols: "3",
        gap: "between-groups",
        kids: [
          { id: "a", pos: "a0", k: "text", content: "A" },
          { id: "b", pos: "a1", k: "text", content: "B" },
          { id: "c", pos: "a2", k: "text", content: "C" },
        ],
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "grid" });
    const grid = app.root.k as { k: "grid"; cols: string };
    expect(grid.cols).toBe("3");
  });

  test("parses button with action", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [{ id: "at", ty: { t: "str" }, init: { t: "str", v: "home" } }],
      edges: [],
      root: {
        id: "app",
        k: "button",
        label: "Go",
        act: { a: "set", cell: "at", to: { t: "str", v: "feed" } },
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "button" });
    const btn = app.root.k as { k: "button"; act: { a: string; cell: string } };
    expect(btn.act.a).toBe("set");
    expect(btn.act.cell).toBe("at");
  });

  test("parses each with src", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [{ id: "items", ty: { t: "list", of: { t: "str" } } }],
      edges: [],
      root: {
        id: "app",
        k: "each",
        src: "items",
        kids: [{ id: "row", pos: "a0", k: "text", content: "" }],
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "each" });
    const each = app.root.k as { k: "each"; src: string };
    expect(each.src).toBe("items");
  });

  test("parses img with src and alt", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: {
        id: "app",
        k: "img",
        src: "/img/hero.png",
        alt: "Hero",
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "img", src: "/img/hero.png", alt: "Hero" });
  });

  test("parses screen with at cell", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [{ id: "at", ty: { t: "str" }, init: { t: "str", v: "home" } }],
      edges: [],
      root: {
        id: "app",
        k: "screen",
        at: "at",
        kids: [
          { id: "home", pos: "a0", k: "text", content: "Home" },
          { id: "about", pos: "a1", k: "text", content: "About" },
        ],
      },
    });
    const app = parseIrApp(json);
    expect(app.root.k).toMatchObject({ k: "screen" });
    const screen = app.root.k as { k: "screen"; at: string; kids: unknown[] };
    expect(screen.at).toBe("at");
    expect(screen.kids).toHaveLength(2);
  });

  test("handles malformed JSON gracefully via tryParse", () => {
    const result = tryParseIrApp("not json");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeTruthy();
    }
  });

  test("handles missing fields with defaults", () => {
    const json = JSON.stringify({
      root: { id: "root", k: "stack" },
    });
    const app = parseIrApp(json);
    expect(app.v).toBe(0);
    expect(app.cells).toHaveLength(0);
    expect(app.edges).toHaveLength(0);
    expect(app.root.k).toMatchObject({ k: "stack" });
  });

  test("parses list cell with items", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [{
        id: "items",
        ty: { t: "list", of: { t: "rec", fields: [{ name: "key", ty: { t: "str" } }, { name: "val", ty: { t: "str" } }] } },
        init: {
          t: "list",
          of: { t: "rec", fields: [{ name: "key", ty: { t: "str" } }, { name: "val", ty: { t: "str" } }] },
          items: [
            { t: "rec", fields: [{ k: "key", v: "a" }, { k: "val", v: "Apple" }] },
            { t: "rec", fields: [{ k: "key", v: "b" }, { k: "val", v: "Banana" }] },
          ],
        },
      }],
      edges: [],
      root: { id: "app", k: "text", content: "" },
    });
    const app = parseIrApp(json);
    expect(app.cells).toHaveLength(1);
    const cell = app.cells[0]!;
    expect(cell.init).toBeDefined();
  });
});

describe("IR corpus", () => {
  const docs = ["studio", "feed", "menu", "queue", "stock", "todos", "tracker", "split", "gallery", "field"];

  for (const doc of docs) {
    test(`parses corpus/${doc}.json without error`, () => {
      const json = loadCorpus(doc);
      const app = parseIrApp(json);
      expect(app.root).toBeDefined();
      expect(app.root.id).toBeTruthy();
      expect(app.root.k).toBeDefined();
    });
  }

  test("all corpus docs have cells and edges arrays", () => {
    for (const doc of docs) {
      const json = loadCorpus(doc);
      const app = parseIrApp(json);
      expect(Array.isArray(app.cells)).toBe(true);
      expect(Array.isArray(app.edges)).toBe(true);
    }
  });
});

describe("IR SSR", () => {
  test("renders app to HTML string", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: { id: "app", k: "text", content: "Hello World" },
    });
    const app = parseIrApp(json);
    const html = renderIrAppToString(app);
    expect(html).toContain("Hello World");
    expect(html).toContain("<!doctype html>");
  });

  test("renders empty app without title", () => {
    const json = JSON.stringify({
      v: 0,
      cells: [],
      edges: [],
      root: { id: "app", k: "text", content: "" },
    });
    const app = parseIrApp(json);
    const html = renderIrAppToString(app);
    expect(html).toContain("Valoric");
  });
});
