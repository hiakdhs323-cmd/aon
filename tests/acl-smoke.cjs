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
    const {country = "KR", ...requestHeaders} = headers || {};
    const req = new Request("https://wiki.example/" + path, {
      method, body: body && JSON.stringify(body),
      headers: {"X-AonWiki-Request": "1", "Content-Type": "application/json", ...guest, ...requestHeaders}
    });
    if (country) Object.defineProperty(req, "cf", {value:{country}});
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
  await aclDefaults(context);
  await groupDefaults(context);
  await aliasWrites(context);
  await permissions(context);
  await contributions(context);
  await visibility(context);
  await aclHistory(context);
  await ruleDetails(context);
  await protectionAcl(context);
  await safeguards(context);
  console.log("ACL validation, inheritance, write authorization and read isolation passed.");
}

async function aclDefaults({api, acl, save, create, page, admin, writer, other, request}) {
  const title = "기본 권한 시험", template = "Template:기본 권한";
  const kr = {...guest, "CF-Connecting-IP":"192.0.2.147"};
  const us = {...guest, "CF-Connecting-IP":"192.0.2.148", country:"US"};
  const unknown = {...guest, "CF-Connecting-IP":"192.0.2.149", country:null};
  const member = {...writer, country:"US"};
  const remove = (name, actor, status = 200) => api("page?title=" + encodeURIComponent(name), actor, "DELETE", {}, status);
  const move = (from, to, actor, status = 200) => save(to, actor, "이동한 원문", status, {originalTitle:from});
  const canStart = async (name, actor) => (await api("discussions?title=" + encodeURIComponent(name), actor)).canCreate;
  async function defaults(name, permission) {
    const {rules} = await acl(name, permission, "namespace").get();
    assert.ok(rules.length && rules.every(item => item.fixed === true), name + " " + permission);
    return rules.map(item => [item.condition, item.action, item.value].filter(Boolean).join(":"));
  }

  // No administrator-supplied rules yet. Actual writes must honor the displayed defaults.
  const edits = ["blocked:deny", "warning:deny", "member:allow", "loginRequired:deny", "warp:deny", "geoip:allow:KR"];
  for (const permission of ["edit", "create_thread", "write_thread_comment"]) {
    assert.deepEqual(await defaults(title, permission), edits);
  }
  assert.deepEqual(await defaults(title, "edit_request"),
    ["requestBlocked:deny", "warning:deny", "member:allow", "blocked:deny", "everyone:allow"]);
  for (const permission of ["move", "delete"]) {
    assert.deepEqual(await defaults(title, permission), ["member:allow"]);
    assert.deepEqual(await defaults("AonWiki:예시", permission), ["member15:document"]);
  }
  assert.deepEqual(await defaults("User:열람자", "edit"), ["self:document", "admin:document"]);
  assert.deepEqual(await defaults(template, "edit"), ["everyone:document"]);

  for (const endpoint of ["page", "render"]) {
    const canCreate = async (name, actor) => (await api(endpoint + "?title=" + encodeURIComponent(name), actor)).canCreate;
    assert.equal(await canCreate(title, kr), true);
    assert.equal(await canCreate(title, us), false);
    assert.equal(await canCreate("사용자:열람자", writer), false);
    assert.equal(await canCreate("사용자:열람자", other), true);
  }
  await save(title, kr, "국내 작성", 200, {createOnly:true});
  const topic = {pageTitle:title, title:"권한 확인", body:"본문"};
  const {id} = await api("discussions", kr, "POST", topic, 201);
  for (const actor of [us, unknown]) {
    const doc = await page(title, actor);
    assert.equal(doc.canEdit, false);
    assert.equal(doc.canRequest, true);
    assert.equal(await canStart(title, actor), false);
    assert.equal((await api("discussion?id=" + id, actor)).discussion.canReply, false);
    await save(title, actor, "거부", 403);
    await api("discussions", actor, "POST", topic, 403);
    await api("discussion/reply", actor, "POST", {id, body:"거부"}, 403);
    await api("edit-request", actor, "POST", {title, content:"제안", consent:true}, 201);
  }
  const html = await (await request("w/" + encodeURIComponent(title), us)).text();
  const state = JSON.parse(html.match(/<script id="aonwiki-ssr-state" type="application\/json">([^<]+)<\/script>/)[1]);
  assert.equal(state.canEdit, false);
  assert.equal(state.canRequest, true);
  assert.equal((await page(title, kr)).content, "국내 작성");
  await api("discussion/reply", kr, "POST", {id, body:"국내 답글"}, 201);
  await api("discussion/reply", member, "POST", {id, body:"회원 답글"}, 201);
  await save(title, member, "회원 수정");
  await move(title, "기본 권한 이동", kr, 403);
  await remove(title, kr, 403);

  for (const name of ["사용자:열람자", "User:열람자"]) {
    await save(name, writer, "타인", 403, {createOnly:true});
    await save(name, other, "본인", 200, {createOnly:true});
    await save(name, kr, "비회원", 403);
    await save(name, writer, "다른 회원", 403);
    await save(name, admin, "관리자 수정");
  }

  // Check the source and destination independently, including the exact 15-day cutoff.
  const project = "아온위키:기본 권한", target = "AonWiki:기본 권한 이동";
  await create(project);
  const clock = Date.now, now = clock(), threshold = now - 15 * 86400000;
  const joined = db.prepare("SELECT created_at FROM users WHERE username='작성자'").get().created_at;
  const update = db.prepare("UPDATE users SET created_at = ? WHERE username='작성자'");
  try {
    Date.now = () => now;
    update.run(new Date(threshold + 1).toISOString());
    await move(title, target, writer, 403);
    await move(project, "일반 문서로 이동", writer, 403);
    await remove(project, writer, 403);
    await move(title, "기본 권한 이동", writer);
    await remove("기본 권한 이동", writer);
    update.run(new Date(threshold).toISOString());
    await move(project, target, writer);
    await remove(target, writer);
    for (const endpoint of ["page", "render"]) {
      const url = endpoint + "?title=" + encodeURIComponent(target);
      const missing = await api(url, us);
      assert.equal(missing.deleted, true);
      assert.equal(missing.canCreate, false);
      assert.equal((await api(url, writer)).canCreate, true);
    }
  } finally {
    Date.now = clock;
    update.run(joined);
  }

  // A document override outranks the namespace, which delegates to the general namespace.
  await create(template);
  await save(template, us, "해외 비회원", 403);
  await save(template, kr, "국내 비회원");
  const general = acl("일반 문서", "create_thread", "namespace");
  const templates = acl("틀:기본 권한", "create_thread", "namespace");
  const local = acl(template, "create_thread");
  await general.set([writerOnly]);
  assert.equal(await canStart(template, kr), false);
  assert.equal(await canStart(template, writer), true);
  await templates.set([allow]);
  assert.equal(await canStart(template, kr), true);
  await local.set([deny]);
  assert.equal(await canStart(template, kr), false);
  await local.set([rule("everyone", "namespace")]);
  assert.equal(await canStart(template, kr), true);
  await templates.set([rule("everyone", "document")]);
  assert.equal(await canStart(template, kr), false);
  await local.set([]);
  await templates.set([]);
  await general.set([]);
  assert.equal(await canStart(template, kr), true);
}

