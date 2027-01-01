const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {DatabaseSync} = require("node:sqlite");
const {buildSync} = require("esbuild");

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
function prepare(sql, args = []) {
  const stmt = db.prepare(sql);
  return {
    bind(...args) { return prepare(sql, args); },
    async all() { return {results:stmt.all(...args)}; },
    async first() { return stmt.get(...args) || null; },
    async run() { return {success:true, meta:stmt.run(...args)}; }
  };
}
async function batch(statements) {
  db.exec("BEGIN");
  try {
    const results = [];
    for (const stmt of statements) results.push(await stmt.run());
    db.exec("COMMIT");
    return results;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function test() {
  const {outputFiles} = buildSync({
    stdin: {contents:'export {default} from "./worker/src/index.js"; export {moveImageDocument} from "./worker/src/image-document.js";',
      resolveDir:process.cwd()},
    platform:"node", bundle:true, format:"esm", write:false, loader:{".wasm":"empty"}
  });
  const {default:worker, moveImageDocument} = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {DB:{prepare,batch}, ADMIN_TOKEN:"local-only"};
  async function api(route, method = "GET", body) {
    const headers = {"CF-Connecting-IP":"192.0.2.20", "X-AonWiki-Request":"1"};
    if (method !== "GET") headers["X-AonWiki-Admin-Token"] = env.ADMIN_TOKEN;
    if (body && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const result = await worker.fetch(new Request("https://wiki.example/api/" + route, {method, headers, body}), env);
    const data = await result.json();
    assert.ok(result.ok, route + ": " + (data.error || result.status));
    return data;
  }
  const file = new FormData();
  const first = "파일:First.png", second = "파일:두번째.png";
  file.append("file", new Blob([readFileSync("favicon.png")], {type:"image/png"}), "First.png");
  file.append("filename", first.slice(3));
  const {key:id} = await api("upload", "POST", file);
  const move = title => api("file", "PATCH", {id, filename:title.slice(3), editor:"forged"});
  const image = () => db.prepare("SELECT id, owner, filename FROM images WHERE id = ?").get(id);
  const history = (title, type="all") => api("history?" + new URLSearchParams({title, type, include:"content"}));
  async function fileLinkTarget(name) {
    const result = await api("render", "POST", {title:"아온", content:"[[" + name + "|alt=다른 이름]]"});
    const map = result.clientRender?.imageMap || result.imageMap;
    assert.equal(map["name:" + name.slice(3).toLowerCase()], id);
    return map["filename:" + id];
  }
  assert.equal(await fileLinkTarget(first), "First.png");
  const stale = image();
  await move(first);
  assert.equal((await history(first)).total, 1);
  await move(second);
  assert.equal(await fileLinkTarget(first), second.slice(3));
  assert.equal(await fileLinkTarget(second), second.slice(3));
  const initial = (await history(second)).revisions;
  assert.deepEqual(initial.map(row => [row.rev_no, row.content, row.delta]), [[2,"",0],[1,"",0]]);
  assert.equal(initial[1].summary, "파일 First.png을 올림");
  assert.equal(initial[0].editor, "위키 관리자");
  assert.equal(initial[0].moved_from, first);
  assert.equal(initial[0].moved_to, second);
  assert.equal(initial[0].previous_id, -1);
  assert.equal(db.prepare("SELECT created_at FROM image_aliases WHERE image_id = ?").get(id).created_at, initial[0].created_at);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pages WHERE title = ?").get(second).n, 0);
  assert.equal(await moveImageDocument(env.DB, stale, "충돌.png", "위키 관리자"), false);
  assert.deepEqual((await history(second)).revisions, initial);

  const description = "사진 설명입니다.";
  await api("page","PUT",{title:second, createOnly:true, consent:true, content:description, summary:"파일 이름 변경"});
  await move(first);
  await move(second);
  await move(first);
  const all = (await history(first)).revisions;
  assert.deepEqual(all.map(row => [row.rev_no,row.moved_from,row.moved_to ?? null]), [
    [6,second,first], [5,first,second], [4,second,first], [3,null,null], [2,first,second], [1,null,null]
  ]);
  assert.equal(all[3].summary, "파일 이름 변경");
  assert.equal(all[3].delta, description.length);
  for (const row of all.filter(row => row.moved_from)) {
    assert.equal(row.content, row.rev_no === 2 ? "" : description);
    assert.equal(row.delta, 0);
    assert.equal(row.editor, "위키 관리자");
    assert.equal(row.summary, "파일 이름 변경");
    const {revision} = await api("revision?" + new URLSearchParams({title:first,id:row.id}));
    assert.deepEqual([revision.moved_from,revision.moved_to], [row.moved_from,row.moved_to]);
  }
  const moves = (await history(first, "title")).revisions;
  assert.deepEqual(moves.map(row => row.rev_no), [6,5,4,2,1]);
  const recent = (await api("recent?details=1&type=move")).changes;
  assert.equal(recent.at(-1).previous_id, -1);
  assert.deepEqual(recent.map(row => [row.id,row.moved_from,row.moved_to,row.delta]),
    moves.filter(row => row.moved_from).map(row => [row.id,row.moved_from,row.moved_to,0]));
  // A write failure after the new revision is created must not leave a
  // history row, reservation or partially renamed file behind.
  db.exec("CREATE TRIGGER fail_move BEFORE INSERT ON file_moves BEGIN SELECT RAISE(ABORT,'rollback'); END");
  await assert.rejects(moveImageDocument(env.DB, image(), "실패.png", "위키 관리자"), /rollback/);
  assert.equal(image().filename, first.slice(3));
  assert.deepEqual((await history(first)).revisions, all);
  assert.equal(db.prepare("SELECT count(*) AS n FROM image_aliases WHERE alias = ?").get(first.slice(3)).n, 0);
  console.log("File rename history, actual editor, repeated moves, source, stale requests and rollback passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
