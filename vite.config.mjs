import { defineConfig } from "vite";

// Valoric web surface = Scala.js (app) + Rust/WASM kernel (wasm).
// Vite serves both from public/ as static assets — the wasm glue and the
// Scala.js ES module are never transformed. The app binds to the kernel over
// the JSON-string seam (see web/src).
export default defineConfig({
  root: ".",
  publicDir: "public",
  server: {
    port: 5175,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