async function groupDefaults({api, acl, save, create, page, admin, writer}) {
  const title = "ACL 그룹 적용";
  await create(title);
  const ip = "192.0.2.211", visitor = {"CF-Connecting-IP":ip}, signedIn = {...writer, ...visitor};
  const add = (aclGroup, targetType = "ip", status = 200) =>
    api("blocks", admin, "POST", {aclGroup, targetType, target:targetType === "ip" ? ip : "작성자",
      reason:"기본값 검증", durationSeconds:3600}, status);
  const release = id => api("blocks", admin, "DELETE", {id, reason:"검증 완료"});
  const propose = (actor, status) =>
    api("edit-request", actor, "POST", {title, content:"수정 요청", consent:true}, status);
  const canStart = async actor => (await api("discussions?title=" + encodeURIComponent(title), actor)).canCreate;
  await add("invalid", "user", 400);
  for (const aclGroup of ["loginRequired", "warp"]) {
    await add(aclGroup, "user", 400);
    const {id} = await add(aclGroup);
    await add(aclGroup, "ip", 409);
    assert.equal(await canStart(visitor), false);
    assert.equal(await canStart(signedIn), true);
    assert.equal((await page(title, visitor)).canEdit, false);
    assert.equal((await page(title, signedIn)).canEdit, true);
    await save(title, visitor, "제한", 403);
    await save(title, signedIn, aclGroup + " 회원");
    assert.equal((await page(title, visitor)).canRequest, true);
    const publicLog = await api("special-pages?type=blocked&status=active", visitor);
    assert.equal(publicLog.items.find(item => item.id === id).aclGroup, aclGroup);
    assert.ok(!JSON.stringify(publicLog).includes(ip));
    await release(id);
    assert.equal((await page(title, visitor)).canEdit, true);
  }
  const limited = await add("requestBlocked", "user");
  await save(title, writer, "일반 편집 가능");
  await propose(writer, 403);
  assert.equal((await page(title, writer)).canRequest, false);
  const warning = await add("warning", "user");
  await release(limited.id);
  await propose(writer, 403);
  await save(title, writer, "경고 중", 403);
  assert.equal(await canStart(writer), false);
  assert.equal((await api("me",writer)).blocked, false);
  db.prepare("UPDATE wiki_blocks SET expires_at = '2001-01-01' WHERE id = ?").run(warning.id);
  await propose(writer, 201);
  await save(title, writer, "경고 만료");
  const full = await add("blocked", "user");
  await propose(writer, 403);
  assert.equal((await page(title, writer)).canRequest, false);
  await release(full.id);
  // Ordinary namespace rules must never delegate to themselves.
  const base = acl(title, "edit", "namespace");
  await base.put([rule("everyone", "document")], (await base.get()).version, admin, 400);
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
  const help = acl("도움말:연습장", "edit", "namespace");
  await save("도움말:연습장", guest, "일반 이름공간 상속", 403);
  await help.set([allow]);
  await save("도움말:연습장", guest, "다른 이름공간");
  await help.set([]);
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
  const recent = async actor => new Set((await api("recent", actor)).changes.map(row => row.title));
  assert.ok(!(await recent(guest)).has("Template:영문"));
  assert.ok((await recent(other)).has("Template:영문"));
  await read.set([allow]);
  assert.equal((await page(title)).content, secret);
  const exceptions = await recent(guest);
  assert.ok(exceptions.has(title) && !exceptions.has("Template:영문"));
  await ns.set([]);
  await read.set([]);
}

