const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("app.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const toolbar = html.match(/<div class="editor-markup-toolbar"[^>]*>(.*?)<\/div>/s)[1];
const syntax = {
  bold: ["'''", "'''"], italic: ["''", "''"], strike: ["~~", "~~"],
  link: ["[[", "]]"], file: ["[[파일:", "]]"], footnote: ["[* ", "]"],
  template: ["[include(", ")]"]
};
assert.deepEqual([...toolbar.matchAll(/data-markup="([^"]+)"/g)].map(m => m[1]), Object.keys(syntax));
assert.match(html, /<details id="editor-tools">.*?id="editor-image"/s, "upload remains available separately");

const start = source.indexOf("function insertEditorMarkup(");
const end = source.indexOf('document.querySelectorAll("[data-markup]")', start);
assert.ok(start >= 0 && end > start);
const field = {
  focus() {},
  setSelectionRange(a, b, direction) {
    this.selectionStart = a;
    this.selectionEnd = b;
    this.selectionDirection = direction;
  },
  setRangeText(text, a, b) { this.value = this.value.slice(0, a) + text + this.value.slice(b); },
  dispatchEvent(event) { assert.equal(event.type, "input"); this.edits++; }
};
const pane = { hidden: false };
const context = { $: id => id === "editor-content" ? field : pane, Event, document: {}, editorSavePending: false };
vm.runInNewContext(source.slice(start, end), context);
for (const [kind, [open, close]] of Object.entries(syntax)) {
  for (const selected of ["", "한글🔖", "두\n줄"]) {
    // Also exercise the fallback for browsers without native insertText support.
    field.value = "앞" + selected + "뒤";
    field.edits = 0;
    field.setSelectionRange(1, 1 + selected.length, "backward");
    context.insertEditorMarkup(kind);
    assert.equal(field.edits, 1);
    assert.equal(field.value, "앞" + open + selected + close + "뒤");
    assert.equal(field.selectionStart, 1 + open.length);
    assert.equal(field.selectionEnd, 1 + open.length + selected.length);
    assert.equal(field.selectionDirection, "backward");
  }
}
pane.hidden = true;
field.edits = 0;
context.insertEditorMarkup("link");
assert.equal(field.edits, 0, "preview cannot mutate the original document");
console.log("Editor markup and selection tests passed.");