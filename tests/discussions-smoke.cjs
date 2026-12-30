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
  CREATE TABLE edit_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL, requester TEXT NOT NULL,
    proposed_content TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', base_updated_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
    created_at TEXT NOT NULL, reviewed_by TEXT NOT NULL DEFAULT '', reviewed_at TEXT NOT NULL DEFAULT ''
  );
  INSERT INTO edit_requests VALUES
    (2,'다른 문서','작성자','비공개 본문','비공개 사유','2026-01-01','accepted','2026-01-03','담당자','2026-01-04'),
    (3,'연습장','작성자','비공개 본문','비공개 사유','2026-01-01','rejected','2026-01-02','담당자','2026-01-03');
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
    // A guest must pass the regional ACL before a paused discussion can return 409.
    if (path === "discussion/reply" && !req.headers.has("Cookie")) {
      Object.defineProperty(req, "cf", {value: {country: "KR"}});
    }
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

  await testEditRequests(api, {admin, writer, moderator, reader});
  // Legacy discussions can still reference an alias of a now-private document.
  db.exec("INSERT INTO page_aliases(alias,title,created_at) VALUES('옛 제목','숨긴 문서','2026-01-01')");
  db.prepare("INSERT INTO wiki_acl VALUES('document','숨긴 문서','read',?,1,'[]')")
    .run(JSON.stringify([{condition:"everyone",action:"deny"}]));
  const topic = db.prepare(`INSERT INTO discussions(page_title,title,body,author,created_at,updated_at,last_post_at)
    VALUES(?,?,'원글','작성자','2099-01-01','2099-01-01','2099-01-01')`);
  for (let i = 1; i <= 7; i++) topic.run("연습장", "공개" + i);
  topic.run("옛 제목", "별칭 비공개");
  topic.run("숨긴 문서", "비공개");
  const rail = (await api("discussions?rail=1&limit=20")).discussions;
  assert.deepEqual(rail.map(row => row.title), ["공개7", "공개6", "공개5", "공개4", "공개3", "공개2"]);
  assert.ok(rail.every(row => !("body" in row || "author" in row || "posts" in row)));
  assert.equal((await api("discussions?rail=1&limit=1", admin)).discussions[0].title, "비공개");
  console.log("Discussion migration, moderation, previews, request privacy, lifecycle and conflicts passed.");
}

