const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
// The original status CHECK and a deleted reply with an old non-empty body
// exercise migration and redaction without relying on an empty installation.
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE discussions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL DEFAULT '', title TEXT NOT NULL,
    body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    last_post_at TEXT NOT NULL, reply_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
    deleted_at TEXT NOT NULL DEFAULT '', deleted_by TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE discussion_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, discussion_id INTEGER NOT NULL REFERENCES discussions(id),
    body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL,
    edited_at TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO pages VALUES ('연습장','원문','2026-01-01','2026-01-01');
  INSERT INTO discussions VALUES
    (1,'연습장','첫 토론','옛 원글','작성자','2026-01-01','2026-01-01','2026-01-07',4,'open','',''),
    (2,'연습장','둘째 토론','두 번째 원글','위키 관리자','2026-01-01','2026-01-01','2026-01-01',0,'closed','','');
  INSERT INTO discussion_posts VALUES
    (1,1,'예전 댓글','작성자','2026-01-01','',0),
    (2,1,'두 번째','관리자','2026-01-02','',0),
    (3,1,'삭제된 내용','작성자','2026-01-03','',1),
    (5,1,'네 번째','담당자','2026-01-04','2026-01-05',0),
    (6,1,'최신 댓글','위키 관리자','2026-01-06','',0),
    (9,1,'삭제된 내용','일반회원','2026-01-07','',1);