async function aclHistory({api, acl, save, create, page, admin, writer, other}) {
  const title = "ACL 판 기록", moved = "ACL 판 이동", content = "기준 원문\n둘째 줄";
  const history = (name, extra = "", actor = other) =>
    api("history?title=" + encodeURIComponent(name) + extra, actor);
  const latest = async name => (await api("page?revision=1&title=" + encodeURIComponent(name), other)).page;
  const revision = async (name, id) =>
    (await api("revision?" + new URLSearchParams({title:name, id}), other)).revision;
  const protect = (name, level, reason, status = 200) =>
    api("page/protection", admin, "PUT", {title:name, level, reason}, status);
  const recent = async (name, type) =>
    (await api("recent?details=1&type=" + type, other)).changes.filter(row => row.title === name);
  function checkAcl(row, permission, previous, deleted = 0) {
    assert.equal(row.previous_id, previous.id);
    assert.equal(row.rev_no, previous.rev_no + 1);
    assert.equal(row.editor, "담당자");
    assert.equal(row.delta, 0);
    assert.equal(row.is_deleted, deleted);
    assert.equal(row.acl_change.scope, "document");
    assert.equal(row.acl_change.permission, permission);
    assert.ok(row.acl_change.description.trim());
    assert.equal(typeof row.acl_change.reason, "string");
  }

  // A real ACL revision has a number and a source, but does not invalidate a pending edit.
  await save(title, writer, content, 200, {createOnly:true, summary:"ACL 변경"});
  const original = await latest(title);
  const proposal = await api("edit-request", writer, "POST", {
    title, content:"승인된 본문", consent:true, baseUpdatedAt:original.updated_at
  }, 201);
  const permission = "create_thread", doc = acl(title, permission);
  const ip = "198.51.100.72", rules = [rule("ip", "deny", ip), members];
  const changed = await api("acl", admin, "PUT", {
    title, scope:"document", permission, version:0, rules, reason:"회원 전용 토론"
  });
  const first = await history(title, "&include=content");
  assert.equal(first.total, 2);
  const [change, base] = first.revisions;
  checkAcl(change, permission, base);
  assert.equal(base.editor, "작성자");
  assert.ok(!base.acl_change, "a summary must not forge an ACL event");
  assert.equal(change.acl_change.reason, "회원 전용 토론");
  assert.equal(change.content, content);
  const saved = await revision(title, change.id);
  assert.deepEqual(saved.acl_change, change.acl_change);
  assert.equal(saved.content, content);
  const live = await latest(title);
  assert.equal(live.revisionId, change.id);
  assert.equal(live.updated_at, original.updated_at);
  assert.equal(live.content, content);
  const aclChanges = await recent(title, "acl");
  assert.deepEqual(aclChanges.map(r => [r.id, r.change_type, r.delta]), [[change.id, "acl", 0]]);
  assert.ok(!("content" in aclChanges[0]));
  for (const result of [first, saved, aclChanges, await api("recent")]) {
    assert.ok(!JSON.stringify(result).includes(ip), "public history must not disclose an ACL address");
  }
  await doc.put([deny], 0, admin, 409);
  await doc.put(rules, changed.version);
  assert.equal((await history(title)).total, 2, "stale and unchanged ACL writes leave no revision");

  // An insert failure must not persist either the ACL change or the protection change.
  const prior = await doc.get();
  db.exec(`CREATE TRIGGER fail_acl_revision BEFORE INSERT ON revisions
    BEGIN SELECT RAISE(ABORT, 'ACL revision failure'); END`);
  try {
    await doc.put([deny], prior.version, admin, 500);
    await protect(title, "admin", "롤백 시험", 500);
  } finally {
    db.exec("DROP TRIGGER fail_acl_revision");
  }
  const afterFailure = await doc.get();
  assert.deepEqual(afterFailure.rules, prior.rules);
  assert.deepEqual(afterFailure.log, prior.log);
  assert.equal(afterFailure.version, prior.version);
  assert.equal(afterFailure.fixedProtection, "none");
  assert.equal((await history(title)).total, 2);

  await protect(title, "registered", "회원만 편집");
  const log = await history(title, "&type=acl");
  assert.equal(log.total, 2);
  const [protection, oldChange] = log.revisions;
  checkAcl(protection, "edit", change);
  assert.equal(protection.acl_change.reason, "회원만 편집");
  assert.equal(oldChange.id, change.id);
  assert.equal((await revision(title, protection.id)).content, content);
  assert.equal((await latest(title)).revisionId, protection.id);
  assert.equal((await latest(title)).updated_at, original.updated_at);
  assert.deepEqual((await history(title, "&type=acl&limit=1&offset=1")).revisions.map(r => r.id), [change.id]);
  assert.equal((await history(title, "&type=acl&number=1")).revMissing, true);
  assert.deepEqual((await history(title, "&type=title")).revisions.map(r => r.id), [base.id]);
  assert.equal((await recent(title, "edit")).length, 0);
  const pending = (await api("discussion-requests?id=" + proposal.id, admin)).requests[0];
  assert.equal(pending.stale, false);
  await api("edit-request", admin, "PATCH", {id:proposal.id, action:"accept"});
  assert.equal((await page(title)).content, "승인된 본문");

  // Moving carries old ACL revisions. A later ACL change cannot resurrect a deleted page.
  await save(moved, admin, "승인된 본문", 200, {originalTitle:title});
  assert.deepEqual((await history(moved, "&type=acl")).revisions.map(r => r.id), [protection.id, change.id]);
  await api("page?title=" + encodeURIComponent(moved), admin, "DELETE", {reason:"정리"});
  const marker = (await history(moved)).revisions[0];
  assert.equal(marker.is_deleted, 1);
  await protect(moved, "none", "", 404);
  await acl(moved, permission).set([deny]);
  const archive = await history(moved);
  assert.equal(archive.deleted, true);
  assert.equal(await page(moved), null);
  const deletedChange = archive.revisions[0];
  checkAcl(deletedChange, permission, marker, 1);
  assert.equal((await revision(moved, deletedChange.id)).content, "");
  assert.deepEqual((await recent(moved, "acl")).map(r => r.id), [deletedChange.id, protection.id, change.id]);
  assert.deepEqual((await recent(moved, "delete")).map(r => r.id), [marker.id]);
  await api("revision/restore", admin, "POST", {title:moved, id:deletedChange.id}, 400);
  await api("revision/restore", admin, "POST", {title:moved, id:change.id});
  assert.equal((await page(moved)).content, content);
  assert.equal((await history(moved)).revisions[0].restored_no, change.rev_no);
  assert.deepEqual((await acl(moved, permission).get()).rules, [deny], "restoring content must not roll back the ACL");

  const missing = "ACL 판 미생성";
  const missingAcl = acl(missing, "edit");
  await missingAcl.set([members]);
  assert.ok((await missingAcl.get()).log.length);
  assert.equal(await page(missing), null);
  const empty = await history(missing);
  assert.equal(empty.total, 0);
  assert.equal(empty.deleted, false);
  assert.equal((await recent(missing, "acl")).length, 0);
  await create(missing);
  assert.equal((await history(missing)).revisions[0].rev_no, 1);

  // Imported pages without any revisions need a baseline for comparison and Blame.
  const imported = "ACL 판 이관";
  db.prepare("INSERT INTO pages (title, content, created_at, updated_at) VALUES (?, ?, '2020-01-01', '2020-01-01')")
    .run(imported, content);
  await acl(imported, "move").set([writerOnly]);
  const [onImport, baseline] = (await history(imported, "&include=content")).revisions;
  assert.equal(baseline.content, content);
  assert.ok(!baseline.acl_change);
  assert.equal(onImport.content, content);
  checkAcl(onImport, "move", baseline);
}

