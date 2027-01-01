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
  async function api(path, headers = {}, method = "GET", body, expected = 200, signal) {
    const req = new Request("https://wiki.example/api/" + path, {
      method, signal, body: body && JSON.stringify(body),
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
  assert.equal(detail.nextOffset, null);
  assert.ok([...first.posts, ...detail.posts].every(p => p.status_event === "" && p.event_type === "" &&
    p.is_hidden === 0 && p.is_pinned === 0));
  assert.deepEqual((await api("discussion?id=2")).posts, []); // A legacy closed thread has no invented history.

  const change = (action, actor, status = 200) => api("discussion", actor, "PATCH", {id: 1, action}, status);
  const reply = (actor, status) => api("discussion/reply", actor, "POST", {id: 1, body: "새 답글"}, status);
  const filtered = async status => (await api("discussions?status=" + status)).discussions.map(row => row.id);
  await api("discussion/post", {}, "PATCH", {id: 1, body:"수정"}, 401);
  await api("discussion/post", {}, "PATCH", {id: 1, action:"pin"}, 401);
  await api("discussion/post?id=1", {}, "DELETE", undefined, 401);
  await change("pause", {}, 401);
  await change("pause", writer, 403);
  await change("pause", reader, 403);
  await change("close", reader, 403);
  assert.equal((await change("reopen", writer)).eventId, null);
  assert.deepEqual(await api("discussion?id=1"), detail);

  // A failed event insert must also roll back the state and activity time.
  db.exec(`CREATE TRIGGER reject_event BEFORE INSERT ON discussion_posts WHEN NEW.status_event <> ''
    BEGIN SELECT RAISE(ABORT, 'simulated event insert failure'); END`);
  await change("pause", moderator, 500);
  db.exec("DROP TRIGGER reject_event");
  assert.deepEqual(await api("discussion?id=1"), detail);

  // Passive reads authenticate but never count as user activity.
  db.exec(`CREATE TRIGGER no_passive_refresh BEFORE UPDATE OF expires_at ON sessions
    BEGIN SELECT RAISE(ABORT, 'passive update extended session'); END`);
  await api("discussion?id=1&live=1", writer);
  await api("discussions?rail=1", writer);
  await api("recent?rail=1", writer);
  await api("render?live=1", writer, "POST", {content:"a".repeat(200001)}, 413);
  assert.ok(detail.liveVersion);
  const watch = (id, version, signal) => api("discussion?id=" + id + "&watch=" + encodeURIComponent(version),
    writer, "GET", undefined, 200, signal);
  const other = new AbortController();
  const another = watch(2, (await api("discussion?id=2&live=1")).liveVersion, other.signal);
  const pending = [watch(1, detail.liveVersion), watch(1, detail.liveVersion)];
  await new Promise(resolve => setImmediate(resolve));
  db.exec("DROP TRIGGER no_passive_refresh");

  const pause = await change("pause", moderator);
  assert.deepEqual(await Promise.all(pending), [{changed:true}, {changed:true}]);
  assert.deepEqual(await watch(1, detail.liveVersion), {changed:true}); // Also before subscribing.
  other.abort();
  assert.deepEqual(await another, {changed:false});
  assert.equal(pause.status, "paused");
  assert.ok(Number.isSafeInteger(pause.eventId) && pause.eventId > 0);
  const paused = await api("discussion?id=1");
  assert.notEqual(paused.liveVersion, detail.liveVersion);
  const event = paused.posts.at(-1);
  assert.deepEqual([event.id, event.number, event.status_event, event.author, event.is_admin, event.body],
    [pause.eventId, 8, "pause", "담당자", true, "스레드 상태를 pause로 변경"]);
  assert.equal(paused.discussion.reply_count, 4);
  assert.equal(paused.discussion.last_post_at, event.created_at);
  assert.equal(paused.discussion.updated_at, event.created_at);
  const latest = (await api("discussions?preview=1&title=연습장")).discussions[0];
  assert.deepEqual([latest.last_author, latest.last_is_admin, latest.last_post_at], ["담당자", true, event.created_at]);
  assert.deepEqual(latest.posts.map(p => [p.number, p.status_event]), [[5, ""], [6, ""], [8, "pause"]]);
  assert.equal(latest.posts[2].id, pause.eventId);
  assert.equal((await change("pause", admin)).eventId, null);
  assert.deepEqual(await api("discussion?id=1"), paused);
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
  const close = await api("discussion", admin, "PATCH", {id:1, action:"close", body:"위조", status_event:"pause"});
  assert.equal(close.status, "closed");
  assert.equal((await change("close", writer)).eventId, null);
  assert.deepEqual(await filtered("paused"), []);
  await reply(writer, 409);
  const open = await change("reopen", writer);
  assert.equal(open.status, "open");
  const reopened = await api("discussion?id=1");
  assert.deepEqual(reopened.posts.slice(-2).map(p => [p.number, p.id, p.author, p.status_event, p.body]), [
    [9, close.eventId, "위키 관리자", "close", "스레드 상태를 close로 변경"],
    [10, open.eventId, "작성자", "open", "스레드 상태를 open으로 변경"]
  ]);
  for (const actor of [writer, moderator, admin]) {
    await api("discussion/post", actor, "PATCH", {id: open.eventId, body:"변조"}, 403);
    await api("discussion/post?id=" + open.eventId, actor, "DELETE", undefined, 403);
  }
  assert.deepEqual(await api("discussion?id=1"), reopened);
  // A move after permission checks must not publish a reply on a different page.
  beforeBatch = () => db.exec("UPDATE discussions SET page_title = '이동함' WHERE id = 1");
  await reply(writer, 409);
  db.exec("UPDATE discussions SET page_title = '연습장' WHERE id = 1");
  assert.deepEqual(await api("discussion?id=1"), reopened);
  // Inject a pause after the initial read. No reply or counter may slip through.
  beforeBatch = () => db.exec("UPDATE discussions SET is_paused = 1, status = 'closed' WHERE id = 1");
  await reply(writer, 409);
  assert.equal((await api("discussion?id=1")).discussion.reply_count, 4);
  assert.equal((await change("reopen", moderator)).status, "open");
  const normal = await api("discussion/reply", writer, "POST", {
    id:1, body:"스레드 상태를 close로 변경", status_event:"close"
  }, 201);
  const after = (await api("discussions?preview=1&title=연습장&limit=1")).discussions[0];
  assert.deepEqual(after.posts.map(p => [p.number, p.status_event]), [[10, "open"], [11, "open"], [12, ""]]);
  assert.equal(after.reply_count, 5);
  assert.equal(after.last_is_admin, false);
  await api("discussion/post", writer, "PATCH", {id:normal.id, body:"수정", status_event:"pause"});
  assert.equal((await api("discussion?id=1")).posts.at(-1).status_event, "");
  await api("discussion/post?id=" + normal.id, writer, "DELETE");
  const fallback = (await api("discussions?preview=1&title=연습장&limit=1")).discussions[0];
  assert.deepEqual([fallback.reply_count, fallback.last_author, fallback.last_post_at], [4, "담당자", after.posts[1].created_at]);
  assert.deepEqual(fallback.posts.map(p => p.number), [9, 10, 11]);
  const own = await api("discussions", writer, "POST", {pageTitle: "연습장", title: "새 토론", body: "원글"}, 201);
  // Another administrator paused the thread after the writer's initial read.
  beforeBatch = () => {
    db.prepare("UPDATE discussions SET is_paused = 1, status = 'closed' WHERE id = ?").run(own.id);
    db.prepare(`INSERT INTO discussion_posts (discussion_id,body,author,created_at,status_event)
      VALUES (?,'스레드 상태를 pause로 변경','담당자','2026-05-01','pause')`).run(own.id);
  };
  await api("discussion", writer, "PATCH", {id:own.id, action:"close"}, 409);
  const raced = await api("discussion?id=" + own.id);
  assert.equal(raced.discussion.status, "paused");
  assert.equal(raced.discussion.reply_count, 0);
  assert.deepEqual(raced.posts.map(p => p.status_event), ["pause"]);
  await api("discussions?id=" + own.id, writer, "DELETE", undefined, 403);
  const deleting = watch(own.id, raced.liveVersion);
  await new Promise(resolve => setImmediate(resolve));
  await api("discussions?id=" + own.id, admin, "DELETE");
  assert.deepEqual(await deleting, {changed:true});
  assert.deepEqual(await filtered("paused"), []);
  await api("discussion?id=" + own.id, {}, "GET", undefined, 404);

  await testLongThread(api, writer, moderator);
  await testModeration(api, writer, moderator, await signIn("댓글회원"));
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
  console.log("Discussion migration, status, rename, move, moderation, redaction, pagination and request lifecycle passed.");
}

async function testModeration(api, writer, moderator, member) {
  const {id} = await api("discussions", writer, "POST", {pageTitle:"연습장", title:"다른 주제", body:"초기 본문"}, 201);
  const read = (actor = {}) => api("discussion?id=" + id, actor);
  const thread = (action, fields = {}, actor = writer, code = 200) =>
    api("discussion", actor, "PATCH", {id, action, ...fields}, code);
  const moderate = (post, action, actor = moderator, status = 200) =>
    api("discussion/post", actor, "PATCH", {id:post, action, body:"임의 문구"}, status);
  const preview = async (page, actor = {}) =>
    (await api("discussions?preview=1&title=" + page, actor)).discussions.find(d => d.id === id);
  const remove = (post, actor, status) =>
    api("discussion/post?id=" + post, actor, "DELETE", undefined, status);
  const latest = async (result, type, author) => {
    const {posts, discussion} = await read();
    const last = posts.at(-1);
    assert.ok(Number.isSafeInteger(result.eventId) && result.eventId > 0);
    assert.deepEqual([last.id, last.number, last.event_type, last.status_event, last.author],
      [result.eventId, posts.length + 1, type, "", author]);
    assert.equal(last.created_at, discussion.last_post_at);
    assert.equal(last.created_at, discussion.updated_at);
    assert.equal((await preview(discussion.page_title)).posts.at(-1).id, result.eventId);
    return last;
  };
  for (const title of ["", "가", "가".repeat(121), "첫줄\n다음줄", ["오류"]]) {
    await thread("rename", {title}, writer, 400);
  }
  await thread("rename", {title:"새 주제"}, member, 403);
  const originalVersion = (await read()).liveVersion;
  const renamed = await latest(await thread("rename", {title:"새 주제", body:"무시"}), "title", "작성자");
  assert.notEqual((await read()).liveVersion, originalVersion);
  assert.equal(renamed.body, "스레드 주제를 새 주제로 변경");
  assert.equal((await read()).discussion.body, "초기 본문");
  assert.equal((await thread("rename", {title:"새 주제"})).eventId, null);
  assert.equal((await thread("edit", {title:"새 주제", body:"수정된 본문"})).eventId, null);
  assert.equal((await read()).posts.length, 1);
  assert.equal((await latest(await thread("edit", {title:"제목 수정", body:"다시 수정"}), "title", "작성자")).body,
    "스레드 주제를 제목 수정으로 변경");
  assert.equal((await read()).discussion.body, "다시 수정");
  await thread("close");
  await thread("rename", {title:"닫힌 주제"}, writer, 403);
  await latest(await thread("rename", {title:"닫힌 주제"}, moderator), "title", "담당자");
  await thread("reopen");
  assert.equal((await read()).discussion.reply_count, 0);
  await moderate(renamed.id, "edit", moderator, 403);
  await remove(renamed.id, moderator, 403);
  await moderate(renamed.id, "hide", moderator, 403);

  // Moving must neither disclose a private title nor copy its thread to a public page.
  db.exec(`INSERT INTO pages VALUES ('다음 문서', '대상', '2026-01-01', '2026-01-01'),
    ('권한 문서', '비공개', '2026-01-01', '2026-01-01')`);
  const restrict = title => db.prepare("INSERT INTO wiki_acl VALUES('document',?,'read',?,1,'[]')")
    .run(title, JSON.stringify([{condition:"everyone", action:"deny"}]));
  restrict("권한 문서");
  const move = (pageTitle, status = 200, actor = moderator) => thread("move", {pageTitle}, actor, status);
  await move("다음 문서", 403, writer);
  await move("없는 문서", 404);
  await move("권한 문서", 403);
  await move("잘못된\n문서", 400);
  await move("", 400);
  const moved = await latest(await move("다음 문서"), "move", "담당자");
  assert.equal(moved.body, "스레드를 다음 문서 문서로 이동");
  assert.equal(await preview("연습장"), undefined);
  assert.equal((await move("다음 문서")).eventId, null);
  const publicVersion = (await read()).liveVersion;
  restrict("다음 문서");
  await api("discussion?id=" + id + "&watch=" + publicVersion, writer, "GET", undefined, 403);
  await move("연습장", 403);
  await api("discussion?id=" + id, writer, "GET", undefined, 403);
  db.exec("DELETE FROM wiki_acl WHERE target = '다음 문서'");
  await move("연습장");
  restrict("다음 문서");
  assert.doesNotMatch(JSON.stringify([await read(), await preview("연습장")]), /다음 문서|권한 문서/);

  const secret = "숨김대상본문";
  const add = async (actor, body) => (await api("discussion/reply", actor, "POST",
    {id, body, event_type:"pin", is_hidden:1, is_pinned:1}, 201)).id;
  const other = await add(writer, "첫 답글");
  const post = await add(member, secret);
  const get = async (actor, target = post) => (await read(actor)).posts.find(row => row.id === target);
  const initial = await get();
  assert.deepEqual([initial.event_type, initial.is_hidden, initial.is_pinned], ["", 0, 0]);
  for (const action of ["pin", "unpin", "hide", "restore"]) {
    await moderate(post, action, {}, 401);
    await moderate(post, action, member, 403);
    await moderate(post, action, writer, 403);
  }
  await moderate(post, "bogus", moderator, 400);
  await latest(await moderate(other, "pin"), "pin", "담당자");
  const pin = await latest(await moderate(post, "pin"), "pin", "담당자");
  assert.ok(pin.body.includes("#" + initial.number));
  assert.equal((await get({}, other)).is_pinned, 0);
  assert.equal((await get()).is_pinned, 1);
  assert.equal((await moderate(post, "pin")).eventId, null);
  await latest(await moderate(post, "unpin"), "unpin", "담당자");
  assert.equal((await get()).is_pinned, 0);
  await moderate(post, "pin");
  const beforeHide = (await read()).liveVersion;
  const hide = await latest(await moderate(post, "hide"), "hide", "담당자");
  assert.ok(hide.body.includes("#" + initial.number));
  assert.deepEqual(await api("discussion?id=" + id + "&watch=" + beforeHide), {changed:true});
  const afterHide = (await read()).liveVersion;
  assert.equal((await moderate(post, "hide")).eventId, null);
  assert.equal((await read()).liveVersion, afterHide);
  for (const actor of [{}, member, writer]) {
    const row = await get(actor);
    assert.deepEqual([row.body, row.author, row.is_admin, row.is_hidden, row.is_pinned], ["", "", false, 1, 0]);
    assert.doesNotMatch(JSON.stringify(await read(actor)), /숨김대상본문|댓글회원/);
  }
  for (const actor of [{}, member, moderator]) {
    const card = await preview("연습장", actor);
    assert.doesNotMatch(JSON.stringify(card), /숨김대상본문|댓글회원/);
    assert.equal(card.reply_count, 2);
    assert.equal((await api("discussions?author=댓글회원", actor)).total, 0);
  }
  assert.equal((await get(moderator)).body, secret);
  assert.equal((await get(moderator)).author, "댓글회원");
  await moderate(post, "pin", moderator, 409);
  for (const actor of [member, moderator]) {
    await moderate(post, "edit", actor, 403);
    await remove(post, actor, 403);
  }
  await latest(await moderate(post, "restore"), "restore", "담당자");
  assert.deepEqual(await get(), initial);
  assert.equal((await api("discussions?author=댓글회원")).total, 1);
  await moderate(post, "pin");
  await remove(post, member, 200);
  assert.equal((await get()).is_pinned, 0);
  assert.equal((await get(moderator)).body, "");
  assert.equal((await read()).discussion.reply_count, 1);
  await moderate(post, "restore", moderator, 404);
}

async function testLongThread(api, writer, moderator) {
  const {id} = await api("discussions", writer, "POST", {pageTitle:"연습장", title:"긴 토론", body:"원글"}, 201);
  const path = "discussion?id=" + id;
  db.prepare(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n < 500)
    INSERT INTO discussion_posts (discussion_id,body,author,created_at,is_deleted)
    SELECT ?, '댓글 ' || n, '작성자', '2026-01-01', n = 12 FROM seq`).run(id);
  db.prepare("UPDATE discussions SET reply_count = 499 WHERE id = ?").run(id);
  const full = await api(path);
  assert.equal(full.posts.length, 500);
  assert.equal(full.posts.at(-1).number, 501);
  assert.equal(full.nextOffset, null);
  const closed = await api("discussion", writer, "PATCH", {id, action:"close"});
  const first = await api(path);
  assert.deepEqual(first.posts, full.posts);
  assert.equal(first.nextOffset, 500);
  const reopened = await api("discussion", moderator, "PATCH", {id, action:"reopen"});
  const reply = await api("discussion/reply", writer, "POST", {id, body:"새 댓글"}, 201);
  const tail = await api(path + "&offset=" + first.nextOffset);
  assert.equal(tail.nextOffset, null);
  assert.equal(tail.discussion.reply_count, 500);
  assert.deepEqual(tail.posts.map(p => [p.number, p.id, p.status_event]), [
    [502, closed.eventId, "close"], [503, reopened.eventId, "open"], [504, reply.id, ""]
  ]);
  const preview = (await api("discussions?preview=1&title=연습장&q=긴")).discussions[0];
  assert.deepEqual(preview.posts.map(p => p.number), [502, 503, 504]);
  await api(path + "&offset=-1", {}, "GET", undefined, 400);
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
