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
let beforeBatch = null;
async function batch(statements) {
  if (beforeBatch) { const fn = beforeBatch; beforeBatch = null; fn(); }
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
    DB: {prepare, batch}, ADMIN_TOKEN: "history-test-only",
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
  const member = await account("작성자");
  const title = "파일:첫 그림.png", id = crypto.randomUUID();
  const query = "?title=" + encodeURIComponent(title);
  const history = (extra = "") => api("history" + query + extra);
  const page = () => api("page" + query + "&revision=1");
  const revision = async id => (await api("revision" + query + "&id=" + id)).revision;
  const restore = (id, actor = member, status = 200) =>
    api("revision/restore", actor, "POST", {id, title}, status);
  const save = (content, createOnly = false) => api("page", member, "PUT", {
    title, originalTitle:createOnly ? "" : title, createOnly, content, consent:true
  });
  const count = () => db.prepare("SELECT count(*) AS n FROM revisions WHERE title = ?").get(title).n;
  await api("files"); // initialize the image schema
  const upload = db.prepare("INSERT INTO images(id,filename,content_type,created_at,data_base64,owner) VALUES(?,?,'image/png',?,'YWJj',?)");
  upload.run(id, title.slice(3), new Date().toISOString(), "IP 192.0.2.153");
  db.prepare("INSERT INTO image_metadata(image_id,category,license,source) VALUES(?, '시험', 'CC0', '직접 제작')").run(id);
  const original = db.prepare("SELECT * FROM images WHERE id = ?").get(id);
  const metadata = db.prepare("SELECT * FROM image_metadata WHERE image_id = ?").get(id);
  const first = await history();
  assert.equal(first.total, 1);
  const row = first.revisions[0];
  assert.equal(row.id, -1);
  assert.equal(row.previous_id, null);
  assert.equal(row.rev_no, 1);
  assert.equal(row.is_upload, true);
  assert.equal(row.upload_key, id);
  assert.equal(row.editor, "비회원");
  assert.equal(row.is_admin, false);
  assert.equal(row.delta, 0);
  assert.equal(row.summary, "파일 첫 그림.png을 올림");
  assert.ok(!Object.hasOwn(row, "content"));
  const full = await revision(-1);
  assert.equal(full.content, "");
  assert.equal(full.image.key, id);
  assert.equal(full.image.size, 3);
  assert.doesNotMatch(JSON.stringify([first,full]), /192\.0\.2|owner|data_base64|YWJj/);
  assert.equal((await page()).revisionNumber, 1);
  assert.equal((await page()).page, null);
  await restore(-1, guest, 401);
  await restore(-1, member, 409);
  await api("revision?title=다른글&id=-1", guest, "GET", undefined, 404);
  await api("revision/restore", member, "POST", {title:"다른글", id:-1}, 404);
  assert.equal(count(), 0);
  await save("첫 설명", true);
  const edit = (await history()).revisions[0];
  assert.equal(edit.rev_no, 2);
  assert.equal(edit.previous_id, -1);
  assert.equal((await page()).page.revisionNumber, 2);
  assert.equal((await revision(edit.id)).image.key, id);
  assert.equal((await revision(edit.id)).rev_no, 2);
  assert.equal((await history("&type=acl")).total, 0);
  assert.deepEqual((await history("&type=title")).revisions.map(r => r.id), [-1]);
  assert.deepEqual((await history("&before=0&include=content")).revisions.map(r => [r.id, r.content]), [[-1,""]]);
  assert.equal((await history("&before=-1")).total, 1);
  assert.equal((await history("&before=-2")).total, 0);
  assert.equal((await history("&rev=-1&limit=1")).offset, 1);
  assert.equal((await history("&number=1")).offset, 1);
  assert.equal((await history("&number=9")).revMissing, true);
  const requestBody = {title, content:"새 설명", consent:true, summary:"설명 추가", publish:true};
  const proposal = await api("edit-request", member, "POST", requestBody, 201);
  const detail = async () => (await api("discussion-requests?id=" + proposal.id, member)).requests[0];
  assert.equal((await detail()).base.rev_no, 2);
  await api("edit-request", admin, "PATCH", {id:proposal.id, action:"accept"});
  assert.equal((await detail()).accepted.rev_no, 3);
  assert.equal((await page()).page.content, requestBody.content);
  await restore(-1);
  assert.equal((await page()).page.content, "");
  const reset = (await history()).revisions[0];
  assert.equal(reset.rev_no, 4);
  assert.equal(reset.restored_no, 1);
  assert.equal((await revision(reset.id)).restored_no, 1);
  await restore(-1, member, 409);
  await restore(edit.id);
  const restored = (await history()).revisions[0];
  assert.equal(restored.rev_no, 5);
  assert.equal(restored.restored_no, 2);
  assert.equal((await revision(restored.id)).restored_no, 2);
  assert.equal((await page()).page.content, "첫 설명");
  assert.deepEqual(db.prepare("SELECT * FROM images WHERE id = ?").get(id), original);
  assert.deepEqual(db.prepare("SELECT * FROM image_metadata WHERE image_id = ?").get(id), metadata);
  const insert = db.prepare("INSERT INTO revisions (title, content, editor, created_at) VALUES (?, '첫 설명', '작성자', ?)");
  for (let i=0; i<26; i++) insert.run(title, new Date().toISOString());
  assert.equal((await history("&limit=30")).revisions.length, 30);
  const last = await history("&offset=30&limit=30");
  assert.deepEqual(last.revisions.map(r => r.id), [-1]);
  assert.equal(last.total, 31);
  // A public nickname requires a real account with a public contribution.
  upload.run(crypto.randomUUID(), "회원.png", new Date().toISOString(), "작성자");
  upload.run(crypto.randomUUID(), "알수없음.png", new Date().toISOString(), "unverified@example.invalid");
  const uploader = async name => (await api("history?title=" + encodeURIComponent("파일:" + name + ".png"))).revisions[0].editor;
  assert.equal(await uploader("회원"), "작성자");
  assert.equal(await uploader("알수없음"), "");
  // Simulate a rename immediately before the restore batch.
  const previousCount = count();
  beforeBatch = () => db.prepare("UPDATE images SET filename='이동.png' WHERE id=?").run(id);
  await restore(-1, member, 409);
  db.prepare("UPDATE images SET filename=? WHERE id=?").run(title.slice(3), id);
  assert.equal(count(), previousCount);
  assert.equal((await page()).page.content, "첫 설명");
  await api("acl", admin, "PUT", {title, scope:"document", permission:"edit", version:0,
    rules:[{condition:"everyone",action:"deny"}]});
  await restore(-1, member, 403);
  await api("acl", admin, "PUT", {title, scope:"document", permission:"read", version:0,
    rules:[{condition:"everyone",action:"deny"}]});
  await api("history" + query, guest, "GET", undefined, 403);
  await api("revision" + query + "&id=-1", guest, "GET", undefined, 403);
  assert.equal(await uploader("회원"), "");
  console.log("File history numbering, filters, source, privacy, edit requests, restores, move races and ACLs passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
