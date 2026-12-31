const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// Exercise the real Worker routes with isolated, transactional D1-style storage.
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
function prepare(sql, params = []) {
  const statement = db.prepare(sql);
  return {
    bind(...args) { return prepare(sql, args); },
    async first() { return statement.get(...params) || null; },
    async all() { return { results: statement.all(...params) }; },
    async run() {
      const { changes, lastInsertRowid } = statement.run(...params);
      return { success: true, meta: { changes, last_row_id: lastInsertRowid } };
    }
  };
}
async function batch(statements) {
  db.exec("BEGIN");
  try {
    const results = [];
    for (const stmt of statements) results.push(await stmt.run());
    db.exec("COMMIT");
    return results;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

async function test() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: { prepare, batch }, ADMIN_TOKEN: "local-only",
    ASSETS: {
      fetch: async req => {
        const file = new URL(req.url).pathname.slice(1);
        assert.ok(["index.html", "aonwiki-mark.svg"].includes(file));
        return new Response(readFileSync(file), { headers: { "Content-Type": file.endsWith(".svg") ? "image/svg+xml" : "text/html" } });
      }
    }
  };
  const admin = { "X-AonWiki-Admin-Token": env.ADMIN_TOKEN };
  async function requestApi(path, method = "GET", body, headers, status = 200) {
    const req = new Request("https://wiki.example/api/" + path, {
      method,
      headers: { "X-AonWiki-Request": "1", "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.55", ...headers },
      body: body && JSON.stringify(body)
    });
    const res = await worker.fetch(req, env);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + (data.error || ""));
    return { data, cookie: res.headers.get("set-cookie")?.split(";")[0] };
  }
  const api = async (...args) => (await requestApi(...args)).data;
  const title = "문서 역사 확인", query = "?title=" + encodeURIComponent(title);
  const save = (content, createOnly, headers = admin, extra = {}, status = 200) => api(
    "page", "PUT", { title, content, createOnly, consent: true, ...extra }, headers, status
  );
  const remove = (headers = admin, status = 200, body) => api("page" + query, "DELETE", body, headers, status);
  const restore = (id, headers = admin, status = 200) => api("revision/restore", "POST", { id, title }, headers, status);
  const history = (headers, params = "") => api("history" + query + params, "GET", undefined, headers);

  const icon = await worker.fetch(new Request("https://wiki.example/favicon.ico"), env);
  assert.equal(icon.status, 302);
  assert.equal(icon.headers.get("Location"), "https://wiki.example/aonwiki-mark.svg?v=20261229-book-v2");
  const logo = await worker.fetch(new Request(icon.headers.get("Location")), env);
  assert.match(logo.headers.get("Content-Type"), /^image\/svg\+xml/);
  assert.equal(await logo.text(), readFileSync("aonwiki-mark.svg", "utf8"));

  assert.equal((await api("page" + query)).deleted, false);
  await save("첫 본문", true);
  const firstRead = await api("render" + query);
  const firstPreview = await api("render", "POST", { title, content: "첫 본문" });
  assert.match(firstRead.html, /첫 본문/);
  assert.equal(firstPreview.html, firstRead.html);
  const content = "== 두 번째 ==\n[[분류:본문]]\n" + "내용".repeat(3200);
  await save(content, false);
  await api("page/protection", "PUT", { title, level: "admin" }, admin);
  await api("page/official", "PUT", { title, official: true }, admin);
  const reader = await api("render" + query, "GET", undefined, admin);
  assert.equal(reader.page.official, true);
  assert.equal(reader.page.canEdit, true);
  assert.equal((await api("render" + query)).page.canEdit, false, "cached responses must not share permissions");
  const preview = await api("render", "POST", { title, content });
  assert.deepEqual(preview.metadata.categories, ["본문"]);
  assert.deepEqual(preview.metadata, reader.metadata);
  assert.deepEqual(preview.clientRender, reader.clientRender);
  const [protection, second, first] = (await history()).revisions;
  assert.equal(protection.acl_change.permission, "edit");
  assert.equal(protection.previous_id, second.id);
  assert.equal(protection.delta, 0);
  await remove({}, 403);
  await remove({}, 403, { reason: "권한 없음" });
  await remove(admin, 400, { reason: 1 });
  await remove(admin, 400, { reason: "가".repeat(201) });
  await api("page?title=대문", "DELETE", undefined, admin, 400);
  await remove();
  await remove(admin, 404);

  const deleted = await history(admin);
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.canRestore, true);
  assert.equal(deleted.total, 4);
  const [marker, ...earlier] = deleted.revisions;
  assert.deepEqual(earlier, [protection, second, first]);
  assert.equal(marker.is_deleted, 1);
  assert.equal(marker.summary, "문서 삭제");
  assert.equal(marker.previous_id, protection.id);
  assert.equal(marker.delta, -content.length);
  assert.equal((await history({}, "&limit=1&offset=2")).deleted, true);
  assert.equal((await history()).canRestore, false);
  assert.equal((await api("revision" + query + "&id=" + first.id)).revision.content, "첫 본문");
  assert.equal((await api("revision" + query + "&id=" + second.id)).revision.content, content);
  assert.equal((await api("revision" + query + "&id=" + marker.id)).revision.is_deleted, 1);
  const feed = (await api("recent?details=1&type=delete")).changes;
  assert.deepEqual(feed.map(x => [x.id, x.change_type]), [[marker.id, "delete"]]);
  for (const path of ["render", "page"]) {
    const data = await api(path + query);
    assert.equal(data.page, null);
    assert.equal(data.deleted, true);
  }
  const ssr = await worker.fetch(new Request("https://wiki.example/w/" + encodeURIComponent(title)), env);
  assert.equal(ssr.status, 404);
  const html = await ssr.text();
  assert.match(html, /"deleted":true/);
  assert.match(html, /id="message"[^>]*>해당 문서를 찾을 수 없습니다\.<\/div>/);
  assert.doesNotMatch(html, /두 번째 ==/);
  await restore(marker.id, admin, 400);
  await restore(second.id, {}, 401);
  await save("권한 없음", true, {}, { originalTitle: "다른 제목" }, 403);
  await save("다른 문서", true, admin, { title: "다른 제목" });
  await save("이동", false, admin, { originalTitle: "다른 제목" }, 409);
  assert.equal((await history()).total, 4);
  await restore(first.id);
  const live = await api("page" + query);
  assert.equal(live.page.content, "첫 본문");
  assert.equal(live.page.protectionLevel, "admin");
  assert.equal(live.page.official, false);
  assert.equal((await history()).deleted, false);
  assert.equal((await history()).revisions[0].previous_id, marker.id);
  const reason = "'연습장' 문서와 중복";
  await remove(admin, 200, { reason: "  " + reason + "  " });
  const custom = (await history()).revisions[0];
  assert.equal(custom.is_deleted, 1);
  assert.equal(custom.summary, reason);
  assert.equal((await api("revision" + query + "&id=" + custom.id)).revision.summary, reason);
  assert.equal((await api("recent?details=1&type=delete")).changes[0].summary, reason);
  await save("", true, admin, { summary: "문서 삭제" });
  const recreated = await history();
  assert.equal(recreated.deleted, false);
  assert.equal(recreated.revisions[0].is_deleted, 0, "a summary cannot forge a deletion");
  assert.equal(recreated.total, 7);
  assert.equal((await api("recent?details=1&type=new")).changes[0].id, recreated.revisions[0].id);
  await restore(second.id);
  assert.equal((await api("page" + query)).page.content, content);
  assert.equal((await history()).total, 8);
  await save("중복 생성", true, admin, {}, 409);
  assert.equal((await history()).total, 8);

  // A failure after the marker is written must roll back the entire deletion.
  db.exec(`CREATE TRIGGER abort_delete BEFORE DELETE ON pages
    BEGIN SELECT RAISE(ABORT, 'simulated storage failure'); END;`);
  await remove(admin, 500);
  db.exec("DROP TRIGGER abort_delete");
  assert.equal((await api("page" + query)).page.content, content);
  assert.equal((await history()).total, 8);

  const moved = "새 이름";
  await save(content, false, admin, { title: moved, originalTitle: title });
  assert.equal((await api("page" + query)).page.title, moved);
  await api("page?title=" + moved, "DELETE", { reason: "   " }, admin);
  const archived = await api("history?title=" + moved);
  assert.equal(archived.deleted, true);
  assert.equal(archived.revisions[0].summary, "문서 삭제");
  assert.equal(archived.canEdit, false);
  assert.equal(archived.revisions.at(-1).id, first.id);
  assert.equal(archived.revisions[1].moved_from, title);
  assert.equal(archived.total, 10);
  await restore(first.id, admin, 404);
  await api("revision/restore", "POST", { title: moved, id: first.id }, admin);
  assert.equal((await api("page" + query)).page.content, "첫 본문");
  const edit = await api("edit-request", "POST", { title: moved, content: "승인한 문구", consent: true }, {}, 201);
  await api("edit-request", "PATCH", { id: edit.id, action: "accept" }, admin);
  assert.equal((await api("page" + query)).page.content, "승인한 문구");
  assert.equal((await api("history?title=" + moved)).total, 12);

  // Imported content lacking any previous revision still survives deletion.
  db.prepare("INSERT INTO pages VALUES (?, ?, '2020-01-01', '2020-03-01')").run("가져옴", "보존할 원본");
  await api("page?title=가져옴", "DELETE", undefined, admin);
  const imported = (await api("history?title=가져옴&include=content")).revisions;
  assert.deepEqual(imported.map(r => [r.is_deleted, r.content]), [[1, ""], [0, "보존할 원본"]]);
  assert.equal(imported[1].created_at, "2020-03-01");

  // Use actual Worker sessions to distinguish membership from ownership and admin rights.
  async function signIn(username) {
    const credentials = { username, password: "local-test-only" };
    await api("register", "POST", credentials, {}, 201);
    const { cookie } = await requestApi("login", "POST", credentials);
    assert.ok(cookie);
    const headers = { Cookie: cookie };
    const me = await api("me", "GET", undefined, headers);
    assert.equal(me.username, username);
    assert.equal(me.role, "user");
    assert.equal(me.isAdmin, false);
    assert.equal(me.blocked, false);
    return headers;
  }
  const writer = await signIn("원작성자");
  const member = await signIn("일반회원");
  const memberTitle = "회원 삭제 연습";
  const memberQuery = "?title=" + encodeURIComponent(memberTitle);
  const memberHistory = () => api("history" + memberQuery + "&include=content", "GET", undefined, member);
  const deleteAs = (headers, status = 200) => api("page" + memberQuery, "DELETE", { reason: "중복 문서 정리" }, headers, status);
  const protect = level => api("page/protection", "PUT", { title: memberTitle, level }, admin);
  await save("원본", true, writer, { title: memberTitle });
  await save("수정본", false, writer, { title: memberTitle });
  const originals = (await memberHistory()).revisions;
  assert.deepEqual(originals.map(r => [r.editor, r.content]), [["원작성자", "수정본"], ["원작성자", "원본"]]);
  await deleteAs({}, 403);
  for (const name of ["대문", "아온위키:대문"]) {
    await api("page?title=" + encodeURIComponent(name), "DELETE", undefined, member, 400);
  }
  await protect("admin");
  await deleteAs(member, 403);
  await protect("none");
  const block = await api("blocks", "POST", {
    targetType: "user", target: "일반회원", durationSeconds: 3600, reason: "권한 시험"
  }, admin);
  assert.equal((await api("me", "GET", undefined, member)).blocked, true);
  assert.equal((await api("me", "GET", undefined, writer)).blocked, false);
  assert.equal((await deleteAs(member, 403)).code, "BLOCKED");
  await api("blocks", "DELETE", { id: block.id, reason: "시험 종료" }, admin);
  assert.equal((await api("me", "GET", undefined, member)).blocked, false);
  const [unprotected, protectedEdit, ...unchanged] = (await memberHistory()).revisions;
  for (const change of [unprotected, protectedEdit]) {
    assert.equal(change.acl_change.permission, "edit");
    assert.equal(change.delta, 0);
  }
  assert.deepEqual(unchanged, originals);

  for (const level of ["none", "registered"]) {
    if (level === "registered") await protect(level);
    const beforeDelete = await memberHistory();
    await deleteAs(member);
    assert.equal((await api("page" + memberQuery)).page, null);
    const afterDelete = await memberHistory();
    assert.equal(afterDelete.deleted, true);
    assert.equal(afterDelete.canRestore, true);
    const [deletion, ...preserved] = afterDelete.revisions;
    assert.deepEqual(preserved, beforeDelete.revisions);
    assert.equal(deletion.is_deleted, 1);
    assert.equal(deletion.editor, "일반회원");
    assert.equal(deletion.summary, "중복 문서 정리");
    assert.equal(deletion.previous_id, preserved[0].id);
    await api("revision/restore", "POST", { title: memberTitle, id: originals[0].id }, member);
    const restored = (await api("page" + memberQuery)).page;
    assert.equal(restored.content, "수정본");
    assert.equal(restored.protectionLevel, level);
    const [restoration, ...afterRestore] = (await memberHistory()).revisions;
    assert.equal(restoration.editor, "일반회원");
    assert.deepEqual(afterRestore, afterDelete.revisions);
  }
  await testSpellingBot({ api, admin, writer, member });
  console.log("Deletion, history, restoration, protection, reader parity, favicon and spelling bot passed.");
}