async function ruleDetails({api, acl, create, page, admin, writer, other, save}) {
  const title = "사용자:작성자";
  await create(title);
  const local = acl(title, "edit"), namespace = acl(title, "edit", "namespace");
  await namespace.set([rule("self")]);
  assert.equal((await page(title, writer)).canEdit, true);
  assert.equal((await page(title, other)).canEdit, false);
  assert.equal((await api("history?title=" + title)).total, 1, "namespace writes cannot add arbitrary page revisions");
  const own = await namespace.get();
  assert.equal(own.log[0].after[0].condition, "self");
  assert.equal((await acl("User:별칭", "edit", "namespace").get()).log[0].id, own.log[0].id);
  await namespace.set([]);
  await local.set([rule("member15")]);
  assert.equal((await page(title, writer)).canEdit, false);
  const joined = db.prepare("SELECT created_at FROM users WHERE username='작성자'").get().created_at;
  const update = db.prepare("UPDATE users SET created_at = ? WHERE username='작성자'");
  try {
    update.run(new Date(Date.now() - 15 * 86400000).toISOString());
    assert.equal((await page(title, writer)).canEdit, true);
    assert.equal((await page(title, other)).canEdit, false);
  } finally { update.run(joined); }
  const exceptWriter = {...writerOnly, negated:true};
  const edit = await local.set([exceptWriter, rule("user", "deny", "작성자")]);
  assert.equal((await page(title, writer)).canEdit, false);
  assert.equal((await page(title, other)).canEdit, true);
  await local.put([{...allow, negated:"false"}], edit.version, admin, 400);
  const read = acl(title, "read");
  await read.set([{...allow, negated:true}]);
  await api("history?title=" + title, other, "GET", undefined, 403);
  assert.ok(!JSON.stringify(await api("recent?details=1&type=acl")).includes(title));
  await read.set([]);
  await local.set([]);
  const target = {title, scope:"document", permission:"move"};
  const query = "acl?" + new URLSearchParams(target);
  const legacy = {user:"이전 담당자", at:"2026-01-01", count:0};
  db.prepare("INSERT INTO wiki_acl VALUES ('document', ?, 'move', '[]', 1, ?)").run(title, JSON.stringify([legacy]));
  const put = (version, rules, reason, status) => api("acl", admin, "PUT", {...target, version, rules, reason}, status);
  await put(1, [members], "가".repeat(151), 400);
  await api(query + "&before=bad", admin, "GET", undefined, 400);
  let changed;
  for (let version = 1; version <= 33; version++) {
    changed = await put(version, version % 2 ? [members] : [], "확인 203.0.113.19");
  }
  assert.equal(changed.hasMore, true);
  assert.equal(changed.log.length, 30);
  assert.equal(changed.log[0].version, 34);
  assert.deepEqual(changed.log[0].before, []);
  assert.deepEqual(changed.log[0].after, [members]);
  assert.ok(!JSON.stringify(changed.log).includes("203.0.113.19"));
  const older = query + "&before=" + changed.log.at(-1).id;
  const tail = await api(older, admin);
  assert.equal(tail.hasMore, false);
  assert.deepEqual(tail.log.slice(0, 3).map(change => change.version), [4, 3, 2]);
  assert.deepEqual(tail.log.at(-1), legacy);
  for (const actor of [guest, other]) assert.deepEqual((await api(older, actor)).log, []);
  const last = (await api("history?title=" + title + "&type=acl&limit=1")).revisions[0];
  assert.match(last.acl_change.description, /insert,move,allow,perm:member/);
  assert.ok(!JSON.stringify(last).includes("203.0.113.19"));
  // An expired rule on a title that has never existed cannot stop an unrelated move.
  const targetTitle = "미리 설정한 이름";
  const targetAcl = acl(targetTitle, "read");
  await targetAcl.set([rule("everyone", "deny", "", new Date(Date.now() + 60000).toISOString())]);
  db.prepare("UPDATE wiki_acl SET rules=json_set(rules, '$[0].expiresAt','2000-01-01T00:00:00.000Z') WHERE target=?").run(targetTitle);
  await save(targetTitle, admin, "이동 본문", 200, {originalTitle:title});
  assert.equal((await page(targetTitle, other)).content, "이동 본문");
  assert.equal((await acl(targetTitle, "move").get()).log[0].id, changed.log[0].id);
  assert.equal((await acl(title, "move").get()).log.length, 0);
}

