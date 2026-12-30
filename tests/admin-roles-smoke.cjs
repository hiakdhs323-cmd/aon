const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// Match the ACL tests' transactional D1 adapter. No live accounts or bindings.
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
    write: false, loader: { ".wasm": "empty" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = { DB: { prepare, batch }, ADMIN_TOKEN: "local-roles-test-only" };
  const master = { "X-AonWiki-Admin-Token": env.ADMIN_TOKEN, "CF-Connecting-IP": "198.51.100.8" };
  const guest = {};
  async function api(path, actor, method = "GET", body, status = 200) {
    const req = new Request("https://wiki.example/api/" + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "X-AonWiki-Request": "1", "Content-Type": "application/json",
        "CF-Connecting-IP": "192.0.2.75", ...actor
      }
    });
    const res = await worker.fetch(req, env);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + (data.error || ""));
    if (path === "login") return { Cookie: res.headers.get("set-cookie").split(";")[0] };
    return data;
  }
  async function account(username) {
    const credentials = { username, password: "local-admin-roles-only" };
    await api("register", guest, "POST", credentials, 201);
    return api("login", guest, "POST", credentials);
  }
  async function identity(actor, isAdmin, canManageAdmins) {
    const me = await api("me", actor);
    assert.equal(me.isAdmin, isAdmin, me.username);
    assert.equal(me.canManageAdmins, canManageAdmins, me.username);
    return me.username;
  }
  const list = (actor, status) => api("admin/roles", actor, "GET", undefined, status);
  async function change(actor, action, username, status = 200) {
    const data = await api("admin/roles", actor, "POST", { username, action }, status);
    if (status === 200) {
      assert.equal(data.ok, true);
      assert.equal(data.username, username);
      assert.equal(data.action, action);
    }
  }

  // All sessions predate their role changes, including the existing owner's.
  const owner = await account("아온");
  const helper = await account("Helper");
  const candidate = await account("후보회원");
  await identity(guest, false, false);
  await identity(owner, false, false);
  await identity(helper, false, false);
  const tokenActor = await identity(master, true, true);
  await list(guest, 403);
  await list(owner, 403);
  await change(guest, "grant", "Helper", 403);
  await change(owner, "grant", "아온", 403);
  await change(helper, "grant", "Helper", 403);
  await change(master, "grant", "아온", 403);

  // The original wiki can have a manually seeded owner, without a bootstrap marker.
  db.exec(`INSERT INTO wiki_admins (user_id, granted_at, granted_by)
    SELECT id, '2026-01-01T00:00:00.000Z', 'manual' FROM users WHERE username = '아온'`);
  await identity(owner, true, true);
  const initial = await list(owner);
  assert.deepEqual(initial.admins.map(a => a.username), ["아온"]);
  assert.equal(initial.admins[0].canRevoke, false);
  assert.ok(Array.isArray(initial.history));
  await change(owner, "revoke", "아온", 403);
  await change(master, "revoke", "아온", 403);
  await change(owner, "grant", "없는계정", 404);
  await change(owner, "revoke", "Helper", 409);
  await change({ ...owner, "X-AonWiki-Request": "0" }, "grant", "Helper", 403);
  assert.deepEqual(await list(owner), initial);

  await change(owner, "grant", "Helper");
  await identity(helper, true, false);
  const promoted = await list(master);
  const role = promoted.admins.find(a => a.username === "Helper");
  assert.equal(role.canRevoke, true);
  assert.equal(role.grantedBy, "아온");
  assert.ok(Number.isFinite(Date.parse(role.grantedAt)));
  await change(master, "grant", "Helper", 409);
  await list(helper, 403);
  await change(helper, "grant", "후보회원", 403);
  await change(helper, "revoke", "아온", 403);
  await api("admin/token/rotate", helper, "POST", {}, 403);
  assert.deepEqual(await list(master), promoted);

  // Delegated administrators can moderate, but a blocked user cannot be promoted.
  const block = await api("blocks", helper, "POST", {
    targetType: "user", target: "후보회원", reason: "권한 확인", durationSeconds: 3600
  });
  await change(owner, "grant", "후보회원", 409);
  await identity(candidate, false, false);
  await api("blocks", owner, "DELETE", { id: block.id, reason: "확인 완료" });
  await change(master, "grant", "후보회원");
  await identity(candidate, true, false);
  await change(helper, "revoke", "후보회원", 403);

  await change(master, "revoke", "Helper");
  await identity(helper, false, false);
  await api("edit-requests", helper, "GET", undefined, 403);
  await change(helper, "grant", "Helper", 403);
  await change(owner, "revoke", "후보회원");
  await identity(candidate, false, false);
  await identity(owner, true, true);

  const final = await list(owner);
  assert.deepEqual(final.admins, initial.admins);
  assert.equal(final.history.length, initial.history.length + 4);
  for (const [username, action, actor] of [
    ["Helper", "grant", "아온"], ["Helper", "revoke", tokenActor],
    ["후보회원", "grant", tokenActor], ["후보회원", "revoke", "아온"]
  ]) {
    const event = final.history.find(entry => entry.username === username && entry.action === action);
    assert.ok(event, username + " " + action);
    assert.equal(event.actor, actor);
    assert.ok(Number.isFinite(Date.parse(event.createdAt)));
  }
  assert.doesNotMatch(JSON.stringify(final), /token_hash|password_hash|user_id|local-roles-test-only/);
  console.log("Owner and token authorization, immediate admin role changes and audit history passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
