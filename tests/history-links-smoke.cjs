const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { buildSync } = require("esbuild");

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/schema.sql", "utf8"));
function prepare(sql, args = []) {
  const stmt = db.prepare(sql);
  return {
    bind(...values) { return prepare(sql, values); },
    first() { return stmt.get(...args) ?? null; },
    all() { return { results: stmt.all(...args) }; },
    run() {
      const { changes, lastInsertRowid } = stmt.run(...args);
      return { success: true, meta: { changes, last_row_id: lastInsertRowid } };
    }
  };
}

async function test() {
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node",
    format: "esm", write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: { prepare },
    ASSETS: { fetch: async () => new Response(readFileSync("index.html"), { headers: { "Content-Type": "text/html" } }) }
  };
  function request(path, method = "GET") {
    const req = new Request("https://wiki.example/" + path, {method, headers: {"CF-Connecting-IP": "192.0.2.100"}});
    return worker.fetch(req, env);
  }
  async function api(route, params, expected = 200) {
    const path = "api/" + route + "?" + new URLSearchParams(params);
    const res = await request(path);
    if (expected === "4xx") assert.ok(res.status >= 400 && res.status < 500, path + " returned " + res.status);
    else assert.equal(res.status, expected, path);
    const data = await res.json();
    if (!res.ok) {
      for (const key of ["revisions", "revision", "selected", "older"]) assert.ok(!(key in data), path);
    }
    return data;
  }
  const history = (title, options, status) => api("history", {title, ...options}, status);
  const title = "시험/판 #1 & 2", other = "다른 글", now = new Date().toISOString();
  const file = "파일:첫 그림.png", otherFile = "파일:둘째 그림.png";
  const page = db.prepare("INSERT INTO pages(title,content,created_at,updated_at) VALUES(?,?,?,?)");
  const edit = db.prepare("INSERT INTO revisions(title,content,created_at) VALUES(?,?,?)");
  for (const name of [title, other, file]) page.run(name, "fixture-" + name, now, now);
  // Interleave another document so global IDs and visible revision numbers differ.
  for (const name of [title, other, title, title, title, title, file]) edit.run(name, "fixture-" + name, now);
  const {revisions} = await history(title);
  assert.deepEqual(revisions.map(row => row.rev_no), [5, 4, 3, 2, 1]);
  assert.equal(new Set(revisions.map(row => row.uuid)).size, revisions.length);
  for (const [i, row] of revisions.entries()) {
    assert.match(row.uuid, /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i);
    assert.equal(row.previous_uuid, revisions[i + 1]?.uuid ?? null);
    assert.equal((await api("revision", {title, id:row.id})).revision.uuid, row.uuid);
  }
  const [, , target, prior, first] = revisions;
  const {uuid} = target;
  const single = await history(title, {uuid, limit:1});
  assert.deepEqual(single.revisions.map(row => row.id), [target.id]);
  assert.deepEqual(single.selected, {id:target.id, uuid, previous_id:prior.id, previous_uuid:prior.uuid});
  assert.equal(single.older, null);
  const pair = await history(title, {uuid, olduuid:first.uuid, limit:1});
  assert.deepEqual(pair.older, {id:first.id, uuid:first.uuid});
  assert.deepEqual(pair.selected, single.selected);
  const numbers = async options => (await history(title, {number:2, limit:2, ...options})).revisions.map(r => r.rev_no);
  assert.deepEqual(await numbers(), [2, 1]);
  assert.deepEqual(await numbers({until:1}), [3, 2]);

  const foreign = (await history(other)).revisions[0].uuid;
  for (const options of [{uuid:"malformed"}, {uuid:foreign}, {uuid, olduuid:foreign},
    {uuid, olduuid:"malformed"}, {uuid:first.uuid, olduuid:uuid}, {uuid, olduuid:uuid}]) {
    await history(title, options, "4xx");
  }

  await api("files"); // Initialize the image schema without uploading anything.
  const image = db.prepare("INSERT INTO images(id,filename,content_type,created_at,data_base64,owner) VALUES(?,?,'image/png',?,'YWJj','IP 192.0.2.100')");
  for (const name of [file, otherFile]) image.run(crypto.randomUUID(), name.slice(3), now);
  const [description, upload] = (await history(file)).revisions;
  const second = (await history(otherFile)).revisions[0];
  assert.equal(upload.id, -1);
  assert.equal(second.id, -1);
  assert.notEqual(upload.uuid, second.uuid);
  assert.equal(upload.previous_uuid, null);
  assert.equal(description.previous_uuid, upload.uuid);
  assert.equal((await api("revision", {title:file, id:-1})).revision.uuid, upload.uuid);
  assert.equal((await history(file, {uuid:upload.uuid})).selected.id, -1);
  assert.equal((await history(file, {uuid:description.uuid, olduuid:upload.uuid})).older.id, -1);
  await history(otherFile, {uuid:upload.uuid}, "4xx");

  // A previously shared URL must stop resolving as soon as read access is revoked.
  db.prepare("INSERT INTO wiki_acl VALUES ('document', ?, 'read', ?, 1, '[]')")
    .run(title, JSON.stringify([{condition:"everyone", action:"deny"}]));
  await history(title, {uuid}, 403);
  await history(title, {uuid, olduuid:first.uuid}, 403);
  await api("revision", {title, id:target.id}, 403);
  const encoded = encodeURIComponent(title);
  for (const kind of ["history", "w", "raw", "blame", "diff", "revert"]) {
    const query = kind === "history" ? "" : "?uuid=" + uuid + (kind === "diff" ? "&olduuid=" + first.uuid : "");
    const path = kind + "/" + encoded + query;
    for (const method of ["GET", "HEAD"]) {
      const res = await request(path, method);
      assert.equal(res.status, 200, method + " " + path);
      assert.match(res.headers.get("x-robots-tag"), /noindex/);
      assert.match(res.headers.get("content-type"), /^text\/html/);
      const html = await res.text();
      if (method === "HEAD") assert.equal(html, "");
      else {
        assert.match(html, /id="article"/);
        assert.doesNotMatch(html, /fixture-/);
      }
    }
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM revisions").get().n, 7);
  console.log("History URLs, UUID selection, pagination, file uploads and read restrictions passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