async function protectionAcl({api, request, acl, create, page, save, writer, other, admin}) {
  const title = "편집 보호와 문서 ACL";
  await create(title);
  const edit = acl(title, "edit");
  const stored = () => {
    const row = db.prepare("SELECT rules, version FROM wiki_acl WHERE scope='document' AND target=? AND permission='edit'").get(title);
    return {rules:JSON.parse(row.rules), version:row.version};
  };
  const protect = (level, actor = admin, status = 200) => api("page/protection", actor, "PUT",
    {title, level, reason:"보호 동기화"}, status);
  const history = async () => (await api("history?title=" + encodeURIComponent(title) + "&type=acl")).revisions;
  const fixed = condition => ({...rule(condition, "namespace"), fixed:true});
  await protect("admin", writer, 403);
  await protect("registered");
  assert.deepEqual(stored(), {rules:[fixed("member")], version:1});
  assert.deepEqual((await edit.get()).rules, stored().rules);
  await save(title, guest, "거부", 403);
  assert.equal((await page(title, writer)).canEdit, true);
  await protect("registered");
  assert.equal(stored().version, 1);
  assert.equal((await history()).length, 1);
  await protect("admin");
  assert.deepEqual(stored(), {rules:[fixed("admin")], version:2});
  await edit.put([allow], 1, admin, 409);
  await save(title, writer, "거부", 403);
  const html = await (await request("w/" + encodeURIComponent(title), guest)).text();
  assert.doesNotMatch(html, /id="protection-(notice|status)"/);
  assert.match(html, /id="page-protection"/);
  await protect("none");
  assert.deepEqual(stored(), {rules:[], version:3});
  assert.equal((await page(title, guest)).canEdit, true);
  assert.equal((await history()).length, 3);

  // The protection selector never replaces hand-written rules or changes another permission.
  await edit.set([writerOnly]);
  await protect("registered");
  const saved = await edit.get();
  assert.deepEqual(saved.rules, [{...rule("member", "deny"), negated:true, fixed:true}, writerOnly]);
  assert.deepEqual(saved.log[0].after, stored().rules);
  assert.deepEqual(saved.log[0].before, [writerOnly]);
  assert.equal((await page(title, writer)).canEdit, true);
  assert.equal((await page(title, other)).canEdit, false);
  await protect("admin");
  assert.equal((await page(title, writer)).canEdit, false);
  await protect("none");
  assert.deepEqual(stored().rules, [writerOnly]);
  assert.equal((await page(title, writer)).canEdit, true);
  assert.equal((await page(title, other)).canEdit, false);
  assert.equal((await acl(title, "read").get()).version, 0);

  // Old records keep enforcing the same protection before and after first apply.
  const legacy = "기존 편집 보호 마이그레이션";
  await create(legacy);
  db.prepare("INSERT INTO page_protections VALUES (?, 'registered', '', '담당자', ?)").run(legacy, new Date().toISOString());
  const legacyEdit = acl(legacy, "edit");
  assert.deepEqual((await legacyEdit.get()).rules, [fixed("member")]);
  await api("page/protection", admin, "PUT", {title:legacy, level:"registered"});
  assert.equal((await legacyEdit.get()).version, 1);
  await legacyEdit.set([rule("everyone", "allow", "", new Date(Date.now() + 60000).toISOString())]);
  assert.equal((await page(legacy, guest)).canEdit, false);
  db.prepare("UPDATE wiki_acl SET rules=json_set(rules, '$[1].expiresAt','2000-01-01T00:00:00.000Z') WHERE target=?").run(legacy);
  assert.deepEqual((await legacyEdit.get()).rules, [fixed("member")]);
  assert.equal((await page(legacy, writer)).canEdit, true);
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

async function aliasWrites({api, acl, save, create, admin, writer}) {
  const owner = {...writer, "CF-Connecting-IP": "192.0.2.125"};
  const source = "과거 토론 제목", target = "현재 토론 제목";
  await create(source);
  const topic = {pageTitle: source, title: "제목 이동 토론", body: "내용"};
  const {id} = await api("discussions", owner, "POST", topic, 201);
  const reply = {id, body: "댓글"};
  const post = await api("discussion/reply", owner, "POST", reply, 201);
  const proposal = {title: source, content: "제안", consent: true};
  const edit = await api("edit-request", owner, "POST", proposal, 201);
  await save(target, admin, "원문", 200, {originalTitle: source});
  // Simulate moves predating the migration of associated titles.
  db.prepare("UPDATE discussions SET page_title = ? WHERE id = ?").run(source, id);
  db.prepare("UPDATE edit_requests SET page_title = ? WHERE id = ?").run(source, edit.id);
  const topicPath = "discussion?id=" + id, requestPath = "discussion-requests?id=" + edit.id;
  const controls = async allowed => {
    assert.equal((await api("discussions?title=" + source, owner)).canCreate, allowed);
    const {discussion} = await api(topicPath, owner);
    assert.equal(discussion.canManageThread, allowed);
    assert.equal(discussion.canReply, allowed);
    const [item] = (await api(requestPath, owner)).requests;
    assert.equal(item.canEdit, allowed);
    assert.equal(item.canClose, allowed);
  };
  const rules = async (title, values) => {
    for (const permission of ["create_thread", "write_thread_comment", "edit_request"]) {
      await acl(title, permission).set(values);
    }
  };
  // The target's write rules apply even when all reads are public.
  await rules(target, [deny]);
  await controls(false);
  await api("discussion", owner, "PATCH", {id, action:"close"}, 403);
  await api("discussion/reply", owner, "POST", reply, 403);
  await api("discussion/post", owner, "PATCH", {id: post.id, body:"수정"}, 403);
  await api("discussion/post?id=" + post.id, owner, "DELETE", undefined, 403);
  await api("edit-request", owner, "PATCH", {id: edit.id, action:"reject"}, 403);
  assert.equal((await api(topicPath, admin)).discussion.canReply, true);
  await rules(target, [writerOnly]);
  await controls(true);
  await api("discussion/reply", owner, "POST", reply, 201);
  await api("edit-request", owner, "PATCH", {id: edit.id, action:"reject"});
  await rules(source, [deny]);
  await controls(false);
  assert.equal((await api(requestPath, owner)).requests[0].canReopen, false);
  await api("edit-request", owner, "PATCH", {id: edit.id, action:"reopen"}, 403);
  await rules(source, []);
  await rules(target, []);
  await acl(target, "read").set([deny]);
  for (const path of [topicPath, requestPath]) {
    assert.equal((await api(path, owner, "GET", undefined, 403)).code, "READ_DENIED");
  }
  const listed = async actor => (await api("discussions?preview=1", actor)).discussions.some(row => row.id === id);
  assert.equal(await listed(owner), false, "old title must not expose a hidden target");
  assert.equal(await listed(admin), true);
  await acl(target, "read").set([]);
  assert.equal(await listed(owner), true);
  await acl(source, "read").set([deny]);
  assert.equal(await listed(owner), false, "independent alias restriction must also apply");
  await acl(source, "read").set([]);
}

test().catch(error => { console.error(String(error)); process.exitCode = 1; }).finally(() => db.close());
