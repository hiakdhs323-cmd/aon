const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const read = path => readFileSync(path, "utf8");
const article = "namumark-aon.css";
const notes = "namumark-interactions-aon.css";
const sheets = ["style.css", article, notes, "design-system.css", "Namu_test-main/namumark.css", "Namu_test-main/interactions.css"];
for (const path of sheets) {
  const sheet = read(path);
  assert.ok(!/--espejo-|namu\.wiki\/skins\/|\.dummy2?\[data-wiki\]|\.wiki\[data-wiki\]/i.test(sheet), path + ": unexpected legacy skin");
}
assert.ok(read("Namu_test-main/namumark.css").includes("../" + article));
assert.ok(read("Namu_test-main/interactions.css").includes("../" + notes));
assert.ok(read("Namu_test-main/index.html").includes("namumark-wasm-content"));
for (const path of ["style.css", article, notes]) {
  assert.equal(read("index.html").split('href="' + path + '?v=').length, 2, path + " should load exactly once");
}
assert.ok(read(article).includes("--aonwiki-table-auto-fg-light"));
assert.ok(read(notes).includes(".nm-footnote-preview"));
console.log("Independent reader CSS and shared playground assets passed.");
