//! App entry. Boots the surface — the product.
//! The demo flow is client-side: describe → generate → see → ship.
//! No backend required for the core experience.

import { Surface } from "./surface.ts";

function main(): void {
  const surface = new Surface();
  surface.mount();
}

main();
