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

let pollPlan, thumbnailQueries = 0;
function prepare(query, values = []) {
  const statement = sqlite.prepare(query);
  return {
    bind(...params) { return prepare(query, params); },
    async first() { return statement.get(...values); },
    async all() {
      if (/WITH wanted AS/.test(query)) thumbnailQueries++;
      if (/FROM pages WHERE created_at >/.test(query)) {
        pollPlan = sqlite.prepare("EXPLAIN QUERY PLAN " + query).all(...values).map(row => row.detail).join("\n");
      }
      return { results: statement.all(...values) };
    },
    async run() { return { success: true, meta: statement.run(...values) }; },
  };
}

async function batch(statements) {
  sqlite.exec("BEGIN");
  try {
    const results = [];
    for (const statement of statements) results.push(await statement.run());
    sqlite.exec("COMMIT");
    return results;
  } catch (error) {
    sqlite.exec("ROLLBACK");
    throw error;
  }
}

async function main() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm", write: false,
    loader: { ".wasm": "empty" }, // Search and upload do not invoke the document parser.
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
  const env = { DB:{prepare,batch}, ADMIN_TOKEN:"in-memory-test" };
  const headers = {"X-AonWiki-Admin-Token":env.ADMIN_TOKEN, "CF-Connecting-IP":"192.0.2.22", "X-AonWiki-Request":"1"};
  const api = (path, options) => worker.fetch(new Request("https://wiki.example/api/" + path, options), env);
  const info = async name => {
    const response = await api("file?" + new URLSearchParams({name}));
    assert.equal(response.status, 200);
    return (await response.json()).image;
  };
  const bytes = fs.readFileSync("favicon.png");
  const upload = (filename, fields = {}, auth = headers) => {
    const body = new FormData();
    body.append("file", new Blob([bytes], {type:"image/png"}), "테스트.png");
    body.append("filename", filename);
    for (const [key, value] of Object.entries(fields)) body.append(key, value);
    return api("upload", {method:"POST", headers:auth, body});
  };
  const publicFields = {
    source:"직접 촬영\nhttps://example.org/source", license:"CC BY-SA 4.0",
    category:"제주 풍경", summary:"유채꽃 <사진> [[표시용]] 20%_!"
  };
  const checkMetadata = (item, expected) => {
    for (const key of Object.keys(publicFields)) assert.equal(item[key], expected[key] || "");
    assert.ok(!("owner" in item) && !("data_base64" in item));
  };
  checkMetadata(await info("이전 지도.png"), {});
  const response = await upload("봄.풍경", publicFields);
  assert.equal(response.status, 201);
  const {key, filename} = await response.json();
  assert.equal(filename, "봄.풍경.png");
  const rename = await api("file", {method:"PATCH", headers:{...headers, "Content-Type":"application/json"},
    body:JSON.stringify({id:key, filename:"봄.풍경.v2.png"})});
  assert.equal(rename.status, 200);
  for (const name of [key, filename, "파일:" + filename, "File:봄.풍경.v2.png", "파일:" + key]) {
    const image = await info(name);
    assert.equal(image.key, key);
    assert.equal(image.filename, "봄.풍경.v2.png");
    assert.equal(image.size, bytes.length);
    assert.ok(Date.parse(image.created_at));
    assert.equal(image.url, "https://wiki.example/media/" + key);
    checkMetadata(image, publicFields);
  }
  for (const q of ["파일:봄.풍경.png", "File: 유채꽃", "직접촬영", "CC BY-SA", "제주풍경", "풍경 20%_!", '파일:"제주 풍경"', '"File:제주 풍경"']) {
    const data = await search(q, "title", q.includes(":") ? {} : {namespace:"파일"});
    assert.equal(data.page_total, 0);
    assert.equal(data.file_total, 1, q);
    assert.equal(data.files[0].id, key);
    checkMetadata(data.files[0], publicFields);
  }
  assert.equal((await search("유채꽃", "all")).files[0].id, key);
  assert.equal((await search("유채꽃", "title")).file_total, 0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM pages WHERE title LIKE '파일:%'").get().n, 0);
  const anonymous = await upload("봄.풍경", {}, {"X-AonWiki-Request":"1", "CF-Connecting-IP":"192.0.2.25"});
  assert.equal(anonymous.status, 201);
  const duplicate = await anonymous.json();
  assert.equal(duplicate.filename, "봄.풍경 (2).png");
  checkMetadata(await info(duplicate.key), {});
  assert.equal((await api("file", {method:"PATCH", headers:{"X-AonWiki-Request":"1"}})).status, 401);
  const before = sqlite.prepare("SELECT COUNT(*) n FROM images").get().n;
  const originalError = console.error;
  try {
    console.error = () => {}; // Intentional validation and rollback failures.
    for (const [field, max] of Object.entries({source:2000, license:100, category:120, summary:200})) {
      assert.equal((await upload("못 올림", {[field]:"가".repeat(max + 1)})).status, 400);
    }
    for (const fields of [{category:"가\n나"}, {summary:"가\u0000나"}, {source:"가\u202e나"}, {license:new Blob(["파일"])}]) {
      assert.equal((await upload("못 올림", fields)).status, 400);
    }
    sqlite.exec("CREATE TRIGGER fail BEFORE INSERT ON image_metadata BEGIN SELECT RAISE(ABORT, 'rollback'); END");
    assert.equal((await upload("중단", publicFields)).status, 500);
    sqlite.exec("DROP TRIGGER fail");
  } finally { console.error = originalError; }
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM images").get().n, before);
  for (const [title, content] of [
    ["틀:공개사진", "[[파일:봄.풍경.v2.png]]"], ["틀:비공개사진", "[[파일:실험.png]]"],
    ["미리보기1", "## [[파일:실험.png]]\n{{{[[파일:실험.png]]}}} \\[[파일:실험.png]]\n" +
      "<!-- [[파일:실험.png]] --> [[파일:없음.png]] [[File:봄.풍경.PNG|width=90]] [[파일:실험.png]]"],
    ["미리보기2", "[include(틀:비공개사진)] [include(틀:공개사진)] [[파일:실험.png]]"],
    ["미리보기3", "긴 글".repeat(1000) + "||[[파일:이전 지도.png]]||"],
    ["미리보기4", "[include(틀:비공개사진)] [[파일:https://example.org/실험.png]]"],
    ["미리보기5", "[[파일:실험.png]]"]
  ]) insert.run(title, content, "2026-01-01", "2026-01-01");
  for (const title of ["틀:비공개사진", "미리보기5"]) {
    sqlite.prepare("INSERT INTO wiki_acl VALUES('document',?,'read',?,1,'[]')")
      .run(title, JSON.stringify([{condition:"everyone",action:"deny"}]));
  }
  thumbnailQueries = 0;
  for (const scope of ["title", "all"]) {
    assert.ok((await search("미리보기", scope)).pages.every(row => !("thumbnail_id" in row)));
  }
  assert.equal(thumbnailQueries, 0);
  const results = await search("미리보기", "title", {snippets:"1"});
  assert.deepEqual(results.pages.map(p => p.title), ["미리보기1", "미리보기2", "미리보기3", "미리보기4"]);
  assert.deepEqual(results.pages.map(p => p.thumbnail_id), [key, key, "one", undefined]);
  assert.equal(thumbnailQueries, 1);
  const nested = "이미지를 확인하세요.\n[[https://example.com|[[파일:테스트.아온.png|width=96]]]]\n[[파일:테스트.아온.png|width=24]]";
  insert.run("사진 안내", nested, "2026-01-01", "2026-01-01");
  assert.equal((await search("사진 안내", "title", {snippets:"1"})).pages[0].snippet, "이미지를 확인하세요.");
  assert.equal((await search("이미지를 확인하세요", "raw")).pages[0].snippet, nested);
  insert.run("사진 링크", "앞 [[File:테스트.png|width=40&align=right]] [https://example.org 표시 이름] [[문서|링크 설명]] 뒤", "2026-01-01", "2026-01-01");
  assert.equal((await search("사진 링크")).pages[0].snippet, "앞 표시 이름 링크 설명 뒤");
  for (const name of ["나.png", "가.png", "다.png"]) {
    sqlite.prepare("INSERT INTO images(id, filename, content_type, created_at, data_base64) VALUES(?,?,?,?,?)")
      .run(name, name, "image/png", "2025-01-01", "");
  }
  const listing = await search("", "title", {namespace:"파일", page:"1"});
  assert.deepEqual([listing.file_total, listing.page_total, listing.has_more], [7,0,true]);
  assert.equal(listing.files[4].filename, "가.png");
  assert.deepEqual(listing.files, (await search("파일:", "title", {page:"1"})).files);
  const remaining = await search("", "files", {page:"2"});
  assert.deepEqual(remaining.files.map(file => file.filename), ["나.png", "다.png"]);
  assert.equal(remaining.has_more, false);
  assert.deepEqual(remaining.files, (await search("File:", "all", {page:"2"})).files);
  console.log("Upload metadata, atomicity, file search, alias lookup, ACL and batched thumbnails passed.");
  console.log("Wiki search ranking, phrases, aliases, namespaces, scopes and pagination passed.");
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => sqlite.close());
