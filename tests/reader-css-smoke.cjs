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
assert.doesNotMatch(read("index.html"), /highlight\.js\/[^"]+\/styles\//, "keep syntax colors in the theme-aware reader");
assert.match(read(article), /& pre\s*\{[^}]*color:\s*light-dark\(/, "raw code must have a theme-aware foreground");
assert.match(read(article), /& pre code\s*\{[^}]*color:\s*inherit/, "code uses the block foreground until highlighted");
const script = read("app.js");
assert.ok(script.includes("code.dataset.language") && script.includes("window.hljs.getLanguage(language)"));
assert.ok(script.includes("colspan data-language ") && script.includes('"colspan","data-language"'), "preserve language through both render paths");
console.log("Independent reader CSS and shared playground assets passed.");
