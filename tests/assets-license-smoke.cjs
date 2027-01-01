const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {createHash} = require("node:crypto");
const read = p => readFileSync(p, "utf8");
const bundle = read("app.bundle.js");
for (const f of ["src/katex-mit.txt", "src/katex-fonts-ofl.txt", "editor-monaco/LICENSE.monaco.txt"]) {
  const text = read(f);
  assert.ok(text.length > 1000 && (bundle.includes(text) || bundle.includes(JSON.stringify(text).slice(1,-1))), f);
}
const math = read("src/katex-mit.txt");
assert.equal(createHash("sha1").update("blob " + Buffer.byteLength(math) + "\0").update(math).digest("hex"),
  "37c6433e3bedca7a97e08fe35d98582a5f7bac0c", "KaTeX 0.16.9 upstream MIT notice");
const ofl = read("src/katex-fonts-ofl.txt");
assert.match(ofl, /Design Science, Inc.[\s\S]*Khan Academy[\s\S]*Reserved Font Names/);
assert.equal(new Set(ofl.match(/KaTeX_\w+/g)).size,12);
assert.match(ofl,/SIL OPEN FONT LICENSE[\s\S]*OTHER DEALINGS IN THE FONT SOFTWARE\./);
assert.doesNotMatch(ofl,/<dates>|<Copyright Holder>/);
for (const text of ["Font Awesome Free 6.7.2", "Fonticons, Inc.", "Microsoft Corporation", "github.com/microsoft/vscode-codicons",
  "creativecommons.org/licenses/by/4.0/", "creativecommons.org/policies/#trademark", "openfontlicense.org"]) assert.ok(bundle.includes(text),text);
assert.match(read("icons.css"),/^\/\*! Font Awesome Free 6\.7\.2 .*CC BY 4\.0 .*Converted to CSS masks/);
assert.match(read("editor-monaco/monaco.css"),/^\/\*! Codicons .*CC BY 4\.0 /);
assert.ok(read("scripts/build-monaco.mjs").includes(read("editor-monaco/monaco.css").split("\n")[0]));
assert.equal(read("app.js").match(/assetNotices\(\)/g).length,1);
assert.ok(read("worker/src/index.js").includes("escapeHtml(fileAttribution(fileInfo.source, fileInfo.license))"));
assert.ok(!bundle.includes("img_opentype0"));
console.log("Icon credits, math and editor license texts verified.");
