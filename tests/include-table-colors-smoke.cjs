const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const load = file => import("data:text/javascript;base64," + readFileSync(file).toString("base64"));
const worker = readFileSync("worker/src/index.js", "utf8");

async function main() {
  const { prepareTableColors } = await load("worker/src/table-colors.js");
  const wasm = await load("Namu_test-main/namumark.js");
  wasm.initSync({module:readFileSync("Namu_test-main/namumark_bg.wasm")});
  const template = "||<tablebgcolor=@배경=#abc@><tablebordercolor=@테두리=#000@><-2><color='@글자=#fff@'>@본문=내용@||";
  const records = new Map([
    ["틀:표", template],
    ["틀:셀", '||<bgcolor="@색@">셀||'],
    ["틀:축약", "||<#@색@>약식||"],
    ["틀:행", "||<rowbgcolor=@배경@><colcolor=@글자@>행||"],
    ["틀:겹침", "||<bgcolor=@색@>바깥||\n[include(틀:셀,색=#def)]"]
  ]);
  const callbacks = {
    getDocumentContent:name => records.get(name) || "",
    documentExists:name => records.has(name),
    getPagecount:() => records.size
  };
  function render(text) {
    const prepared = prepareTableColors(text, callbacks);
    const result = wasm.parse_with_callbacks(prepared.source, prepared.callbacks);
    try { return result.html; } finally { result.free(); }
  }

  assert.equal(render("[include(틀:표,배경=#123456,글자=#abc,테두리=#555,본문=예시)]"),
    render("||<tablebgcolor=#123456><tablebordercolor=#555><-2><color=#abc>예시||"));
  assert.equal(render("[include(틀:표)]"),
    render("||<tablebgcolor=#abc><tablebordercolor=#000><-2><color=#fff>내용||"));
  assert.equal(render("[include(틀:축약,색=fff)]"), render("||<#fff>약식||"));
  assert.equal(render("[include(틀:축약,색=#fff)]"), render("||<#fff>약식||"));
  assert.equal(render("||<table bgcolor = @색=#abc@>값||"), render("||<table bgcolor=#abc>값||"));
  assert.equal(render("[include(틀:행,배경=red,글자=blue)]"), render("||<rowbgcolor=red><colcolor=blue>행||"));
  for (const pair of ['"#abc,#333"', '#abc\\,#333']) {
    assert.equal(render("[include(틀:셀,색=" + pair + ")]"), render("||<bgcolor=#abc,#333>셀||"));
  }
  assert.equal(render("[include(틀:셀,색=#abc,색=#fff)]\n[include(틀:셀,색=#def)]"),
    render("||<bgcolor=#abc>셀||") + render("||<bgcolor=#def>셀||"));
  assert.equal(records.get("틀:표"), template);
  assert.equal(render("[include(틀:겹침,색=#abc)]"), render("||<bgcolor=#abc>바깥||"));
  assert.equal(prepareTableColors("||<bgcolor=@색=#abc@>기본값||", callbacks).source, "||<bgcolor=#abc,#abc>기본값||");

  records.set("틀:단일", "||<bgcolor=#1764d6><color=#ff0>지정색||");
  for (const text of ["[include(틀:단일)]", records.get("틀:단일")]) {
    assert.equal(render(text), render("||<bgcolor=#1764d6,#1764d6><color=#ff0,#ff0>지정색||"));
  }
  const include = "[include(틀:셀,색=#abc)]";
  const examples = ["## " + include, "{{{" + include + "}}}", "<!--" + include + "-->", "\\" + include,
    "{{{#!syntax text\n||<bgcolor=@색=#abc@>예시||\n}}}", "{{{@#eee " + include + "}}}"].join("\n");
  assert.equal(prepareTableColors(examples, callbacks).source, examples);
  assert.match(render("{{{#!wiki\n" + include + "\n}}}"), /background-color: light-dark\(#abc,/);
  for (const value of ["#abc;position:fixed", "red><-99", "var(--bg)", "#xyz", "url(test)"]) {
    const input = "[include(틀:셀,색=" + value + ")]";
    assert.equal(prepareTableColors(input, callbacks).source, input);
    assert.doesNotMatch(render(input), /style=|colspan=/);
  }
  assert.match(readFileSync("app.js", "utf8"), /prepareTableColors\(source, callbacks\)/);
  assert.match(worker, /prepareTableColors\(renderText, callbacks\)/);
  const collect = new Function(worker.slice(worker.indexOf("function isNamuMarkupContainer("),
    worker.indexOf("function collectCategoryTargets(")) + "return collectIncludeTargets;")();
  assert.deepEqual(collect(examples), []);
  assert.deepEqual(collect(examples + "\n" + include), ["틀:셀"]);

  // Drive the Worker's actual HTMLRewriter callbacks without a server.
  const hooks = {};
  class Rewriter {
    on(selector, handler) { hooks[selector] = handler; return this; }
    transform(body) { return body; }
  }
  const contrast = new Function("HTMLRewriter", worker.slice(worker.indexOf("function parseTableColorRgb("),
    worker.indexOf("async function expandAonIncludes(")) + "return applyTableTextContrast;")(Rewriter);
  await contrast("");
  function element(style) {
    const attrs = new Map([["style", style]]);
    return {getAttribute:key => attrs.get(key), setAttribute:(key,value) => attrs.set(key,value),
      removeAttribute:key => attrs.delete(key)};
  }
  function cell(table, row, td) {
    hooks.table.element(element(table));
    hooks.tr.element(element(row));
    const cell = element(td);
    hooks["td, th"].element(cell);
    hooks.tr.endTag();
    hooks.table.endTag();
    return cell.getAttribute("style");
  }
  const bg = "background-color:light-dark(#000,#fff);";
  const fg = "color:light-dark(#123,#eee);";
  assert.equal(cell("", "", bg + fg), bg + fg);
  assert.equal(cell(fg, "", bg), bg);
  assert.equal(cell("", fg, bg), bg);
  assert.match(cell("", "", bg), /auto-fg-light:#ffffff;--aonwiki-table-auto-fg-dark:#000000/);
  console.log("PASS NamuMark include parameters, paired table colors and SSR text contrast");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
