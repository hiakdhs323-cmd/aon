const assert = require("node:assert/strict");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// Check that client diffs preserve both revisions and monotonically numbered source lines.
const diffSource = fs.readFileSync("app.js", "utf8");
const startDiff = diffSource.indexOf("function diffRevisionTokens(");
const endDiff = diffSource.indexOf("function revisionDiffRow(", startDiff);
assert.ok(startDiff >= 0 && endDiff > startDiff);
const { diffRevisionLines, markRevisionEdits } = new Function(
  diffSource.slice(startDiff, endDiff) + "\nreturn {diffRevisionLines, markRevisionEdits};"
)();
function verifyDiff(left, right) {
  const rows = diffRevisionLines(left.join("\n"), right.join("\n"));
  for (const [key, source] of [["left", left], ["right", right]]) {
    const lines = rows.filter(row => row[key] !== undefined);
    assert.deepEqual(lines.map(row => row.text), source);
    assert.ok(lines.every((row, index) => row[key] === index + 1));
  }
  return rows;
}
verifyDiff([], ["아온위키", ""]);
verifyDiff(["첫째", "", "첫째"], ["첫째", "둘째"]);
const inline = verifyDiff(["문서 📝"], ["문서 📗"]);
markRevisionEdits(inline[0], inline[1]);
assert.equal(inline[0].parts.at(-1).text, "📝");
assert.equal(inline[1].parts.at(-1).text, "📗");
const longSource = Array.from({length: 5000}, (_, i) => "문단 " + i);
const revised = longSource.slice();
revised[3] = "첫 변경";
revised[4900] = "마지막 변경";
assert.equal(verifyDiff(longSource, revised).filter(row => row.type !== "same").length, 4);

// Run the two public activity feeds against the deployed schema, including legacy revisions.
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(fs.readFileSync("worker/schema.sql", "utf8"));
function prepare(query, values = []) {
  const statement = sqlite.prepare(query);
  return {
    bind(...params) { return prepare(query, params); },
    async first() { return statement.get(...values); },
    async all() { return { results: statement.all(...values) }; },
    async run() { return { success: true, meta: statement.run(...values) }; },
  };
}

async function main() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm", write: false,
    loader: { ".wasm": "empty" }, // These GET requests do not invoke the document parser.
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  async function read(path) {
    const response = await worker.fetch(new Request("https://wiki.example/api/" + path), { DB: { prepare } });
    assert.equal(response.status, 200);
    return response.json();
  }
  const edit = sqlite.prepare("INSERT INTO revisions(title,content,editor,created_at) VALUES (?,?,'기여자',?)");
  edit.run("새 제목", "아온🌿", "2026-01-01");
  edit.run("다른 문서", "테스트", "2026-01-02");
  edit.run("새 제목", "아온", "2026-01-03");
  edit.run("새 제목", "두글", "2026-01-04");
  const rail = await read("recent");
  assert.equal(rail.changes.length, 4);
  assert.ok(rail.changes.every(row => !("delta" in row) && !("content" in row)));
  // The first request also initializes the alias table for older installations.
  await read("recent?details=1");
  sqlite.prepare("INSERT INTO page_aliases VALUES (?,?,?)").run("이전 제목", "새 제목", "2026-01-03");
  const { changes } = await read("recent?details=1");
  assert.deepEqual(changes.map(r => [r.id, r.previous_id, r.delta]), [[4, 3, 0], [3, 1, -1], [2, null, 3], [1, null, 3]]);
  assert.deepEqual(changes.map(r => r.moved_from), [null, "이전 제목", null, null]);
  assert.ok(changes.every(row => !("content" in row)));
  const history = await read("history?title=" + encodeURIComponent("새 제목"));
  assert.equal(history.canRestore, false);
  assert.deepEqual(history.revisions.map(r => r.delta), [0, -1, 3]);
  assert.ok(history.revisions.every(row => !("content" in row)));
  const path = "history?title=" + encodeURIComponent("새 제목");
  assert.deepEqual(history.revisions.map(r => r.previous_id), [3, 1, null]);
  const targeted = await read(path + "&limit=2&rev=1");
  assert.equal(targeted.total, 3);
  assert.equal(targeted.offset, 2);
  assert.equal(targeted.revisions[0].id, 1);
  assert.equal((await read(path + "&rev=2")).revMissing, true);
  const titles = await read(path + "&type=title");
  assert.deepEqual(titles.revisions.map(r => r.id), [3, 1]);
  assert.equal(titles.revisions[0].moved_from, "이전 제목");
  const sources = await read(path + "&before=3&include=content");
  assert.equal(sources.total, 2);
  assert.deepEqual(sources.revisions.map(r => r.content), ["아온", "아온🌿"]);

  // A predecessor outside the 200-row window must still be counted.
  for (let i = 0; i < 201; i++) edit.run("새 제목", "편집본", "2026-01-05");
  edit.run("다른 문서", "테스트 추가", "2026-01-06");
  const many = await read("recent?details=1");
  assert.equal(many.changes.length, 200);
  assert.equal(many.changes[0].previous_id, 2);
  assert.equal(many.changes[0].delta, 3);

  await read("discussions");
  const topic = sqlite.prepare(`INSERT INTO discussions
    (page_title,title,body,author,created_at,updated_at,last_post_at,status,deleted_at)
    VALUES (?,?, '토론 본문', '발제자', '2026-01-01', '2026-01-02', ?, ?, ?)`);
  topic.run("서울", "사진 안내", "2026-02-03", "open", "");
  topic.run("서울", "표기 방식", "2026-02-04", "closed", "");
  topic.run("서울", "사진 배치", "2026-02-02", "open", "");
  topic.run("한강", "위치", "2026-02-02", "open", "");
  topic.run("한강", "삭제됨", "2026-02-01", "closed", "2026-02-02");
  const reply = sqlite.prepare(`INSERT INTO discussion_posts (discussion_id, body, author, created_at, is_deleted)
    VALUES (1, '의견', ?, '2026-02-03', ?)`);
  reply.run("첫 답글", 0);
  reply.run("마지막 답글", 0);
  reply.run("삭제된 답글", 1);
  const activity = (await read("discussions?title=서울")).discussions;
  assert.equal(activity.find(row => row.id === 1).last_author, "마지막 답글");
  assert.equal(activity.find(row => row.id === 2).last_author, "발제자");
  const topics = async query => (await read("discussions?" + new URLSearchParams(query))).discussions.map(row => row.id);
  assert.deepEqual(await topics({}), [2, 1, 4, 3]);
  assert.deepEqual(await topics({ status: "open", sort: "oldest" }), [3, 4, 1]);
  assert.deepEqual(await topics({ status: "open", sort: "oldest", limit: 1, offset: 1 }), [4]);
  assert.deepEqual(await topics({ title: "서울", status: "open", q: "사진" }), [1, 3]);
  assert.deepEqual(await topics({ status: "closed" }), [2]);

  assert.deepEqual(await topics({ q: "배치  사진" }), [3]);
  assert.deepEqual(await topics({ q: "방식 본문" }), [2]);
  assert.deepEqual(await topics({ q: "%" }), []);
  topic.run("서울", "사진 100%_예시", "2026-02-05", "open", "");
  assert.deepEqual(await topics({ q: "%_" }), [6]);

  const html = fs.readFileSync("index.html", "utf8");
  for (const id of ["document-view", "discussion-view", "member-view"]) {
    assert.equal(html.split('id="' + id + '"').length, 2, "Expected a single " + id);
  }
  console.log("Recent edits, discussion filters and the member page passed.");
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => sqlite.close());
