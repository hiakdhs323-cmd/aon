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
async function test() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: {prepare, batch}, ADMIN_TOKEN: "stars-local-only",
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
    assert.equal(res.headers.get("cache-control"), "no-store");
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
  const admin = {"X-AonWiki-Admin-Token": env.ADMIN_TOKEN};
  const first = await account("하나");
  const second = await account("둘째");
  const title = "별표 테스트";
  const moved = "옮긴 문서";
  const front = "아온위키:대문";
  const query = name => "?title=" + encodeURIComponent(name);
  const get = (actor, name = title, status = 200) => api("star" + query(name), actor, "GET", undefined, status);
  const put = (actor, name, starred, status = 200) => api("star", actor, "PUT", {title:name, starred}, status);
  const list = async actor => (await api("stars", actor)).items;
  const save = (name, originalTitle, status) => api("page", admin, "PUT", {
    title:name, originalTitle, content:"본문", consent:true, createOnly:!originalTitle
  }, status);
  const remove = name => api("page" + query(name), admin, "DELETE");
  async function checkReader(name, actor, expectedCount, expectedStarred, deleted = false) {
    for (const route of ["page", "render"]) {
      const data = await api(route + query(name), actor);
      assert.equal(data.starCount, expectedCount);
      assert.equal(data.starred, expectedStarred);
      assert.equal(data.deleted, deleted);
      if (deleted) assert.equal(data.page, null);
      else {
        assert.equal(data.page.starCount, expectedCount);
        assert.equal(data.page.starred, expectedStarred);
      }
    }
    const res = await request("w/" + encodeURIComponent(name), actor);
    assert.equal(res.status, deleted ? 404 : 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const html = await res.text();
    const state = JSON.parse(html.match(/<script id="aonwiki-ssr-state"[^>]*>(.*?)<\/script>/s)[1]);
    assert.equal(state.starCount, expectedCount);
    assert.equal(state.starred, expectedStarred);
    assert.equal(html.match(/<span id="save-page-count">(\d+)<\/span>/)?.[1], String(expectedCount));
    assert.equal(html.match(/<button id="save-page"[^>]*aria-pressed="(\w+)"/)?.[1], String(expectedStarred));
  }

  for (const actor of [guest, admin, {Cookie: "invalid=1"}]) {
    await api("stars", actor, "GET", undefined, 401);
    await put(actor, title, true, 401);
  }
  assert.deepEqual(await list(first), []);
  await put(first, title, true, 404);
  await put(first, "", true, 400);
  await put(first, title, "false", 400);
  await put({...first, "X-AonWiki-Request":"0"}, title, true, 403);
  await save(title);
  await checkReader(title, guest, 0, false);
  assert.deepEqual(await put(first, title, true), {title, count:1, starred:true});
  const [original] = await list(first);
  assert.ok(Number.isFinite(Date.parse(original.starredAt)));
  await put(first, title, true);
  assert.deepEqual(await list(first), [original]);
  assert.deepEqual(await list(second), []);
  // Even on a shared render cache hit, only the current account is marked.
  await checkReader(title, first, 1, true);
  await checkReader(title, second, 1, false);
  assert.deepEqual(await get(admin), {title, count:1, starred:false});
  await put(second, title, true);
  assert.deepEqual(await get(guest), {title, count:2, starred:false});
  await checkReader(title, guest, 2, false);
  await put(first, front, true);
  await checkReader(front, first, 1, true);
  await checkReader(front, guest, 1, false);
  assert.deepEqual((await list(first)).map(item => item.title), [front, title]);
  assert.deepEqual((await list(second)).map(item => item.title), [title]);
  const firstId = db.prepare("SELECT id FROM users WHERE username = ?").get("하나").id;
  assert.deepEqual((await api("stars?user_id=" + firstId, second)).items, await list(second));
  assert.doesNotMatch(JSON.stringify(await list(first)), /user_id|username|token_hash|하나|둘째/);

  await save(moved, title);
  assert.deepEqual(await get(first), {title:moved, count:2, starred:true});
  assert.deepEqual((await list(first)).map(item => item.title), [moved, front]);
  assert.equal((await list(first))[0].starredAt, original.starredAt);
  await remove(moved);
  const [deleted] = await list(second);
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.count, 2);
  assert.equal(deleted.updatedAt, db.prepare("SELECT created_at FROM revisions WHERE title=? ORDER BY id DESC LIMIT 1").get(moved).created_at);
  await checkReader(moved, first, 2, true, true);
  await put(second, moved, false);
  assert.deepEqual(await put(second, moved, false), {title:moved, count:1, starred:false});
  await put(second, moved, true, 404);
  await save("다른 문서");
  await save(moved, "다른 문서", 409);
  await save(moved);
  await checkReader(moved, first, 1, true);
  await checkReader(moved, second, 1, false);

  // A reader denied by title cannot access totals via aliases, HTML or lists.
  await api("acl", admin, "PUT", {title:moved, scope:"document", permission:"read",
    version:0, rules:[{condition:"user", value:"둘째", action:"allow"}]});
  for (const name of [title, moved]) {
    assert.equal((await get(first, name, 403)).count, undefined);
    await get(guest, name, 403);
    await put(first, name, false, 403);
    for (const route of ["page", "render"]) {
      assert.equal((await api(route + query(name), first, "GET", undefined, 403)).starCount, undefined);
    }
    const res = await request("w/" + encodeURIComponent(name), first);
    assert.equal(res.status, 403);
    assert.doesNotMatch(await res.text(), /id="aonwiki-ssr-state"/);
  }
  assert.deepEqual((await list(first)).map(item => item.title), [front]);
  assert.deepEqual(await put(second, title, true), {title:moved, count:2, starred:true});
  await remove(moved);
  assert.deepEqual((await list(first)).map(item => item.title), [front]);
  assert.equal((await list(second))[0].deleted, true);
  // A real image supports document actions without a placeholder page.
  const id = crypto.randomUUID();
  const image = "파일:연습.png", renamed = "파일:나무.png", final = "파일:열매.png";
  db.prepare("INSERT INTO images (id, filename, content_type, data_base64, owner, created_at) VALUES(?, ?, 'image/png', '', '하나', ?)")
    .run(id, image.slice(3), new Date().toISOString());
  const rename = (actor, name, status) => api("file", actor, "PATCH", {id, filename:name.slice(3)}, status);
  const topic = (pageTitle, status = 201) => api("discussions", first, "POST",
    {pageTitle, title:"파일 토론", body:"첫 글"}, status);
  const titleOf = id => db.prepare("SELECT page_title FROM discussions WHERE id = ?").get(id).page_title;
  const history = name => db.prepare("SELECT id, content, editor FROM revisions WHERE title = ? ORDER BY id").all(name);
  const current = () => "파일:" + db.prepare("SELECT filename FROM images WHERE id = ?").get(id).filename;
  await put(first, "파일:누락.png", true, 404);
  await topic("파일:누락.png", 404);
  assert.deepEqual(await put(first, "File:연습.PNG", true), {title:image,count:1,starred:true});
  assert.equal((await list(first)).find(item => item.title === image).deleted, false);
  const originalThread = await topic(image);
  const another = await topic(front);
  await api("discussion", admin, "PATCH", {id:another.id, action:"move", pageTitle:image});
  assert.equal(titleOf(another.id), image);
  await rename(second, renamed, 403);
  await rename(first, renamed);
  assert.equal(titleOf(originalThread.id), renamed);
  assert.deepEqual(await get(first,image), {title:renamed,count:1,starred:true});
  assert.deepEqual(history(renamed).map(r => [r.content, r.editor]), [["", "하나"]]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pages WHERE title = ?").get(renamed).n, 0);
  await save(renamed);
  const authored = history(renamed);
  assert.equal(authored.length, 2);
  assert.equal(authored[1].content, "본문");
  const oldNameThread = await topic(image);
  assert.equal(titleOf(oldNameThread.id), renamed);
  await save("파일:중복.png");
  await rename(first, "파일:중복.png", 409);
  assert.equal(current(), renamed);
  assert.equal(titleOf(oldNameThread.id), renamed);
  // A failure at the last write must roll back the title, the old name
  // reservation, edits, existing threads and subscriptions together.
  db.exec("CREATE TRIGGER stop_move BEFORE UPDATE OF filename ON images BEGIN SELECT RAISE(ABORT,'simulated rename failure'); END");
  await rename(first, final, 500);
  db.exec("DROP TRIGGER stop_move");
  assert.equal(current(), renamed);
  assert.equal(titleOf(oldNameThread.id), renamed);
  assert.deepEqual(history(renamed), authored);
  assert.deepEqual(await get(first,image), {title:renamed,count:1,starred:true});
  await rename(first, final);
  const forward = history(final);
  assert.deepEqual(forward.slice(0, -1), authored);
  assert.equal(forward.at(-1).content, "본문");
  assert.equal(forward.at(-1).editor, "하나");
  assert.deepEqual(history(renamed), []);
  assert.equal(titleOf(oldNameThread.id), final);
  assert.deepEqual(await get(first,renamed), {title:final,count:1,starred:true});
  await rename(first, renamed);
  assert.deepEqual(history(renamed).slice(0, -1), forward);
  assert.deepEqual(db.prepare("SELECT old_title, new_title FROM file_moves ORDER BY revision_id").all()
    .map(row => [row.old_title, row.new_title]), [[image, renamed], [renamed, final], [final, renamed]]);
  assert.equal(titleOf(originalThread.id), renamed);
  await api("acl", admin, "PUT", {title:renamed, scope:"document", permission:"move",
    version:0, rules:[{condition:"everyone",action:"deny"}]});
  await rename(first, final, 403);
  assert.equal(current(), renamed);
  await rename(admin, final);
  await rename(first, renamed, 403);
  assert.equal(current(), final);
  assert.equal(titleOf(originalThread.id), final);
  await api("acl", admin, "PUT", {title:final, scope:"document", permission:"read",
    version:0, rules:[{condition:"user",value:"둘째",action:"allow"}]});
  await get(first, image, 403);
  await topic(image, 403);
  assert.equal((await list(first)).some(item => item.title === final), false);
  console.log("File stars, threads, aliases, title collisions, authorization and description history passed.");
  await api("logout", first, "POST", {});
  await api("stars", first, "GET", undefined, 401);
  await put(first, front, false, 401);
  console.log("Account stars, SSR, cache isolation, moves, deletion, recreation and ACLs passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
