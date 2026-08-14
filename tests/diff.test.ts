//! Diff module tests — the core of generative UI/UX.
//! When the model proposes changes, we compute the diff between current and
//! proposed state, show it visually, and let the user accept or reject.
import { describe, it, expect } from "vitest";
import { diffStates, applyDiff, diffSummary } from "../ts/diff.ts";
import type { State } from "../ts/types.ts";

describe("diffStates", () => {
  it("detects added nodes", () => {
    const current: State = {};
    const proposed: State = { "header": { x: 0, y: 0, w: 640, h: 60 } };
    const diff = diffStates(current, proposed);
    expect(diff.added).toHaveLength(1);
    expect(diff.added[0]!.path).toBe("header");
    expect(diff.removed).toHaveLength(0);
    expect(diff.changed).toHaveLength(0);
  });

  it("detects removed nodes", () => {
    const current: State = { "header": { x: 0, y: 0, w: 640, h: 60 } };
    const proposed: State = {};
    const diff = diffStates(current, proposed);
    expect(diff.added).toHaveLength(0);
    expect(diff.removed).toHaveLength(1);
    expect(diff.removed[0]!.path).toBe("header");
    expect(diff.changed).toHaveLength(0);
  });

  it("detects changed fields", () => {
    const current: State = { "box": { x: 100, y: 200 } };
    const proposed: State = { "box": { x: 150, y: 200 } };
    const diff = diffStates(current, proposed);
    expect(diff.added).toHaveLength(0);
    expect(diff.removed).toHaveLength(0);
    expect(diff.changed).toHaveLength(1);
    expect(diff.changed[0]!.path).toBe("box");
    expect(diff.changed[0]!.fields).toHaveLength(1);
    expect(diff.changed[0]!.fields[0]!.field).toBe("x");
    expect(diff.changed[0]!.fields[0]!.from).toBe(100);
    expect(diff.changed[0]!.fields[0]!.to).toBe(150);
  });

  it("counts unchanged nodes", () => {
    const current: State = { "box": { x: 100, y: 200 } };
    const proposed: State = { "box": { x: 100, y: 200 } };
    const diff = diffStates(current, proposed);
    expect(diff.unchanged).toBe(1);
    expect(diff.changed).toHaveLength(0);
  });

  it("handles mixed add/remove/change", () => {
    const current: State = { "a": { x: 1 }, "b": { x: 2 } };
    const proposed: State = { "b": { x: 3 }, "c": { x: 4 } };
    const diff = diffStates(current, proposed);
    expect(diff.added).toHaveLength(1);
    expect(diff.removed).toHaveLength(1);
    expect(diff.changed).toHaveLength(1);
    expect(diff.unchanged).toBe(0);
  });
});

describe("applyDiff", () => {
  it("applies additions", () => {
    const current: State = {};
    const diff = diffStates(current, { "box": { x: 100 } });
    const result = applyDiff(current, diff);
    expect(result["box"]!.x).toBe(100);
  });

  it("applies removals", () => {
    const current: State = { "box": { x: 100 } };
    const diff = diffStates(current, {});
    const result = applyDiff(current, diff);
    expect(result["box"]).toBeUndefined();
  });

  it("applies changes", () => {
    const current: State = { "box": { x: 100 } };
    const diff = diffStates(current, { "box": { x: 200 } });
    const result = applyDiff(current, diff);
    expect(result["box"]!.x).toBe(200);
  });

  it("is round-trip consistent: apply(diff(a,b)) === b", () => {
    const a: State = { "a": { x: 1, y: 2 }, "b": { x: 3 } };
    const b: State = { "a": { x: 1, y: 99 }, "c": { x: 4 } };
    const diff = diffStates(a, b);
    const result = applyDiff(a, diff);
    expect(result).toEqual(b);
  });
});

describe("diffSummary", () => {
  it("reports no changes", () => {
    const diff = diffStates({}, {});
    expect(diffSummary(diff)).toBe("no changes");
  });

  it("reports mixed changes", () => {
    const diff = diffStates({ "a": { x: 1 } }, { "b": { x: 2 } });
    expect(diffSummary(diff)).toBe("+1 nodes · -1 nodes");
  });
});
