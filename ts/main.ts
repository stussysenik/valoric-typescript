//! App entry. Boots the kernel, builds the Store over it, mounts the surface.
//! The Store's effects are self-contained (the kernel lives in the closure), so
//! they run on effect's default runtime — no custom Layer graph needed here.

import { Effect } from "effect";
import { Kernel } from "./kernel.ts";
import { Store } from "./store.ts";
import { Surface } from "./surface.ts";

async function main(): Promise<void> {
  // Boot the kernel once (wasm init + engines).
  const kernel = await Effect.runPromise(Kernel.boot);

  // The Store captures the kernel; its effects carry no external dependency.
  const store = new Store(kernel);

  // Mount the surface (subscribes → first render), then publish the kernel's
  // live folded document as the initial ready state.
  const surface = new Surface(store);
  surface.mount();
  await Effect.runPromise(store.boot());
}

void main();
