import { build } from "esbuild";
import { readFile } from "node:fs/promises";

const lucideLicense = await readFile(new URL("../node_modules/lucide/LICENSE", import.meta.url), "utf8");

await build({
  entryPoints: ["app.js"],
  outfile: "app.bundle.js",
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  loader: { ".wasm": "dataurl" },
  legalComments: "eof",
  footer: { js: `/*\n${lucideLicense.trim()}\n*/` },
  sourcemap: false,
  metafile: false,
  logLevel: "info",
});

console.log("Built app.bundle.js: Highlight.js, NamuMark WASM, and wiki interactions are bundled.");