`);

function prepare(sql, values = []) {
  const stmt = db.prepare(sql);
  return {
    bind(...args) { return prepare(sql, args); },
    async first() { return stmt.get(...values) || null; },
    async all() { return { results: stmt.all(...values) }; },
    async run() {
      const { changes, lastInsertRowid } = stmt.run(...values);
      return { success: true, meta: { changes, last_row_id: lastInsertRowid } };
    }
  };
}

let beforeBatch;
async function batch(statements) {
  if (beforeBatch) { beforeBatch(); beforeBatch = null; }
  db.exec("BEGIN");
  try {
    const results = [];
    for (const statement of statements) results.push(await statement.run());
    db.exec("COMMIT");
    return results;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function test() {
  const {outputFiles} = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: {".wasm": "empty"}
  });
  const {default: worker} = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {DB: {prepare, batch}, ADMIN_TOKEN: "local-admin-only"};
  const admin = {"X-AonWiki-Admin-Token": env.ADMIN_TOKEN};
  async function api(path, headers = {}, method = "GET", body, expected = 200) {
    const req = new Request("https://wiki.example/api/" + path, {
      method, body: body && JSON.stringify(body),
      headers: {"CF-Connecting-IP": "192.0.2.123", "Content-Type": "application/json", "X-AonWiki-Request": "1", ...headers}
    });
    const res = await worker.fetch(req, env);
    const data = await res.json();
    assert.equal(res.status, expected, method + " " + path + " " + (data.error || ""));
    if (path === "login") return {Cookie: res.headers.get("set-cookie").split(";")[0]};
    return data;
  }
  async function signIn(username) {
    const credentials = {username, password: "local-test-only"};
    await api("register", {}, "POST", credentials, 201);
    return api("login", {}, "POST", credentials);
  }
  const writer = await signIn("작성자");
  const moderator = await signIn("담당자");
  const reader = await signIn("관리자");
  const basic = await api("discussions?title=연습장");
  assert.equal(basic.total, 2);
  assert.ok(basic.discussions.every(row => !("body" in row || "posts" in row)));
  assert.equal(basic.discussions[0].is_admin, false);
  assert.equal(basic.discussions[0].last_is_admin, true);
  assert.equal(basic.discussions[1].is_admin, true);
  assert.equal(basic.discussions[1].last_is_admin, true);
  assert.ok((await api("discussions?preview=1")).discussions.every(row => !("body" in row)));
  db.exec("INSERT INTO wiki_admins SELECT id, '2025-01-01', 'test' FROM users WHERE username = '담당자'");
  const preview = await api("discussions?preview=1&title=연습장");
  const [first, second] = preview.discussions;
  assert.equal(first.body, "옛 원글");
  assert.deepEqual(first.posts.map(p => [p.id, p.number, p.is_admin]), [[2, 3, false], [5, 5, true], [6, 6, true]]);
  assert.equal(first.posts[1].edited_at, "2026-01-05");
  assert.deepEqual(second.posts, []);
  assert.ok(!JSON.stringify(preview).includes("삭제된 내용"));
  const detail = await api("discussion?id=1");
  assert.deepEqual(detail.posts.map(p => p.number), [2, 3, 4, 5, 6, 7]);
  assert.equal(detail.discussion.is_admin, false);
  assert.ok(detail.posts.filter(p => p.is_deleted).every(p => p.body === ""));
  assert.deepEqual(detail.posts.map(p => p.is_admin), [false, false, false, true, true, false]);

  const change = (action, actor, status = 200) => api("discussion", actor, "PATCH", {id: 1, action}, status);
  const reply = (actor, status) => api("discussion/reply", actor, "POST", {id: 1, body: "새 답글"}, status);
  const filtered = async status => (await api("discussions?status=" + status)).discussions.map(row => row.id);
  await change("pause", {}, 401);
  await change("pause", writer, 403);
  await change("pause", reader, 403);
  assert.equal((await change("pause", moderator)).status, "paused");
  const contributions = async query => (await api("discussions?author=" + query)).discussions.map(r => r.id);
  assert.deepEqual(await contributions("작성자"), [1]);
  assert.deepEqual(await contributions("담당자&status=paused&title=연습장&q=첫"), [1]);
  assert.deepEqual(await contributions("담당자&status=open"), []);
  assert.deepEqual(await contributions("위키%20관리자"), [1, 2]);
  assert.deepEqual(await contributions("일반회원"), []); // Only a deleted reply.
  assert.deepEqual(await contributions("작성"), []);
  assert.deepEqual(await contributions("%25"), []);
  assert.deepEqual(await filtered("paused"), [1]);
  assert.deepEqual(await filtered("open"), []);
  assert.deepEqual(await filtered("closed"), [2]);
  assert.equal((await api("discussion?id=1")).discussion.status, "paused");
  for (const action of ["close", "reopen", "edit"]) await change(action, writer, 403);
  for (const actor of [{}, writer, moderator]) await reply(actor, 409);
  assert.equal((await change("close", admin)).status, "closed");
  assert.deepEqual(await filtered("paused"), []);
  await reply(writer, 409);
  assert.equal((await change("reopen", writer)).status, "open");
  // Inject a pause after the initial read. No reply or counter may slip through.
  beforeBatch = () => db.exec("UPDATE discussions SET is_paused = 1, status = 'closed' WHERE id = 1");
  await reply(writer, 409);
  assert.equal((await api("discussion?id=1")).discussion.reply_count, 4);
  assert.equal((await change("reopen", moderator)).status, "open");
  await reply(writer, 201);
  const after = (await api("discussions?preview=1&title=연습장&limit=1")).discussions[0];
  assert.deepEqual(after.posts.map(p => p.number), [5, 6, 8]);
  assert.equal(after.reply_count, 5);
  assert.equal(after.last_is_admin, false);
  const own = await api("discussions", writer, "POST", {pageTitle: "연습장", title: "새 토론", body: "원글"}, 201);
  await api("discussion", admin, "PATCH", {id: own.id, action: "pause"});
  await api("discussions?id=" + own.id, writer, "DELETE", undefined, 403);
  await api("discussions?id=" + own.id, admin, "DELETE");
  assert.deepEqual(await filtered("paused"), []);
  await api("discussion?id=" + own.id, {}, "GET", undefined, 404);

  // The public feed has an explicit five-column contract, even on single-item
  // reads, or when a non-admin requests additional fields.
  await api("page/protection", admin, "PUT", {title: "연습장", level: "admin"});
  const proposal = {title: "연습장", content: "비공개 본문", summary: "비공개 사유", consent: true};
  const {id} = await api("edit-request", {}, "POST", proposal, 201);
  db.exec(`INSERT INTO edit_requests (id,page_title,requester,proposed_content,summary,base_updated_at,status,created_at,reviewed_by,reviewed_at)
    VALUES (2,'다른 문서','작성자','비공개 본문','비공개 사유','2026-01-01','accepted','2026-01-03','담당자','2026-01-04'),
           (3,'연습장','작성자','비공개 본문','비공개 사유','2026-01-01','rejected','2026-01-02','담당자','2026-01-03')`);
  const feed = "discussion-requests?";
  for (const actor of [{}, writer, reader]) {
    const data = await api(feed + "include=content&isAdmin=1", actor);
    assert.equal(data.isAdmin, false);
    assert.equal(data.total, 3);
    for (const row of data.requests) {
      assert.deepEqual(Object.keys(row).sort(), ["created_at", "id", "page_title", "reviewed_at", "status"]);
    }
    const byId = await api(feed + "id=" + id, actor);
    assert.deepEqual(byId.requests, [data.requests[0]]);
    assert.doesNotMatch(JSON.stringify(data), /비공개|192\.0\.2|작성자|담당자/);
    await api("edit-requests", actor, "GET", undefined, 403);
    await api("edit-request", actor, "PATCH", {id, action: "reject"}, 403);
  }
  const requestIds = async query => (await api(feed + query)).requests.map(r => r.id);
  assert.deepEqual(await requestIds("status=pending"), [id]);
  assert.deepEqual(await requestIds("status=accepted"), [2]);
  assert.deepEqual(await requestIds("status=rejected"), [3]);
  assert.deepEqual(await requestIds("title=연습장&sort=oldest"), [3, id]);
  assert.deepEqual(await requestIds("sort=oldest&limit=1&offset=1"), [2]);
  assert.deepEqual(await requestIds("id=123456"), []);
  await api(feed + "id=0", {}, "GET", undefined, 400);
  const adminList = await api(feed + "status=pending", moderator);
  assert.equal(adminList.requests[0].requester, "IP 192.0.2.123");
  assert.equal("proposed_content" in adminList.requests[0], false);
  const privateFeed = await api(feed + "id=" + id, moderator);
  assert.equal(privateFeed.isAdmin, true);
  assert.equal(privateFeed.requests[0].requester, "IP 192.0.2.123");
  assert.equal(privateFeed.requests[0].proposed_content, proposal.content);
  assert.equal((await api("edit-requests", admin)).requests[0].summary, proposal.summary);
  await api("edit-request", moderator, "PATCH", {id, action: "reject"});
  assert.deepEqual(await requestIds("status=pending"), []);
  assert.equal((await api(feed + "id=" + id)).requests[0].status, "rejected");
  console.log("Discussion migration, moderation, previews and public request privacy passed.");
}

test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