async function testEditRequests(api, {admin, writer, moderator, reader}) {
  // Interleave another page so the history numbers cannot be mistaken for row IDs.
  db.exec(`
    INSERT INTO revisions (title, content, created_at) VALUES
      ('연습장','초안','2025-12-01'), ('다른 문서','별개','2025-12-01'),
      ('연습장','원문','2026-01-01'), ('다른 문서','별개 수정','2026-01-01');
  `);
  // Legacy and default-private proposals retain the five-column public contract.
  await api("page/protection", admin, "PUT", {title: "연습장", level: "admin"});
  const proposal = {title: "연습장", content: "비공개 본문", summary: "비공개 사유", consent: true};
  const {id, key} = await api("edit-request", {}, "POST", proposal, 201);
  const feed = "discussion-requests?";
  const requestDetail = async (id, actor = {}) => (await api(feed + "id=" + id, actor)).requests[0];
  const patch = (actor, id, action, fields = {}, status = 200) =>
    api("edit-request", actor, "PATCH", {id, action, ...fields}, status);
  const privateFields = ["created_at", "id", "page_title", "reviewed_at", "status"];
  for (const actor of [{}, writer, reader]) {
    const data = await api(feed + "include=content&isAdmin=1", actor);
    assert.equal(data.isAdmin, false);
    assert.equal(data.total, 3);
    for (const row of data.requests) {
      assert.deepEqual(Object.keys(row).sort(), privateFields);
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
  assert.deepEqual(Object.keys(await requestDetail(3, writer)).sort(), privateFields);
  assert.equal((await requestDetail(3, moderator)).published, false);
  await patch(writer, 3, "reopen", {}, 403);
  const ownerKey = value => ({"X-AonWiki-Request-Key": value});
  assert.ok(key);
  const ownedPrivate = await requestDetail(id, ownerKey(key));
  assert.equal(ownedPrivate.published, false);
  assert.equal(ownedPrivate.canEdit, true);
  assert.equal(ownedPrivate.proposed_content, proposal.content);
  assert.doesNotMatch(JSON.stringify([ownedPrivate, privateFeed]), /owner_hash|"key"/);
  assert.ok(!JSON.stringify([ownedPrivate, privateFeed]).includes(key));
  await api("edit-request", moderator, "PATCH", {id, action: "reject"});
  assert.deepEqual(await requestIds("status=pending"), []);
  assert.equal((await api(feed + "id=" + id)).requests[0].status, "rejected");

  // Sharing requires a Boolean opt-in on creation, never an incidental edit flag.
  const personal = await api("edit-request", writer, "POST", {...proposal, publish: "false"}, 201);
  await patch(writer, personal.id, "edit", {...proposal, content: "비공개 수정", publish: true});
  assert.equal((await requestDetail(personal.id, writer)).proposed_content, "비공개 수정");
  assert.deepEqual(Object.keys(await requestDetail(personal.id, reader)).sort(), privateFields);
  await patch(writer, personal.id, "reject");

  const publish = {title: "연습장", content: "원문 추가", summary: "공개 제안", consent: true, publish: true};
  const signed = await api("edit-request", writer, "POST", publish, 201);
  assert.equal(signed.key, null);
  const guest = await api("edit-request", {}, "POST", publish, 201);
  assert.ok(guest.key && guest.key !== key);
  const guestOwner = ownerKey(guest.key);
  assert.deepEqual(Object.keys(await requestDetail(id, guestOwner)).sort(), privateFields);
  const pending = await api(feed + "status=pending&include=content");
  assert.equal(pending.total, 2);
  for (const row of pending.requests) {
    assert.equal(row.requester, row.id === signed.id ? "작성자" : "비로그인 사용자");
    assert.equal(row.delta, 3);
    assert.deepEqual(Object.keys(row).sort(), [...privateFields, "requester", "delta", "edited_at"].sort());
  }
  const viewer = await requestDetail(guest.id);
  assert.equal(viewer.published, true);
  assert.equal(viewer.requester, "비로그인 사용자");
  assert.equal(viewer.base_content, "원문");
  assert.equal(viewer.proposed_content, publish.content);
  assert.equal(viewer.summary, publish.summary);
  for (const field of ["canEdit", "canClose", "canAccept", "canReopen"]) {
    assert.equal(viewer[field], false, field);
  }
  const owner = await requestDetail(guest.id, {...guestOwner, "CF-Connecting-IP": "192.0.2.55"});
  assert.equal(owner.canEdit, true);
  assert.equal(owner.canClose, true);
  assert.equal(owner.canAccept, false);
  assert.equal((await requestDetail(guest.id, ownerKey(key))).canEdit, false);
  const visible = JSON.stringify([pending, viewer, owner]);
  assert.doesNotMatch(visible, /owner_hash|"key"|192\.0\.2\./);
  assert.ok(!visible.includes(guest.key));
  const edits = {content: "원문 수정본", summary: "요약 수정", consent: true, version: 1};
  for (const actor of [{}, ownerKey(key), writer, moderator]) {
    await patch(actor, guest.id, "edit", edits, 403);
  }
  await patch(guestOwner, guest.id, "accept", {}, 403);
  await patch(guestOwner, guest.id, "edit", edits);
  assert.equal((await requestDetail(guest.id)).version, 2);
  await patch(guestOwner, guest.id, "reject", {reason: "재검토", version: 2});
  const closed = await requestDetail(guest.id, guestOwner);
  assert.equal(closed.status, "rejected");
  assert.equal(closed.reviewed_by, "비로그인 사용자");
  assert.equal(closed.close_reason, "재검토");
  assert.equal(closed.canReopen, true);
  await patch({}, guest.id, "reopen", {}, 403);
  await patch(guestOwner, guest.id, "reopen", {version: 3});
  const reopened = await requestDetail(guest.id);
  assert.equal(reopened.status, "pending");
  assert.deepEqual([reopened.reviewed_by, reopened.reviewed_at, reopened.close_reason], ["", "", ""]);
  await patch(moderator, guest.id, "reject", {reason: "관리자 검토", version: 4});
  assert.equal((await requestDetail(guest.id, guestOwner)).canReopen, false);
  await patch(guestOwner, guest.id, "reopen", {}, 403);
  await patch(moderator, guest.id, "reopen", {version: 5});

  const authored = await requestDetail(signed.id, writer);
  assert.equal(authored.canEdit, true);
  assert.equal(authored.canClose, true);
  assert.equal(authored.canAccept, false);
  assert.deepEqual(authored.base, {id: 3, rev_no: 2});
  assert.equal(authored.accepted, null);
  for (const actor of [reader, guestOwner]) {
    await patch(actor, signed.id, "edit", edits, 403);
    await patch(actor, signed.id, "reject", {}, 403);
    await patch(actor, signed.id, "accept", {}, 403);
  }
  await patch(writer, signed.id, "accept", {}, 403);
  await patch(writer, signed.id, "edit", {...edits, consent: false}, 400);
  await patch(writer, signed.id, "edit", edits);
  await patch(writer, signed.id, "edit", edits, 409);
  await patch(moderator, signed.id, "accept", {version: 1}, 409);
  const revised = await requestDetail(signed.id, moderator);
  assert.equal(revised.canAccept, true);
  assert.equal(revised.canEdit, false);
  assert.equal(revised.version, 2);
  assert.ok(revised.edited_at);
  assert.equal(revised.proposed_content, edits.content);
  assert.equal(revised.summary, edits.summary);
  assert.equal(revised.delta, 4);
  const approved = await patch(moderator, signed.id, "accept", {version: revised.version});
  const result = await requestDetail(signed.id);
  assert.equal(result.status, "accepted");
  assert.equal(result.reviewed_by, "담당자");
  assert.equal(result.reviewed_at, approved.updated_at);
  assert.deepEqual(result.base, authored.base);
  assert.deepEqual(result.accepted, {id: 6, rev_no: 4});
  const history = async () => (await api("history?title=연습장&include=content")).revisions;
  const saved = await history();
  assert.equal(saved[0].id, result.accepted.id);
  assert.equal(saved[0].content, edits.content);
  assert.equal(saved[0].previous_id, saved[1].id);
  assert.equal(saved[1].acl_change.permission, "edit");
  assert.equal(saved[1].previous_id, result.base.id);
  assert.equal(saved[1].content, result.base_content);
  await patch(moderator, signed.id, "accept", {}, 404);

  // A different proposal still points at the old page even with its latest version.
  const stale = await requestDetail(guest.id, moderator);
  assert.equal(stale.stale, true);
  assert.equal(stale.canAccept, false);
  assert.equal(stale.base_content, "원문");
  await patch(moderator, guest.id, "accept", {version: stale.version}, 409);
  await patch(guestOwner, guest.id, "edit", {...edits, version: stale.version}, 409);
  await api("edit-request", writer, "POST", {...publish, baseUpdatedAt: stale.base_updated_at}, 409);
  await patch(guestOwner, guest.id, "edit", {...publish, version: stale.version, baseUpdatedAt: approved.updated_at});
  const current = await requestDetail(guest.id, moderator);
  assert.equal(current.stale, false);
  assert.deepEqual(current.base, result.accepted);
  assert.equal(current.base_content, edits.content);
  // Simulate a revision of the proposal after review but before the approval batch.
  beforeBatch = () => db.prepare("UPDATE edit_requests SET version = version + 1 WHERE id = ?").run(guest.id);
  await patch(moderator, guest.id, "accept", {version: current.version}, 409);
  const concurrent = await requestDetail(guest.id);
  assert.equal(concurrent.version, current.version + 1);
  assert.equal(concurrent.status, "pending");
  // A legacy approval can link to the public revision without revealing private fields.
  db.prepare("UPDATE edit_requests SET published = 0, owner_hash = '' WHERE id = ?").run(signed.id);
  const legacy = await requestDetail(signed.id, reader);
  assert.deepEqual(legacy.accepted, result.accepted);
  assert.equal(legacy.base.id, authored.base.id);
  for (const field of ["requester", "summary", "proposed_content", "base_content"]) assert.ok(!(field in legacy));
  assert.deepEqual(await history(), saved);
  assert.equal(db.prepare("SELECT content FROM pages WHERE title = '연습장'").get().content, edits.content);
}

test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
