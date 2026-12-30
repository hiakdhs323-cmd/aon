const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

// In-memory D1 adapter. Run the Worker and the real parser without a live deployment.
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

const guest = {"CF-Connecting-IP": "192.0.2.100"};
const rule = (condition, action = "allow", value = "", expiresAt = null) =>
  ({condition, action, value, expiresAt});
const allow = rule("everyone");
const deny = rule("everyone", "deny");
const members = rule("member");
const writerOnly = rule("user", "allow", "작성자");

async function test() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: {prepare, batch},
    ASSETS: {fetch: async () => new Response(readFileSync("index.html"), {headers: {"Content-Type": "text/html"}})}
  };
  const request = (path, headers, method = "GET", body) => {
    const req = new Request("https://wiki.example/" + path, {
      method, body: body && JSON.stringify(body),
      headers: {"X-AonWiki-Request": "1", "Content-Type": "application/json", ...guest, ...headers}
    });
    Object.defineProperty(req, "cf", {value: {country: "KR"}});
    return worker.fetch(req, env);
  };
  async function api(path, actor = guest, method = "GET", body, status = 200) {
    const res = await request("api/" + path, actor, method, body);
    const data = await res.json();
    assert.equal(res.status, status, method + " " + path + " " + (data.error || ""));
    if (path === "login") return { Cookie: res.headers.get("set-cookie").split(";")[0] };
    return data;
  }
  async function account(username) {
    const body = {username, password: "local-test-only"};
    await api("register", guest, "POST", body, 201);
    return api("login", guest, "POST", body);
  }
  const writer = await account("작성자");
  const other = await account("열람자");
  const admin = await account("담당자");
  await api("me", admin);
  db.exec("INSERT INTO wiki_admins SELECT id, '2026-01-01', 'test' FROM users WHERE username='담당자'");
  const save = (title, actor, content, status = 200, extra = {}) =>
    api("page", actor, "PUT", {title, content, consent: true, ...extra}, status);
  const create = (title, content = "원문") => save(title, admin, content, 200, {createOnly: true});
  const page = async (title, actor) => (await api("page?title=" + encodeURIComponent(title), actor)).page;
  function acl(title, permission, scope = "document") {
    const target = {title, scope, permission};
    const get = (actor = admin) => api("acl?" + new URLSearchParams(target), actor);
    const put = (rules, version, actor = admin, status = 200) =>
      api("acl", actor, "PUT", {...target, rules, version}, status);
    return {get, put, set: async rules => put(rules, (await get()).version)};
  }
  const context = {api, request, acl, save, create, page, admin, writer, other};
  await permissions(context);
  await contributions(context);
  await visibility(context);
  await safeguards(context);
  console.log("ACL validation, inheritance, write authorization and read isolation passed.");
}

