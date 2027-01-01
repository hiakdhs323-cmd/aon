const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("index.html", "utf8");
const app = fs.readFileSync("app.js", "utf8");
const wasm = fs.readFileSync("namumark-wasm.js", "utf8");
const worker = fs.readFileSync("worker/src/index.js", "utf8");
const ignored = fs.readFileSync(".assetsignore", "utf8");
const bundle = fs.readFileSync("app.bundle.js", "utf8");
const icons = fs.readFileSync("icons.css", "utf8");

assert.match(html, /<script type="module" src="app\.bundle\.js\?v=20270101-pages-historylinks-v16"><\/script>/);
assert.doesNotMatch(html, /highlight\.min\.js|highlightjs-line-numbers\.min\.js/);
assert.doesNotMatch(html, /src="app\.js(?:\?|")/);
assert.match(html, /href="icons\.css\?v=[^"]+"/);
assert.match(icons, /Font Awesome Free/);
for (const id of ["request-sharing","request-publish","save-page-count","document-move","document-raw","document-blame"]) {
  assert.equal(html.split('id="' + id + '"').length, 2, "required control in generated shell: " + id);
}
for (const name of ["doc-star", "doc-star-on", "doc-book", "doc-talk", "doc-request", "doc-edit"]) {
  assert.ok(icons.includes("--aon-icon-" + name + ": url("), "missing article icon: " + name);
}
for (const state of ["open", "paused", "closed"]) {
  assert.ok(icons.includes(`--aon-icon-talk-${state}: url("data:image/svg+xml,`), `missing discussion status icon for ${state}`);
}
for (const [, name] of html.matchAll(/data-aon-icon="([a-z0-9-]+)"/g)) {
  assert.ok(icons.includes(`--aon-icon-${name}: url("data:image/svg+xml,`), `missing button asset for ${name}`);
}

for (const [, name] of app.matchAll(/(?:createAonUiIcon\(|setAonIconLabel\([^,]+,|makeHistoryButton\([^,]+,[^,]+,)\s*"([a-z0-9-]+)"/g)) {
  assert.ok(icons.includes(`--aon-icon-${name}: url("data:image/svg+xml,`), `missing runtime icon for ${name}`);
}

assert.match(app, /import hljs from "highlight\.js"/);
assert.match(app, /import\("\.\/Namu_test-main\/interactions\.js"\)/);
assert.doesNotMatch(app, /import\("\.\/Namu_test-main\/interactions\.js\?/);
assert.match(wasm, /import wasmDataUrl from "\.\/Namu_test-main\/namumark_bg\.wasm"/);
assert.match(wasm, /initWasm\(path = wasmDataUrl\)/);

assert.match(ignored, /^app\.js$/m);
assert.match(ignored, /^namumark-wasm\.js$/m);
assert.match(ignored, /^Namu_test-main\/$/m);

assert.match(worker, /"app\.bundle\.js"/);
assert.match(worker, /"icons\.css"/);
assert.doesNotMatch(worker, /"Namu_test-main\/(?:namumark\.js|namumark_bg\.wasm|interactions\.js)"/);
assert.doesNotMatch(worker, /"namumark-wasm\.js"/);
assert.doesNotMatch(bundle, /sourceMappingURL=/);
assert.ok(bundle.length > 100000, "the minified bundle should contain the parser and application runtime");

console.log("Frontend source-bundle smoke test passed.");
