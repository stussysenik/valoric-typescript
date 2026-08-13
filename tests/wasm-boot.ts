//! Shared kernel boot for the node-side test substrate. The wasm glue's
//! default init() fetches the .wasm over HTTP (a browser-only path); under
//! vitest's node environment we read the bytes and init the synchronous way —
//! the same node leg the archive binding used (archive/ts/canvas/binding.ts).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { initSync } from "../public/wasm/valoric_core.js";
import { Kernel } from "../ts/kernel.ts";

const wasmPath = resolve(dirname(fileURLToPath(import.meta.url)), "../public/wasm/valoric_core_bg.wasm");
// Single-object form is the non-deprecated initSync contract; the glue builds the
// Module internally from these raw bytes.
initSync({ module: readFileSync(wasmPath) });

/** Boot a fresh wasm kernel for a test. Call once per suite. */
export async function bootKernel(): Promise<Kernel> {
  const { Effect } = await import("effect");
  return Effect.runPromise(Kernel.boot);
}
