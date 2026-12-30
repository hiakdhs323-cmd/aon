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
  async function feed(params) {
    const result = await worker.fetch(new Request("https://example.org/api/recent?" + params), {DB: {prepare}});
    const data = await result.json();
    assert.equal(result.status, 200, data.error);
    assert.ok(data.changes.every(item => !("content" in item)));
    return data.changes;
  }
  const recent = (type, editor = "") => feed(new URLSearchParams({details: "1", type, editor}));
  await recent("all");
  const insert = db.prepare("INSERT INTO revisions(title,content,editor,created_at,summary) VALUES ('서울',?,?,?,?)");
  insert.run("서울", "첫 기여자", "2026-04-01", "");
  insert.run("서울 특별시", "기여자 2", "2026-04-02", "제목 변경");
  db.prepare("INSERT INTO page_aliases(alias,title,created_at) VALUES (?,?,?)").run("서울시", "서울", "2026-04-02");
  insert.run("서울", "첫 기여자", "2026-04-03", "이전 버전 #1 복원");
  for (let i = 0; i < 205; i++) insert.run("수정 " + i, "기여자 2", "2026-04-04", "문구 수정");
  assert.equal((await recent("all")).length, 200);
  assert.equal((await recent("edit")).length, 200);
  assert.equal((await recent("edit", "첫 기여자")).length, 0);
  assert.deepEqual((await recent("new")).map(row => row.id), [1]);
  assert.deepEqual((await recent("move")).map(row => row.moved_from), ["서울시"]);
  assert.deepEqual((await recent("restore")).map(row => row.id), [3]);
  assert.deepEqual((await recent("all", "첫 기여자")).map(row => [row.change_type, row.previous_id, row.delta]),
    [["restore", 2, -4], ["new", null, 2]]);
  assert.equal((await recent("all", "%")).length, 0);
  assert.equal((await recent("unknown")).length, 200);
  // A title older than the 200-revision window must not fill a sparse rail.
  db.exec("INSERT INTO revisions(title,content,editor,created_at) VALUES('이전 문서','','기여자','2026-04-05')");
  for (let i = 0; i < 200; i++) insert.run("반복", "기여자", "2026-04-06", "");
  assert.deepEqual((await feed("rail=1")).map(r => r.title), ["서울"]);
  const add = db.prepare("INSERT INTO revisions(title,content,editor,created_at) VALUES(?, '', '기여자', '2026-04-07')");
  for (let i = 0; i < 20; i++) add.run("문서" + i);
  for (let i = 0; i < 30; i++) add.run("서울");
  db.prepare("INSERT INTO wiki_acl VALUES('document','문서19','read',?,1,'[]')")
    .run(JSON.stringify([{condition:"everyone", action:"deny"}]));
  const rail = await feed("rail=1");
  assert.deepEqual(rail.map(r => r.title), ["서울", ...Array.from({length:14}, (_, i) => "문서" + (18 - i))]);
  assert.equal(rail[0].id, (await feed(""))[0].id);
  assert.deepEqual(Object.keys(rail[0]).sort(), ["created_at", "id", "title"]);
  console.log("Recent change types, contributor filters, predecessor lookup and result limits passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
