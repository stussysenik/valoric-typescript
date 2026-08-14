//! Store feedback-loop tests — intent → kernel effect → new state → notify.
//! The Surface is a pure function of Store state; this proves that state
//! machine: every action gets a deterministic, visible response and a refusal
//! is inline data (never a throw, never a commit).
import { describe, it, expect, beforeEach } from "vitest";
import { Effect } from "effect";
import type { Kernel } from "../ts/kernel.ts";
import { bootKernel } from "./wasm-boot.ts";
import { Store } from "../ts/store.ts";

let kernel: Kernel;
let store: Store;
beforeEach(async () => {
  kernel = await bootKernel();
  store = new Store(kernel);
  await Effect.runPromise(store.boot());
});

it("boots into ready state and notifies subscribers", () => {
  const seen: string[] = [];
  store.subscribe((s) => seen.push(s.status));
  expect(store.getState().status).toBe("ready");
  expect(seen).toContain("ready");
});

it("commits a field edit through to the kernel and branch", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "42"));
  expect(store.getState().doc["cell/0"]?.x).toBe(42);
  expect(store.getState().branch).toHaveLength(1);
  expect(store.getState().error).toBeNull();
});

it("refuses an out-of-range value without committing", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "999999"));
  expect(typeof store.getState().error).toBe("string");
  expect(store.getState().branch).toHaveLength(0);
});

it("refuses a non-numeric value without committing", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "abc"));
  expect(typeof store.getState().error).toBe("string");
});

it("rolls back a commit via undo", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "10"));
  expect(store.getState().branch).toHaveLength(1);
  await Effect.runPromise(store.undo());
  expect(store.getState().branch).toHaveLength(0);
});

it("seeds the describe input when a field is selected", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "42"));
  store.selectField("cell/0", "x");
  expect(store.getState().fieldValue).toBe("42");
});

it("refuses a leaf edit on a structured (parent) node", async () => {
  await Effect.runPromise(store.setField("cell/0", "x", "5"));
  store.selectField("cell", "x");
  expect(typeof store.getState().error).toBe("string");
});

it("proposes a state change and computes the diff", () => {
  store.proposeState({ "header": { x: 0, y: 0, w: 640, h: 60 } });
  const state = store.getState();
  expect(state.proposal).not.toBeNull();
  expect(state.proposal!.added).toHaveLength(1);
  expect(state.proposal!.added[0]!.path).toBe("header");
});

it("rejects a proposal without applying it", () => {
  store.proposeState({ "header": { x: 0, y: 0 } });
  expect(store.getState().proposal).not.toBeNull();
  store.rejectProposal();
  expect(store.getState().proposal).toBeNull();
  expect(store.getState().branch).toHaveLength(0);
});

it("accepts a proposal and commits it to the kernel", async () => {
  store.proposeState({ "header": { x: 0, y: 0, w: 640, h: 60 } });
  await Effect.runPromise(store.acceptProposal());
  const state = store.getState();
  expect(state.proposal).toBeNull();
  expect(state.doc["header"]).toEqual({ x: 0, y: 0, w: 640, h: 60 });
  expect(state.branch).toHaveLength(1);
});

it("accepting without a proposal is a no-op", async () => {
  await Effect.runPromise(store.acceptProposal());
  expect(store.getState().branch).toHaveLength(0);
});
