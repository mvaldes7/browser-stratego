import { build } from "vite";

await build({
  root: process.cwd(),
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
  },
});

console.log("Static Stratego build written to dist/.");