async function permissions({api, acl, save, create, page, writer, other}) {
  const title = "연습장";
  await create(title);
  const doc = acl(title, "edit");
  const initial = await doc.get();
  assert.equal(initial.version, 0);
  assert.equal(initial.canManage, true);
  assert.equal(initial.namespace, "문서");
  assert.equal((await api("acl?title=연습장")).permission, "edit");
  assert.equal((await api("acl?title=연습장&scope=namespace")).permission, "read");
  const fixed = await acl(title, "acl", "namespace").get();
  assert.equal(fixed.canManage, false);
  assert.deepEqual(fixed.rules, [{...rule("admin"), fixed: true}]);
  assert.equal((await doc.get(guest)).canManage, false);
  assert.equal((await doc.get(writer)).canManage, false);
  for (const actor of [guest, writer]) await doc.put([allow], 0, actor, 403);
  for (const invalid of [
    rule("invalid"), rule("user"), rule("everyone", "invalid"), rule("ip", "deny", "bad-ip"),
    rule("geoip", "allow", "KOR"), rule("everyone", "allow", "", "2000-01-01T00:00:00.000Z")
  ]) await doc.put([invalid], 0, undefined, 400);
  await doc.put([allow, deny], 0, undefined, 400);
  await acl(title, "edit", "namespace").put([rule("everyone", "namespace")], 0, undefined, 400);
  await acl(title, "acl").put([allow], 0, undefined, 403);
  await api("acl?title=연습장&permission=bad&scope=document", guest, "GET", undefined, 400);
  assert.equal((await doc.get()).version, 0);

  // First match wins. A later general rule must not override a specific denial.
  const rules = [rule("user", "deny", "열람자"), members];
  const restricted = await doc.put(rules, 0);
  assert.equal(restricted.version, 1);
  assert.deepEqual(restricted.rules, rules);
  assert.equal(restricted.log[0].user, "담당자");
  assert.deepEqual((await doc.get(writer)).log, []);
  await doc.put([allow], 0, undefined, 409);
  assert.deepEqual((await doc.get()).rules, rules);
  await save(title, guest, "미일치", 403);
  await save(title, other, "명시적 거부", 403);
  assert.equal((await page(title, other)).canEdit, false);
  await save(title, writer, "회원 수정");
  assert.equal((await page(title, writer)).content, "회원 수정");
  const history = await api("history?title=" + title, other);
  assert.equal(history.canRestore, false);
  await api("revision/restore", other, "POST", {title, id: history.revisions[1].id}, 403);
  assert.equal((await page(title, writer)).content, "회원 수정");
  const clock = Date.now;
  const expiry = clock() + 60000;
  await doc.set([rule("anonymous", "deny", "", new Date(expiry).toISOString()), allow]);
  await save(title, guest, "만료 전", 403);
  try {
    Date.now = () => expiry;
    assert.deepEqual((await doc.get()).rules, [allow]);
    await save(title, guest, "만료 후 수정");
  } finally { Date.now = clock; }
  await doc.set([rule("ip", "allow", guest["CF-Connecting-IP"])]);
  assert.equal((await doc.get(guest)).rules[0].value, "비공개");
  assert.equal((await doc.get()).rules[0].value, guest["CF-Connecting-IP"]);
  await save(title, {"CF-Connecting-IP": "192.0.2.101"}, "다른 주소", 403);
  await save(title, guest, "일치한 주소");
  await doc.set([rule("geoip", "allow", "KR")]);
  await save(title, guest, "국가별 허용");

  // A namespace rule applies to sibling pages. An explicit document rule can
  // delegate to it or override it. Removing both restores the site's defaults.
  const sibling = "두 번째 문서";
  await create(sibling);
  await create("도움말:연습장");
  const ns = acl(title, "edit", "namespace");
  await ns.set([members]);
  await doc.set([rule("anonymous", "namespace"), writerOnly]);
  await save(title, guest, "상속 거부", 403);
  await save(title, writer, "문서 허용");
  await save(title, other, "문서 미일치", 403);
  await save(sibling, guest, "이름공간 거부", 403);
  await save("도움말:연습장", guest, "다른 이름공간");
  await doc.set([allow]);
  await save(title, guest, "문서 예외");
  await doc.set([]);
  await save(title, guest, "상속 복원", 403);
  await ns.set([]);
  await save(title, guest, "기본값 복원");
}

async function contributions({api, acl, save, create, page, writer, other}) {
  const title = "기여 시험";
  await create(title);
  const proposed = {title, content: "기여", consent: true};
  const thread = {pageTitle: title, title: "첫 토론", body: "토론 내용"};
  const createTopic = (actor, status) => api("discussions", actor, "POST", thread, status);
  await acl(title, "create_thread").set([writerOnly]);
  await createTopic(guest, 403);
  await createTopic(other, 403);
  const {id} = await createTopic(writer, 201);
  await acl(title, "write_thread_comment").set([rule("user", "allow", "열람자")]);
  const reply = (actor, status) => api("discussion/reply", actor, "POST", {id, body: "답변"}, status);
  await reply(guest, 403);
  await reply(writer, 403);
  await reply(other, 201);
  assert.equal((await api("discussion?id=" + id)).discussion.reply_count, 1);

  await acl(title, "edit_request").set([members]);
  assert.equal((await page(title)).canRequest, false);
  assert.equal((await page(title, writer)).canRequest, true);
  await api("edit-request", guest, "POST", proposed, 403);
  await api("edit-request", writer, "POST", proposed, 201);
  assert.equal((await page(title)).content, "원문");

  const source = "이동 전", target = "이동 후";
  await create(source);
  const move = (actor, status) => save(target, actor, "이동 본문", status, {originalTitle: source});
  await acl(source, "move").set([writerOnly]);
  assert.equal((await page(source, other)).canMove, false);
  assert.equal((await page(source, writer)).canMove, true);
  await move(other, 403);
  assert.equal((await page(source)).content, "원문");
  assert.equal(await page(target), null);
  await move(writer, 200);
  assert.equal((await page(target)).content, "이동 본문");
  assert.deepEqual((await acl(target, "move").get()).rules, [writerOnly]);
  await acl(target, "read").set([writerOnly]);
  for (const path of ["page", "render"]) {
    await api(path + "?title=" + source, other, "GET", undefined, 403);
  }
  assert.equal((await page(source, writer)).title, target);
  await acl(target, "read").set([]);
  const remove = (actor, status) => api("page?title=" + target, actor, "DELETE", {reason: "정리"}, status);
  await acl(target, "delete").set([writerOnly]);
  assert.equal((await page(target, other)).canDelete, false);
  await remove(other, 403);
  assert.equal((await page(target)).content, "이동 본문");
  await remove(writer, 200);
  assert.equal(await page(target), null);
}

