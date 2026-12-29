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
  async function api(path, method = "GET", body, headers, status = 200) {
    const req = new Request("https://wiki.example/api/" + path, {
      method,
      headers: { "X-AonWiki-Request": "1", "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.55", ...headers },
      body: body && JSON.stringify(body)
    });
    const res = await worker.fetch(req, env);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + (data.error || ""));
    return data;
  }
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
  const [second, first] = (await history()).revisions;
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
  assert.equal(deleted.total, 3);
  const [marker, ...earlier] = deleted.revisions;
  assert.deepEqual(earlier, [second, first]);
  assert.equal(marker.is_deleted, 1);
  assert.equal(marker.summary, "문서 삭제");
  assert.equal(marker.previous_id, second.id);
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
  assert.equal((await history()).total, 3);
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
  assert.equal(recreated.total, 6);
  assert.equal((await api("recent?details=1&type=new")).changes[0].id, recreated.revisions[0].id);
  await restore(second.id);
  assert.equal((await api("page" + query)).page.content, content);
  assert.equal((await history()).total, 7);
  await save("중복 생성", true, admin, {}, 409);
  assert.equal((await history()).total, 7);

  // A failure after the marker is written must roll back the entire deletion.
  db.exec(`CREATE TRIGGER abort_delete BEFORE DELETE ON pages
    BEGIN SELECT RAISE(ABORT, 'simulated storage failure'); END;`);
  await remove(admin, 500);
  db.exec("DROP TRIGGER abort_delete");
  assert.equal((await api("page" + query)).page.content, content);
  assert.equal((await history()).total, 7);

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
  assert.equal(archived.total, 9);
  await restore(first.id, admin, 404);
  await api("revision/restore", "POST", { title: moved, id: first.id }, admin);
  assert.equal((await api("page" + query)).page.content, "첫 본문");
  const edit = await api("edit-request", "POST", { title: moved, content: "승인한 문구", consent: true }, {}, 201);
  await api("edit-request", "PATCH", { id: edit.id, action: "accept" }, admin);
  assert.equal((await api("page" + query)).page.content, "승인한 문구");
  assert.equal((await api("history?title=" + moved)).total, 11);

  // Imported content lacking any previous revision still survives deletion.
  db.prepare("INSERT INTO pages VALUES (?, ?, '2020-01-01', '2020-03-01')").run("가져옴", "보존할 원본");
  await api("page?title=가져옴", "DELETE", undefined, admin);
  const imported = (await api("history?title=가져옴&include=content")).revisions;
  assert.deepEqual(imported.map(r => [r.is_deleted, r.content]), [[1, ""], [0, "보존할 원본"]]);
  assert.equal(imported[1].created_at, "2020-03-01");
  console.log("Deletion history, restore, recreation, protected titles, reader parity and favicon passed.");
}
test().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => db.close());
