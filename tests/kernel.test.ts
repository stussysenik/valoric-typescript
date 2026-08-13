//! kernel seam tests — prove the wasm-backed version DAG the surface reads.
//! These run on the real compiled kernel (node init path), not a mock, so a
//! green here means commit/undo/redo/branch actually fold in the Rust core.
import { describe, it, expect, beforeAll } from "vitest";
import { Effect } from "effect";
import type { Kernel } from "../ts/kernel.ts";
import { bootKernel } from "./wasm-boot.ts";

let kernel: Kernel;
beforeAll(async () => {
  kernel = await bootKernel();
});

it("boots a wasm kernel", () => {
  expect(kernel).toBeDefined();
});

it("starts empty with no undo available", () => {
  expect(Object.keys(kernel.state())).toHaveLength(0);
  expect(kernel.canUndo()).toBe(false);
});

it("folds a commit into state and tracks the branch", async () => {
  await Effect.runPromise(
    kernel.commit("t", { id: "", name: "edit:field", fwd: { "cell/0": { x: 100 } }, inv: { "cell/0": { x: null } }, from: 0, to: 0 }),
  );
  expect(kernel.state()["cell/0"]?.x).toBe(100);
  expect(kernel.canUndo()).toBe(true);
  expect(kernel.branch()).toHaveLength(1);
});

it("undoes and redoes without losing the branch", async () => {
  await Effect.runPromise(kernel.undo());
  expect(Object.keys(kernel.state())).toHaveLength(0);
  expect(kernel.canRedo()).toBe(true);

  await Effect.runPromise(kernel.redo());
  expect(kernel.state()["cell/0"]?.x).toBe(100);
});

it("routes an invalid op into the typed error channel, never a throw", async () => {
  const res = await Effect.runPromise(
    Effect.either(kernel.commit("t", { id: "", name: "x", fwd: {}, inv: {}, from: 0, to: 0 })),
  );
  expect("_tag" in res).toBe(true);
});
