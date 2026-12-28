import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

const lucide = new URL("../node_modules/lucide-static/", import.meta.url);
const iconNames = [
  "archive", "arrow-down-to-line", "arrow-right", "arrow-up-to-line", "badge-check",
  "bold", "book-open", "book-open-text", "braces", "case-sensitive", "chevron-down", "chevron-right",
  "circle-alert", "circle-user-round", "clipboard-list", "clock", "dices", "file-badge", "file-code", "file-image",
  "file-pen-line", "file-text", "folder", "history", "house", "info", "italic", "layout-grid", "link-2",
  "lock-keyhole", "log-in", "log-out", "messages-square", "pencil-line", "plus", "search", "search-x", "settings",
  "shield-check", "shield-lock", "shuffle", "spell-check", "strikethrough", "superscript", "toolbox", "trash-2", "upload", "user", "x",
];

const license = (await readFile(new URL("LICENSE", lucide), "utf8")).trim();
const icons = await Promise.all(iconNames.map(async (name) => {
  const svg = await readFile(new URL(`icons/${name}.svg`, lucide), "utf8");
  const asset = svg.slice(svg.indexOf("<svg")).replace(/\s+/g, " ").replace(/>\s+</g, "><").trim();
  return [name, `url("data:image/svg+xml,${encodeURIComponent(asset)}")`];
}));

await writeFile(
  new URL("../icons.css", import.meta.url),
  [
    "/* Generated from Lucide by scripts/build-browser.mjs. */",
    `/*!\n${license}\n*/`,
    ":root {",
    ...icons.map(([name, url]) => `  --aon-icon-${name}: ${url};`),
    "}",
    ...iconNames.map((name) => `[data-aon-icon="${name}"] { --aon-icon: var(--aon-icon-${name}); }`),
    "",
  ].join("\n"),
);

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
  sourcemap: false,
  metafile: false,
  logLevel: "info",
});

console.log("Built app.bundle.js: Highlight.js, NamuMark WASM, and wiki interactions are bundled.");