async function visibility({api, request, acl, create, page, writer, other, admin}) {
  const title = "틀:열람시험";
  const secret = "ACLONLYTEXT";
  const host = "인용 문서";
  const source = "[include(" + title + ")]";
  await create(title, secret);
  await create(host, source);
  const query = "?title=" + encodeURIComponent(title);
  const topic = await api("discussions", writer, "POST", {title: "제한 토론", pageTitle: title, body: secret}, 201);
  const proposal = await api("edit-request", writer, "POST", {title, content: secret + "2", consent: true, publish: true}, 201);
  const {revisions: [revision]} = await api("history" + query);
  const render = "render?title=" + encodeURIComponent(host);
  // Warm shared document and transclusion caches before the ACL changes.
  assert.match((await api("render" + query)).html, /ACLONLYTEXT/);
  assert.match(JSON.stringify(await api(render)), /ACLONLYTEXT/);
  const read = acl(title, "read");
  await read.set([writerOnly]);
  assert.equal((await page(title, writer)).content, secret);
  assert.equal((await page(title, admin)).content, secret);
  for (const path of [
    "page" + query, "history" + query + "&include=content", "render" + query,
    "revision" + query + "&id=" + revision.id, "backlinks" + query, "discussions" + query,
    "discussion?id=" + topic.id, "discussion-requests?id=" + proposal.id
  ]) {
    for (const actor of [guest, other]) {
      const denied = await api(path, actor, "GET", undefined, 403);
      assert.equal(denied.code, "READ_DENIED", path);
      assert.ok(!JSON.stringify(denied).includes(secret));
    }
  }
  await api("render", guest, "POST", {title, content: "미리보기"}, 403);
  for (const method of ["GET", "HEAD"]) {
    const res = await request("w/" + encodeURIComponent(title), guest, method);
    assert.equal(res.status, 403);
    assert.doesNotMatch(await res.text(), /ACLONLYTEXT/);
  }
  for (const actor of [guest, writer, admin]) {
    for (const value of [
      await api(render, actor),
      await api("render", actor, "POST", {title: host, content: source})
    ]) {
      // Inspect both rendered HTML and all client-side source/record payloads.
      assert.doesNotMatch(JSON.stringify(value), /ACLONLYTEXT/);
    }
  }
  for (const path of ["page-index", "pages", "recent", "recent?details=1", "discussions?preview=1", "discussion-requests?status=pending"]) {
    const listing = JSON.stringify(await api(path));
    assert.ok(!listing.includes(title) && !listing.includes(secret), path);
  }
  for (const [scope, term] of [["title", title], ["content", secret]]) {
    const search = "pages?" + new URLSearchParams({scope, q: term, snippets: "1"});
    assert.equal((await api(search)).page_total, 0);
    assert.equal((await api(search, writer)).page_total, 1);
  }
  await read.set([]);
  assert.equal((await page(title)).content, secret);
  assert.match(JSON.stringify(await api(render)), /ACLONLYTEXT/);

  // English and Korean prefixes refer to one namespace, with per-page exceptions.
  await create("Template:영문", "다른 틀");
  const ns = acl(title, "read", "namespace");
  await ns.set([members]);
  await api("page?title=Template:영문", guest, "GET", undefined, 403);
  assert.equal((await page("Template:영문", other)).content, "다른 틀");
  await read.set([allow]);
  assert.equal((await page(title)).content, secret);
  await ns.set([]);
  await read.set([]);
}

async function safeguards({api, acl, create, save, page, admin, writer}) {
  const title = "기존 보호";
  await create(title);
  const protect = level => api("page/protection", admin, "PUT", {title, level});
  await protect("registered");
  const edit = acl(title, "edit");
  assert.equal((await edit.get()).rules[0].fixed, true);
  await edit.set([allow]);
  await save(title, guest, "비회원", 403);
  await save(title, writer, "회원");
  await protect("admin");
  await save(title, writer, "보호 변경 후", 403);
  assert.equal((await page(title, writer)).canEdit, false);
  await save(title, admin, "관리자");
  const home = "아온위키:대문";
  await page(home);
  await acl(home, "edit").set([allow]);
  await save(home, writer, "대문 수정", 403);
  const ordinary = "기본 권한";
  await create(ordinary);
  await acl(ordinary, "move").set([allow]);
  await acl(ordinary, "delete").set([allow]);
  await save("이동 시도", guest, "이동", 403, {originalTitle: ordinary});
  await api("page?title=" + ordinary, guest, "DELETE", {}, 403);
  await acl(ordinary, "edit").set([allow]);
  await acl(ordinary, "read").set([rule("blocked", "deny"), allow]);
  assert.equal((await page(ordinary, writer)).content, "원문");
  await api("blocks", admin, "POST", {targetType: "user", target: "작성자", reason: "시험", durationSeconds: 3600});
  await api("page?title=" + ordinary, writer, "GET", undefined, 403);
  const blocked = await save(ordinary, writer, "차단 중", 403);
  assert.equal(blocked.code, "BLOCKED");
  assert.equal((await page(ordinary)).content, "원문");
}

test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
