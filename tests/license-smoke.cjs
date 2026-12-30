const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// Exercise the real Worker with isolated SQLite, local assets and test sessions.
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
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
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: { prepare, batch }, ADMIN_TOKEN: "license-test-only",
    ASSETS: { fetch: async () => new Response(readFileSync("index.html"), { headers: { "Content-Type": "text/html" } }) }
  };
  const master = { "X-AonWiki-Admin-Token": env.ADMIN_TOKEN };
  const guest = {};
  const title = "라이선스", query = "?title=" + encodeURIComponent(title);
  async function api(path, actor, method = "GET", body, status = 200) {
    const request = new Request("https://wiki.example/api/" + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-AonWiki-Request": "1", "CF-Connecting-IP": "192.0.2.45", ...actor }
    });
    const res = await worker.fetch(request, env);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + (data.error || ""));
    if (path === "login") return { Cookie: res.headers.get("set-cookie").split(";")[0] };
    return data;
  }
  async function account(username) {
    const credentials = { username, password: "local-license-only" };
    await api("register", guest, "POST", credentials, 201);
    return api("login", guest, "POST", credentials);
  }
  const member = await account("일반회원");
  const admin = await account("운영담당");
  await api("admin/roles", master, "POST", { username: "운영담당", action: "grant" });
  const save = (actor, content, options = {}, status = 200) => api("page", actor, "PUT", {
    title, content, consent: true, ...options
  }, status);
  const read = async (actor = guest) => (await api("page" + query, actor)).page;
  const history = actor => api("history" + query + "&include=content", actor);
  const restore = (actor, id, status) => api("revision/restore", actor, "POST", { title, id }, status);
  const describe = actor => api("acl" + query + "&permission=edit&scope=document", actor);

  // A link from an old move must never let an unrelated editable page provide the license.
  await save(member, "일반 문서 원문", { title: "일반 문서", createOnly: true });
  assert.equal(await read(), null);
  await api("page?title=일반 문서 별칭", guest);
  db.prepare("INSERT INTO page_aliases VALUES (?, ?, ?)").run(title, "일반 문서", "2025-01-01");
  assert.equal(await read(), null);
  assert.equal((await api("render" + query, guest)).page, null);
  for (const viewer of [guest, member]) {
    await save(viewer, "무단 생성", { createOnly: true, originalTitle: "일반 문서" }, 403);
    assert.equal((await describe(viewer)).canEdit, false);
  }
  await save(admin, "동의 없음", { createOnly: true, consent: false }, 400);
  await save(admin, "제목 변경", { originalTitle: "일반 문서" }, 400);
  assert.equal(await read(), null);
  const first = "라이선스 시험용 원문입니다. 몇일";
  const created = await save(admin, first, { createOnly: true });
  assert.equal(created.spellingBot, null);
  assert.equal((await read()).content, first);
  const original = (await history(member)).revisions[0];
  assert.equal(original.editor, "운영담당");
  assert.equal(original.content, first);

  // A permissive ACL cannot remove fixed protection or grant edit rights.
  const acl = await describe(admin);
  assert.equal(acl.fixedProtection, "admin");
  assert.equal(acl.canEdit, true);
  await api("acl", admin, "PUT", {
    title, scope: "document", permission: "edit", version: acl.version,
    rules: [{ condition: "everyone", action: "allow" }]
  });
  await api("page/protection", admin, "PUT", { title, level: "none" }, 400);
  for (const actor of [guest, member, admin, master]) {
    const allowed = actor === admin || actor === master;
    const permissions = await describe(actor);
    assert.equal(permissions.fixedProtection, "admin");
    assert.equal(permissions.canEdit, allowed);
    const records = await history(actor);
    assert.equal(records.canEdit, allowed);
    assert.equal(records.canRestore, allowed);
    const response = await worker.fetch(new Request("https://wiki.example/w/" + encodeURIComponent(title), { headers: actor }), env);
    assert.equal(response.status, 200);
    const html = await response.text();
    const state = JSON.parse(html.match(/<script id="aonwiki-ssr-state" type="application\/json">([^<]+)<\/script>/)[1]);
    assert.equal(state.protection.level, "admin");
    for (const document of [state, await read(actor), (await api("render" + query, actor)).page]) {
      assert.equal(document.canEdit, allowed);
      assert.equal(document.canMove, false);
      assert.equal(document.canDelete, false);
    }
  }
  await save(guest, "무단 변경", {}, 403);
  await save(member, "무단 변경", {}, 403);
  await restore(member, original.id, 403);
  await restore(guest, original.id, 401);
  for (const actor of [member, admin, master]) {
    await save(actor, "이동", { originalTitle: title, title: "다른 제목" }, 400);
    await save(actor, "덮어쓰기", { originalTitle: "일반 문서" }, 400);
    await api("page" + query, actor, "DELETE", undefined, 400);
  }
  assert.equal((await read()).content, first);
  assert.equal((await history(member)).total, 2);
  assert.equal((await history(member)).revisions[0].acl_change.permission, "edit");
  await save(master, "관리자 직접 편집", { originalTitle: title });

  // A proposal may be filed, but only an administrator can publish it.
  const proposed = "관리자 승인 시험입니다. 됬어요.";
  const proposal = await api("edit-request", member, "POST", { title, content: proposed, consent: true }, 201);
  const accept = (actor, status) => api("edit-request", actor, "PATCH", { id: proposal.id, action: "accept" }, status);
  await accept(member, 403);
  assert.equal((await read()).content, "관리자 직접 편집");
  assert.equal((await accept(admin)).spellingBot, null);
  assert.equal((await read()).content, proposed);
  await restore(admin, original.id);
  assert.deepEqual((await history(guest)).revisions.map(row => row.content), [first, proposed, "관리자 직접 편집", first, first]);
  await api("admin/roles", master, "POST", { username: "운영담당", action: "revoke" });
  await save(admin, "회수 후 수정", {}, 403);
  assert.equal((await read(admin)).canEdit, false);
  assert.equal((await read()).content, first);
  console.log("License administration, fixed protection, exact text and approval history passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
