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
    write: false, loader: {".wasm": "empty"}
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
  console.log("Special pages, filters and isolated link cycles passed.");
}
test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
