// The editor keeps ownership of the source and the current insertion point.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
const field = {
  edits: 0,
  focus() {},
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
  setRangeText(text, start, end, mode) {
    assert.equal(mode, "end");
    this.value = this.value.slice(0, start) + text + this.value.slice(end);
    this.setSelectionRange(start + text.length, start + text.length);
  },
  dispatchEvent(event) { assert.equal(event.type, "input"); this.edits++; }
};
const pane = {scrollTop: 245};
const status = {replaceChildren() {}};
const controls = {
  "editor-content":field, "editor-code-pane":pane, "editor-view":{hidden:false},
  "editor-status":status, edit:{classList:{contains:() => false}}
};
const context = {
  $:id => controls[id], Event, document:{body:{dataset:{workspace:"editor"}}},
  pageNavigationSequence:1, currentTitle:"본문", editorSavePending:false,
  addText:() => ({}), addUploadActions(host, name, markup) {
    assert.equal(host, status);
    status.markup = markup;
  }
};
vm.createContext(context);
function runBetween(from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(source.slice(start, end), context);
}
runBetween("const uploadExtensions =", "function addUploadActions(");
runBetween("function imageUploadDestination(", "function mountImageUpload(");
assert.equal(context.imageUploadName(" 지도.서부.PNG ", "image/png"), "지도.서부.png");
assert.equal(context.imageUploadName("지도.서부", "image/jpeg"), "지도.서부.jpg");
assert.equal(context.imageUploadName("지도.서부.png", "image/webp"), "지도.서부.webp");
assert.equal(context.imageUploadName(" .svg ", "image/svg+xml"), "");

async function test() {
  const name = "지도.서부 (2).png";
  const markup = "[[파일:" + name + "|width=500]]";
  const insert = destination => context.insertUploadedFile(destination, name, markup, "");
  for (const direction of ["forward", "backward"]) {
    field.value = "앞한글뒤";
    field.setSelectionRange(1, 3);
    field.selectionDirection = direction;
    const destination = context.imageUploadDestination();
    field.setSelectionRange(0, 0);
    pane.scrollTop = 0;
    await insert(destination);
    const index = direction === "forward" ? 3 : 1;
    assert.equal(field.value, destination.content.slice(0, index) + markup + destination.content.slice(index));
    assert.equal(field.selectionStart, index + markup.length);
    assert.equal(field.selectionEnd, field.selectionStart);
    assert.equal(status.markup, markup);
    assert.equal(pane.scrollTop, 245);
  }
  const destination = context.imageUploadDestination();
  field.value = "추가로 수정한 본문";
  await insert(destination);
  assert.equal(field.value, "추가로 수정한 본문");
  const stale = context.imageUploadDestination();
  status.markup = null;
  context.pageNavigationSequence++;
  await insert(stale);
  assert.equal(status.markup, null);
  assert.equal(field.edits, 2);
  console.log("Image upload names, selection, scrolling and navigation tests passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; });
