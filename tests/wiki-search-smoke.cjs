const assert = require("node:assert/strict");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// Exercise the public search handler with SQLite, including its ordering and offsets.
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(fs.readFileSync("worker/schema.sql", "utf8"));
const insert = sqlite.prepare("INSERT INTO pages VALUES (?, ?, ?, ?)");
for (const [title, content] of [
  ["아온위키", "[[분류:안내]]\n== 소개 ==\n[[아온위키|우리 위키]]를 소개합니다.[br]환영합니다."], ["아온 위키", ""], ["아온위키 안내", ""],
  ["나의 아온 위키", ""], ["다른 자료", "아온위키를 소개합니다."],
  ["고유 100%_!", ""], ["고유 1000A!", ""],
]) {
  insert.run(title, content, "2026-01-01", "2026-01-01");
}

let pollPlan;
function prepare(query, values = []) {
  const statement = sqlite.prepare(query);
  return {
    bind(...params) { return prepare(query, params); },
    async first() { return statement.get(...values); },
    async all() {
      if (/FROM pages WHERE created_at >/.test(query)) {
        pollPlan = sqlite.prepare("EXPLAIN QUERY PLAN " + query).all(...values).map(row => row.detail).join("\n");
      }
      return { results: statement.all(...values) };
    },
    async run() { return { success: true, meta: statement.run(...values) }; },
  };
}

async function main() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm", write: false,
    loader: { ".wasm": "empty" }, // These GET requests do not invoke the document parser.
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  async function search(q, scope = "all", offsets = {}) {
    const params = new URLSearchParams({ q, scope, limit: "5", ...offsets });
    const response = await worker.fetch(new Request("https://wiki.example/api/pages?" + params), { DB: { prepare } });
    assert.equal(response.status, 200);
    return response.json();
  }
  const compact = await search("아온위키");
  assert.deepEqual(compact.pages.map(p => p.title), ["아온위키", "아온 위키", "아온위키 안내", "나의 아온 위키", "다른 자료"]);
  assert.equal(compact.pages[0].snippet, "우리 위키를 소개합니다. 환영합니다.");
  assert.equal((await search("아온위키", "title")).pages[0].snippet, "");
  assert.equal((await search("아온위키", "title", { snippets: "1" })).pages[0].snippet, compact.pages[0].snippet);
  assert.equal(compact.pages[1].match_type, "title");
  assert.equal(compact.pages[4].match_type, "content");
  assert.match(compact.pages[4].snippet, /아온위키/);
  assert.equal((await search("아온 위키", "title")).pages[0].title, "아온 위키");
  assert.equal((await search("온", "title")).page_total, 4);
  assert.equal((await search("%_!", "title")).page_total, 1);
  assert.equal((await search("아온위키", "title", { page_offset: "1" })).pages[0].title, "아온 위키");

  insert.run("긴 글", "처음 ".repeat(2000) + "발췌할 단어" + " 끝부분".repeat(1000), "2026-01-01", "2026-01-01");
  const excerpt = (await search("발췌할")).pages[0].snippet;
  assert.match(excerpt, /^….*발췌할 단어.*…$/);
  assert.ok(excerpt.length <= 232);

  sqlite.prepare("INSERT INTO images(id, filename, content_type, created_at, data_base64) VALUES (?, ?, ?, ?, ?)").run("one", "아온 지도.png", "image/png", "2026-01-01", "");
  sqlite.prepare("INSERT INTO image_aliases(alias, image_id, created_at) VALUES (?, ?, ?)").run("이전 지도.png", "one", "2026-01-01");
  for (const q of ["아온지도", "이전지도"]) {
    const result = await search(q, "files");
    assert.equal(result.file_total, 1);
    assert.equal(result.files[0].id, "one");
    assert.equal(result.page_total, 0);
  }
  assert.deepEqual((await search('"아온 위키"', "title")).pages.map(p => p.title), ["아온 위키", "나의 아온 위키"]);
  assert.equal((await search("아온위키", "content")).page_total, 2);
  assert.match((await search("안내", "raw")).pages[0].snippet, /\[\[분류:안내\]\]/);
  for (const title of ["분류:실험", "틀:실험", "실험", "AonWiki:실험", "아온위키:실험", "실험:예시"]) {
    insert.run(title, "", "2026-01-01", "2026-01-01");
  }
  assert.equal((await search("실험", "title", {namespace:"문서"})).page_total, 2);
  assert.equal((await search("실험", "title", {namespace:"아온위키"})).page_total, 2);
  assert.equal((await search("실험", "title", {namespace:"틀",resolve:"1"})).direct_title, "틀:실험");
  assert.equal((await search("이전지도", "all", {namespace:"파일"})).file_total, 1);
  assert.equal((await search("없는문서", "title", {resolve:"1"})).direct_title, null);
  sqlite.prepare("INSERT INTO page_aliases(alias,title,created_at) VALUES(?,?,?)").run("옛이름","아온위키","2026-01-01");
  assert.equal((await search("옛이름", "title", {resolve:"1"})).direct_title, "아온위키");
  sqlite.prepare("INSERT INTO images(id, filename, content_type, created_at, data_base64) VALUES(?,?,?,?,?)").run("two", "실험.png", "image/png", "2026-01-01", "");
  const first = await search("실험", "all", {page:"1"});
  const second = await search("실험", "all", {page:"2"});
  assert.deepEqual([first.pages.length,first.files.length,first.has_more], [5,0,true]);
  assert.deepEqual([second.pages.length,second.files.length,second.has_more], [1,1,false]);
  assert.equal(second.files[0].id, "two");
  // Existing databases need the poll index even if the initial schema lacked it.
  sqlite.exec("DROP INDEX IF EXISTS idx_pages_created_at");
  insert.run("새 글", "", "2026-01-02", "2026-01-02");
  insert.run("읽기 제한", "", "2026-01-03", "2026-01-03");
  sqlite.prepare("INSERT INTO wiki_acl VALUES('document','읽기 제한','read',?,1,'[]')")
    .run(JSON.stringify([{condition:"everyone",action:"deny"}]));
  const poll = async created_after => (await search("", "all", {created_after})).pages.map(row => row.title);
  assert.deepEqual(await poll("2026-01-01"), ["새 글"]);
  assert.deepEqual(await poll("2026-01-02"), []);
  assert.match(pollPlan, /SEARCH pages USING (?:COVERING )?INDEX idx_pages_created_at/);
  assert.doesNotMatch(pollPlan, /SCAN pages|TEMP B-TREE FOR ORDER BY/);
  console.log("Wiki search ranking, phrases, aliases, namespaces, scopes and pagination passed.");
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => sqlite.close());