async function testSpellingBot({ api, admin, writer, member }) {
  const title = "교정 기록 확인", bot = "맞춤법 봇";
  const query = "?title=" + encodeURIComponent(title);
  const revisions = async () => (await api("history" + query + "&include=content")).revisions;
  const page = async () => (await api("page" + query + "&revision=1")).page;
  const put = (content, extra = {}, headers = writer, status = 200) => api("page", "PUT", {
    title, content, summary: "직접 작성", consent: true, ...extra
  }, headers, status);
  const propose = content => api("edit-request", "POST", {
    title, content, summary: "제안 내용", consent: true
  }, member, 201);
  const review = (id, action, status = 200) => api("edit-request", "PATCH", { id, action }, admin, status);
  const pending = async () => (await api("edit-requests" + query, "GET", undefined, admin)).requests;

  async function verifyPair(result, source, corrected, editor, expectedTotal) {
    const history = await revisions();
    assert.equal(history.length, expectedTotal);
    const [automatic, human] = history;
    assert.deepEqual([human.editor, human.content], [editor, source]);
    assert.deepEqual([automatic.editor, automatic.content], [bot, corrected]);
    assert.match(automatic.summary, /맞춤법/);
    assert.equal(automatic.previous_id, human.id);
    assert.equal(automatic.delta, corrected.length - source.length);
    assert.ok(Number.isInteger(result.spellingBot.count) && result.spellingBot.count > 0);
    assert.equal(result.spellingBot.originalId, human.id);
    assert.equal(result.spellingBot.revisionId, automatic.id);
    const live = await page();
    assert.equal(live.content, corrected);
    assert.equal(live.updated_at, result.updated_at);
    assert.equal(live.updated_at, automatic.created_at);
    assert.equal(live.revisionId, automatic.id);
    assert.equal((await api("render" + query)).page.content, corrected);
    const recent = (await api("recent?details=1&editor=" + encodeURIComponent(bot))).changes;
    assert.deepEqual([recent[0].id, recent[0].editor, recent[0].previous_id, recent[0].change_type],
      [automatic.id, bot, human.id, "edit"]);
    return human;
  }

  const source = "준비가 됬어요. [[몇일]]";
  const created = await put(source, { createOnly: true });
  const original = await verifyPair(created, source, "준비가 됐어요. [[몇일]]", "원작성자", 2);
  assert.equal(created.spellingBot.count, 1, "link targets must not be corrected");
  assert.equal(original.summary, "직접 작성");
  const before = await revisions();
  await put("몇일", { createOnly: true }, writer, 409);
  const missing = "존재하지 않는 교정 문서";
  await put("몇일", { title: missing }, writer, 404);
  assert.equal((await api("history?title=" + encodeURIComponent(missing))).total, 0);
  const block = await api("blocks", "POST", {
    targetType: "user", target: "일반회원", durationSeconds: 3600, reason: "교정 권한 확인"
  }, admin);
  assert.equal((await put("몇일", {}, member, 403)).code, "BLOCKED");
  await api("blocks", "DELETE", { id: block.id, reason: "시험 종료" }, admin);
  assert.deepEqual(await revisions(), before);

  const edited = await put("몇일 뒤에", {}, member);
  await verifyPair(edited, "몇일 뒤에", "며칠 뒤에", "일반회원", 4);
  const clean = await put("며칠 뒤에 [[됬어요]]");
  assert.equal(clean.spellingBot, null);
  assert.equal((await revisions()).length, 5);
  const stable = await page();
  await api("page/protection", "PUT", { title, level: "admin" }, admin);
  const stableHistory = await revisions();
  assert.equal(stableHistory[0].acl_change.permission, "edit");
  await put("몇일", {}, writer, 403);
  const rejected = await propose("몇일 뒤에");
  await review(rejected.id, "reject");
  const stale = await propose("몇일 전");
  const proposal = await propose("할수있습니다.");
  assert.deepEqual(await revisions(), stableHistory, "pending and rejected proposals must not create revisions");

  // A bot insert failure must roll back the original, the page and the review status.
  db.exec(`CREATE TRIGGER fail_bot BEFORE INSERT ON revisions WHEN NEW.editor = '맞춤법 봇'
    BEGIN SELECT RAISE(ABORT, 'simulated bot write failure'); END;`);
  try {
    await put("몇일 후", {}, admin, 500);
    await review(proposal.id, "accept", 500);
  } finally {
    db.exec("DROP TRIGGER fail_bot");
  }
  assert.deepEqual(await revisions(), stableHistory);
  assert.equal((await page()).content, stable.content);
  assert.equal((await page()).updated_at, stable.updated_at);
  assert.ok((await pending()).some(r => r.id === proposal.id));
  const accepted = await review(proposal.id, "accept");
  const approved = await verifyPair(accepted, "할수있습니다.", "할 수 있습니다.", "위키 관리자", 8);
  assert.match(approved.summary, /편집 요청.*승인/);
  assert.ok(!(await pending()).some(r => r.id === proposal.id));
  const afterAcceptance = await revisions();
  await review(stale.id, "accept", 409);
  assert.deepEqual(await revisions(), afterAcceptance);

  // Restoring and moving an uncorrected human version must preserve its exact text.
  await api("revision/restore", "POST", { title, id: original.id }, admin);
  assert.equal((await page()).content, source);
  assert.equal((await revisions()).length, 9);
  const newTitle = "교정 기록 이동";
  const moved = await put(source, { originalTitle: title, title: newTitle }, admin);
  assert.equal(moved.spellingBot, null);
  const movedHistory = await api("history?title=" + encodeURIComponent(newTitle) + "&include=content");
  assert.equal(movedHistory.total, 10);
  assert.equal(movedHistory.revisions[0].moved_from, title);
  assert.equal(movedHistory.revisions[0].content, source);
  const appended = source + "\n추가한 문장";
  const unrelated = await put(appended, { title: newTitle }, admin);
  assert.equal(unrelated.spellingBot, null, "leave unchanged lines of restored source alone");
  const latest = await api("page?title=" + encodeURIComponent(newTitle));
  assert.equal(latest.page.content, appended);

  // A misspelling at a markup boundary must work without a second typo
  // elsewhere in the raw submission, both on PUT and on approval.
  const boundary = await put("||틀렷다||\n안녕하세요", {createOnly:true}, admin);
  await verifyPair(boundary, "||틀렷다||\n안녕하세요", "||틀렸다||\n안녕하세요", "위키 관리자", 2);
  const request = await propose("금방 알겟다\n문서");
  const reviewed = await review(request.id, "accept");
  await verifyPair(reviewed, "금방 알겟다\n문서", "금방 알겠다\n문서", "위키 관리자", 4);
}
test().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => db.close());
