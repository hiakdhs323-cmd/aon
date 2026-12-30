const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { pbkdf2Sync } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// No network, persistent files, live accounts or production bindings.
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
function prepare(sql, params = []) {
  const statement = db.prepare(sql);
  return {
    bind(...args) { return prepare(sql, args); },
    async first() { return statement.get(...params) || null; },
    async all() { return {results: statement.all(...params)}; },
    async run() { return {success: true, meta: statement.run(...params)}; }
  };
}

async function test() {
  const {outputFiles} = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: {".wasm": "empty"}
  });
  const {default: worker} = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {DB: {prepare, batch: statements => Promise.all(statements.map(stmt => stmt.run()))}, ADMIN_TOKEN: "in-memory-test-only"};
  const ip = "192.0.2.183", adminIP = "198.51.100.7";
  const admin = {"X-AonWiki-Admin-Token": env.ADMIN_TOKEN, "CF-Connecting-IP": adminIP};
  const guest = {"CF-Connecting-IP": ip};
  async function api(path, {method = "GET", headers = guest, body, status = 200, country} = {}) {
    const request = new Request("https://wiki.example/api/" + path, {
      method, headers: {"X-AonWiki-Request": "1", "Content-Type": "application/json", ...headers},
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (country) Object.defineProperty(request, "cf", {value: {country}});
    const res = await worker.fetch(request, env);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + JSON.stringify(data));
    return {data, cookie: res.headers.get("set-cookie")?.split(";")[0]};
  }
  const history = async (query = {}, headers = guest) => (await api(
    "special-pages?" + new URLSearchParams({type: "blocked", ...query}), {headers}
  )).data;
  const block = async (body, status = 200, headers = admin) => (await api("blocks", {
    method: "POST", headers, body, status
  })).data;
  const release = async (id, reason, status = 200, headers = admin) => (await api("blocks", {
    method: "DELETE", headers, body: {id, reason}, status
  })).data;

  const direct = await worker.fetch(new Request("https://wiki.example/BlockHistory?status=active"), env);
  assert.equal(direct.status, 302);
  assert.equal(new URL(direct.headers.get("Location")).hash, "#/special/blocked?status=active");
  const initial = await history();
  assert.equal(initial.total, 0);
  assert.equal(initial.available, true);
  assert.equal(initial.isAdmin, false);
  const account = {targetType: "user", target: "ConTributor", reason: "반복 편집", durationSeconds: 3600};
  await block(account, 403, guest);
  await block(account, 403, {...admin, "X-AonWiki-Request": "0"});
  await block(account, 404); // Initialize the account and admin tables.
  const password = "test-password";
  const hash = pbkdf2Sync(password, "test-salt", 100000, 32, "sha256").toString("hex");
  const create = db.prepare(`INSERT INTO users (id, username, salt, password_hash, created_at, password_iterations)
    VALUES (?, ?, 'test-salt', ?, '2026-01-01', 100000)`);
  create.run("1", "Contributor", hash);
  create.run("2", "관리계정", hash);
  db.prepare("INSERT INTO wiki_admins VALUES ('2','2026-01-01','test')").run();
  const login = async username => ({
    ...guest, Cookie: (await api("login", {method: "POST", body: {username, password}})).cookie
  });
  const moderator = await login("관리계정");
  const user = await login("Contributor");
  await block(account, 403, user);
  await block({...account, target: "관리계정"}, 403, moderator);
  await block({...account, target: "관리계정"}, 403, admin);
  await block({...account, reason: "  "}, 400);
  await block({...account, reason: "가".repeat(301)}, 400);
  await block({...account, durationSeconds: 59}, 400);
  await block({...account, durationSeconds: undefined}, 400);
  const ipBlock = {targetType: "ip", target: ip, durationSeconds: null, reason: "광고 " + ip + " user@example.org"};
  await block({...ipBlock, target: "::ffff:" + adminIP}, 403);
  for (const target of ["192.0.2.0/24", "1.2.3.256", "10.1", "2001:::1", "example.org"]) {
    await block({...ipBlock, target}, 400);
  }
  assert.equal((await history()).total, 0);

  const edit = {title: "연습 문서", content: "첫 내용", createOnly: true, consent: true};
  await api("page", {method: "PUT", headers: user, body: edit});
  await block(account, 200, moderator);
  await block({...account, target: "Contributor"}, 409);
  const blockedUser = (await history()).items[0];
  assert.equal(blockedUser.target, "Contributor");
  assert.equal(blockedUser.createdBy, "관리계정");
  assert.equal(blockedUser.status, "active");
  assert.equal(Date.parse(blockedUser.expiresAt) - Date.parse(blockedUser.createdAt), 3600000);
  assert.equal((await history({field: "actor", q: "관리"})).total, 1);
  const relogged = await login("Contributor");
  assert.equal((await api("me", {headers: relogged})).data.authenticated, true);
  await api("history?title=" + encodeURIComponent(edit.title), {headers: relogged});
  await api("discussions", {headers: relogged});
  const record = await api("history?title=" + encodeURIComponent(edit.title), {headers: relogged});
  assert.equal(record.data.canRestore, false);
  async function checkWrites(headers, expiresAt) {
    for (const route of [
      "PUT page", "DELETE page", "POST revision/restore", "POST edit-request", "PATCH edit-request",
      "POST discussions", "POST discussion/reply", "PATCH discussion", "PATCH discussion/post",
      "DELETE discussion/post", "DELETE discussions", "POST upload", "PATCH file",
      "POST register"
    ]) {
      const [method, path] = route.split(" ");
      const {data} = await api(path, {headers, method, status: 403, body: edit});
      assert.equal(data.code, "BLOCKED", route);
      assert.equal(data.expiresAt, expiresAt, route);
    }
  }
  await checkWrites({...relogged, "CF-Connecting-IP": "203.0.113.8"}, blockedUser.expiresAt);
  await api("logout", {method: "POST", headers: relogged, body: {}});
  await release(blockedUser.id, "해제", 403, user);
  await release(blockedUser.id, " ", 400);
  await release(blockedUser.id, "정상 기여 확인");
  await release(blockedUser.id, "중복 해제", 409);
  await api("page", {method: "PUT", headers: user, body: {...edit, createOnly: false, content: "변경"}});
  const ended = (await history({status: "ended"})).items[0];
  assert.equal(ended.status, "unblocked");
  assert.equal(ended.reason, account.reason);
  assert.equal(ended.unblockReason, "정상 기여 확인");
  assert.equal(ended.unblockedBy, "위키 관리자");
  assert.ok(ended.unblockedAt);

  await block(ipBlock);
  await checkWrites(guest, null);
  await checkWrites(user, null);
  await checkWrites({"CF-Connecting-IP": "::ffff:c000:2b7"}, null);
  await api("page", {method: "PUT", headers: moderator, body: {...edit, createOnly: false}});
  const publicIP = (await history({status: "active"})).items[0];
  assert.equal(publicIP.target, "192.0.*.*");
  assert.equal(publicIP.expiresAt, null);
  assert.equal((await history({q: ip})).total, 0);
  assert.equal((await history({field: "reason", q: "example.org"})).total, 0);
  assert.equal((await history({field: "target", q: publicIP.target}, admin)).total, 1);
  const privateIP = (await history({field: "target", q: ip}, admin)).items[0];
  assert.equal(privateIP.target, ip);
  assert.equal(privateIP.publicTarget, publicIP.target);
  assert.equal(privateIP.publicReason, publicIP.reason);
  assert.equal(privateIP.reason, ipBlock.reason);
  await release(publicIP.id, "정리 " + ip);
  assert.equal((await history({field: "reason", q: "정리"})).total, 1);
  await api("discussions", {method: "POST", country: "KR", status: 201, body: {title: "토론", body: "내용"}});

  const ipv6 = "2001:db8::202";
  await block({...ipBlock, target: "2001:0DB8:0000::0202", durationSeconds: 60, reason: "검토 " + ipv6});
  const active6 = (await history({status: "active"})).items[0];
  assert.equal(active6.target, "2001:db8:*:*");
  await checkWrites({"CF-Connecting-IP": ipv6}, active6.expiresAt);
  const visible = JSON.stringify(await history());
  for (const sensitive of [ip, ipv6, "example.org", "password_hash", "token_hash"]) {
    assert.ok(!visible.includes(sensitive), sensitive);
  }
  db.prepare("UPDATE wiki_blocks SET expires_at = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(active6.id);
  await api("page", {method: "PUT", country: "KR", headers: {"CF-Connecting-IP": ipv6}, body: {...edit, createOnly: false}});
  assert.equal((await history({status: "active"})).total, 0);
  assert.equal((await history({status: "ended"})).items[0].status, "expired");
  await release(active6.id, "만료 후 해제", 409);
  await block({...ipBlock, target: ipv6});
  const paged = await history({limit: 2, page: 2});
  assert.equal(paged.total, 4);
  assert.equal(paged.pages, 2);
  assert.equal(paged.items[1].id, blockedUser.id);
  assert.equal((await history({targetType: "ip"})).total, 3);
  assert.equal((await history({status: "ended"})).total, 3);
  console.log("AonWiki block permissions, contribution restrictions, privacy and history passed.");
}

test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
