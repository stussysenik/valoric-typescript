// Copy the wasm-pack web build (Rust kernel -> WASM) into public/wasm so Vite
// serves the glue + raw .wasm without transforming either. The Scala.js surface
// binds to these over the JSON-string seam (see web/src/.../Wasm.scala).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "core/pkg-web");
const dest = resolve(root, "public/wasm");

mkdirSync(dest, { recursive: true });

for (const f of ["valoric_core.js", "valoric_core_bg.wasm", "valoric_core.d.ts"]) {
  copyFileSync(resolve(src, f), resolve(dest, f));
}

console.log(`[copy-wasm] ${src} -> ${dest}`);
