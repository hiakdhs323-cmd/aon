const assert = require("node:assert/strict");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

const db = new DatabaseSync(":memory:");
db.exec(fs.readFileSync("worker/schema.sql","utf8"));
function prepare(query, values = []) {
  const statement = db.prepare(query);
  return {
    bind(...args) { return prepare(query, args); },
    async first() { return statement.get(...values); },
    async all() { return {results: statement.all(...values)}; },
    async run() { return {success: true, meta: statement.run(...values)}; }
  };
}

async function test() {
  const {outputFiles} = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: {".wasm": "binary"}
  });
  const {default: worker} = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  async function special(type, options = {}) {
    const params = new URLSearchParams({type, ...options});
    const res = await worker.fetch(new Request("https://example.org/api/special-pages?" + params), {DB: {prepare}});
    const data = await res.json();
    assert.equal(res.status, 200, data.error);
    assert.ok(data.items.every(item => !("content" in item) && !("prefix" in item)));
    return data;
  }
  const names = async (type, namespace = "문서") => (await special(type, {namespace})).items.map(row => row.title);
  const insert = db.prepare("INSERT INTO pages(title, content, created_at, updated_at) VALUES (?, ?, '2026-01-01', ?)");
  for (const [title, source] of [
    ["아온위키:대문", "[[첫 문서]] [[없는 문서]] [[없는 문서]] [[https://example.org]] [[특수:검색]]"],
    ["첫 문서", "[[둘째 문서#문단|링크]] [[분류:안내]] [[없는 문서]]"],
    ["둘째 문서", "🌱"],
    ["고립 문서", "[[서로 참조]]"], ["서로 참조", "[[고립 문서]]"], ["연결", "#redirect 첫 문서"],
    ["분류:분류", ""], ["분류:안내", "[[분류:분류]]"], ["분류:미연결", "[[분류:미연결]]"],
    ["틀:시험", "틀"], ["도움말:편집", "편집"]
  ]) insert.run(title, source, "2026-01-01");
  assert.deepEqual((await special("missing")).items.map(row => [row.title,row.count]), [["없는 문서",2]]);
  assert.deepEqual((await names("orphan")).sort(), ["고립 문서","서로 참조","연결"]);
  assert.deepEqual(await names("orphan-categories","분류"), ["분류:미연결"]);
  assert.deepEqual(await names("random","틀"), ["틀:시험"]);
  assert.ok(!(await names("uncategorized")).includes("첫 문서"));
  assert.ok(!(await names("old")).includes("연결"));
  assert.equal((await names("short"))[0], "둘째 문서");
  assert.equal((await special("short",{namespace:"문서"})).items[0].characters,1);
  assert.equal((await names("long"))[0], "첫 문서");
  const blocked = await special("blocked");
  assert.equal(blocked.available, true);
  assert.deepEqual(blocked.items, []);
  assert.equal(blocked.isAdmin, false);
  for(let i=0;i<505;i++) insert.run("자료"+String(i).padStart(3,"0"),"목록","2026-02-01");
  const last = await special("old", {namespace:"문서",q:"자료",limit:100,page:6});
  assert.equal(last.total,505);
  assert.equal(last.items.length,5);
  assert.equal(last.items[4].title,"자료504");
  const sample = await names("random");
  assert.equal(sample.length,20);
  assert.equal(new Set(sample).size,20);

  // The category bar, special list, directory and paginated member lists must
  // agree, even when the source contains examples or a categorized template.
  const fixtures = [
    ["확인01", "[[분류:]] [[Category:   ]] [[분류:|이름]] [[분류:#색인]]"],
    ["확인02", "[[분류:미완성\n[[분류:줄\n바꿈]]"],
    ["확인03", "{{{[[분류:검증]]}}} {{{#!syntax js\n[[분류:검증]]\n}}}"],
    ["확인04", "  ## [[분류:검증]]\r\n<!-- [[분류:검증]] -->\n본문"],
    ["확인05", "\\[[분류:검증]] [[:분류:검증]]"],
    ["확인06", "[include(틀:분류사례, 예시=[[분류:검증]])]"],
    ["확인07", "[[분류:검증#정렬|출력]] [[CATEGORY:검증]]", ["검증"]],
    ["확인08", "\\\\[[cAtEgOrY: 검증 |표시]]", ["검증"]],
    ["확인09", "{{{#!wiki\n[[분류:Category:검증]]\n}}}", ["검증"]],
    ["확인10", "  #REDIRECT 첫 문서", null],
    ["확인11", "\n#넘겨주기 [[첫 문서]]", null],
    ["확인12", "#리다이렉트 첫 문서", null],
    ["분류:확인13", "", null], ["Category:확인14", "", null],
    ["확인15", "비공개 문서", null], ["확인16", "[[분류:검증]]", null],
    ["틀:분류사례", "[[분류:내부]]", null],
    ["Category:하위", "[[분류:검증]]", null]
  ];
  for (const [title, source] of fixtures) insert.run(title, source, "2026-03-01");
  const hide = db.prepare("INSERT INTO wiki_acl VALUES ('document', ?, 'read', ?, 1, '[]')");
  for (const title of ["확인15","확인16"]) hide.run(title, JSON.stringify([{condition:"member", action:"allow"}]));
  const list = await special("uncategorized", {q:"확인"});
  assert.deepEqual(list.items.map(item => item.title), fixtures.filter(row => !row[2] && row[2] !== null).map(row => row[0]));
  const api = async path => {
    const res = await worker.fetch(new Request("https://example.org/api/" + path), {DB: {prepare}});
    assert.equal(res.status, 200, path);
    return res.json();
  };
  for (const [title, , categories = []] of fixtures) {
    if (categories === null) continue;
    const data = await api("render?title=" + encodeURIComponent(title));
    assert.deepEqual(data.metadata.categories, categories, title);
  }
  const directory = await api("categories");
  assert.deepEqual(directory.categories.find(row => row.name === "검증"), {name:"검증", count:3, subcategoryCount:1});
  const members = await api("category?name=검증&limit=2&offset=1");
  assert.equal(members.total, 3);
  assert.deepEqual(members.pages.map(row => row.title), ["확인08", "확인09"]);
  assert.deepEqual(members.subcategories.map(row => row.title), ["Category:하위"]);
  assert.ok(members.pages.every(row => !("content" in row)));
  console.log("Uncategorized pages, render metadata, examples, redirects, permissions and category membership passed.");
  console.log("Special pages, filters and isolated link cycles passed.");
}
test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
