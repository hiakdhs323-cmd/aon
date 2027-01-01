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
  const {initialFileSource, parseFileSource} = await import("../worker/src/file-source.js");
  const starter = initialFileSource({});
  assert.equal(starter, "[include(틀:이미지 라이선스/라이선스 모름)]\n[[분류:파일/미분류]]\n출처: (가능한 경우 남겨주세요)");
  assert.deepEqual(parseFileSource(starter), {license:"", source:"", body:"[[분류:파일/미분류]]"});
  const input = {license:"기타 (출처 및 설명 참고)", category:"파일/사진", source:"직접 제작\n[[분류:무관]]\n[include(틀:예시)]"};
  assert.deepEqual(parseFileSource(initialFileSource(input)), {
    license:input.license, source:input.source, body:"[[분류:파일/사진]]"
  });
  const example = "{{{\n" + starter + "\n}}}\n[include(틀:일반)]";
  assert.equal(parseFileSource(example).body, example);
  assert.equal(parseFileSource("출처: [[https://example.com|링크]]").body, "출처: [[https://example.com|링크]]");
  const { outputFiles } = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: { ".wasm": "binary" }
  });
  const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const env = {
    DB: {prepare, batch}, ADMIN_TOKEN: "edit-test-only",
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
  const other = await account("일반회원");
  const title = "파일:첫 그림.png", id = crypto.randomUUID();
  const query = "?title=" + encodeURIComponent(title);
  const history = (extra = "") => api("history" + query + extra);
  const page = actor => api("page" + query + "&revision=1", actor);
  const revision = async id => (await api("revision" + query + "&id=" + id)).revision;
  const restore = (id, actor = member, status = 200) =>
    api("revision/restore", actor, "POST", {id, title}, status);
  const save = (content, createOnly = false) => api("page", member, "PUT", {
    title, originalTitle:createOnly ? "" : title, createOnly, content, consent:true
  });
  await api("files");
  db.prepare("INSERT INTO images(id,filename,content_type,created_at,data_base64,owner) VALUES(?,?,'image/png',?,'YWJj',?)")
    .run(id, title.slice(3), new Date().toISOString(), "작성자");
  db.prepare("INSERT INTO image_metadata(image_id,category,license,source,summary) VALUES(?,'원래분류','CC0','기존출처','업로드요약')")
    .run(id);
  const uploads = () => db.prepare("SELECT * FROM images JOIN image_metadata ON id = image_id WHERE id = ?").get(id);
  const snapshot = uploads();
  const get = () => api("render" + query);
  const preview = (content, name = title) => api("render", member, "POST", {title:name, content});
  const search = async (q, scope = "all") => (await api("pages?" + new URLSearchParams({q, scope, namespace:"파일", page:1, snippets:1}))).files;
  const inCategory = async name => (await api("category?name=" + encodeURIComponent(name))).pages.some(row => row.title === title);
  const categories = async () => (await api("categories")).categories.map(row => row.name);
  const article = async () => {
    const response = await request("w/" + encodeURIComponent(title), guest);
    assert.equal(response.status, 200);
    const html = await response.text();
    return html.match(/<article id="article"[^>]*>([\s\S]*?)<\/article>/)[1];
  };
  const edited = [
    "[include(틀:이미지 라이선스/CC BY-SA 4.0)]",
    "[[분류:파일/프로필 이미지]]",
    "출처: 직접 제작 <b>원본</b>",
    "그림의 새 설명입니다."
  ].join("\n");
  const details = {license:"CC BY-SA 4.0", source:"직접 제작 <b>원본</b>"};
  const check = data => {
    assert.deepEqual(data.metadata.fileDetails, details);
    assert.deepEqual(data.metadata.categories, ["파일/프로필 이미지"]);
    assert.match(data.html, /새 설명/);
    assert.doesNotMatch(data.html, /이미지 라이선스|직접 제작|기존출처|CC BY-SA/);
  };
  assert.equal((await get()).image.source, "기존출처");
  assert.equal((await page()).page, null);
  assert.equal((await page()).canRenameImage, false);
  assert.equal((await page(member)).canRenameImage, true);
  assert.equal((await page(other)).canRenameImage, false);
  assert.equal((await page(admin)).canRenameImage, true);
  assert.equal((await api("page" + query, member)).canRenameImage, undefined);
  assert.equal((await get()).canRenameImage, undefined);
  assert(!("owner" in (await page(member)).image));
  assert(await inCategory("파일/원래분류"));
  check(await preview(edited));
  // A title alone does not confer the file-header syntax.
  assert.equal((await preview(edited, "파일:없는.png")).metadata.fileDetails, undefined);
  assert.equal((await page()).page, null);
  await save(edited, true);
  check(await get());
  const initialEdit = (await history()).revisions[0];
  const origin = await page();
  assert.equal((await page(member)).canRenameImage, true);
  assert.equal(origin.page.content, edited);
  assert.equal(origin.page.revisionNumber, 2);
  assert.equal(origin.image.source, "기존출처");
  const rendered = await article();
  assert.match(rendered, /media-full-image/);
  assert.match(rendered, /CC BY-SA 4.0/);
  assert.match(rendered, /직접 제작 &lt;b&gt;원본&lt;\/b&gt;/);
  assert.doesNotMatch(rendered, /<b>원본|이미지 라이선스|기존출처/);

  for (const q of ["기존출처","원래분류","CC0"]) assert.deepEqual(await search(q), []);
  for (const q of ["직접제작","프로필 이미지","CC BY-SA","업로드요약","새 설명"]) {
    const files = await search(q);
    assert.equal(files.length, 1, q);
    assert.equal(files[0].source, details.source);
    assert.equal(files[0].license, details.license);
    assert.equal(files[0].category, "프로필 이미지");
    assert.equal(files[0].summary, "업로드요약");
    assert.doesNotMatch(files[0].snippet, /이미지 라이선스|직접 제작/);
  }
  assert.match((await search("CC BY-SA", "raw"))[0].snippet, /이미지 라이선스/);
  assert(!await inCategory("파일/원래분류"));
  assert(await inCategory("파일/프로필 이미지"));
  assert(!(await categories()).includes("파일/원래분류"));

  // Header-only changes may share a cached body, but never share metadata.
  const another = edited.replace("CC BY-SA 4.0", "라이선스 모름").replace(details.source, "(가능한 경우 남겨주세요)");
  assert.deepEqual((await preview(another)).metadata.fileDetails, {license:"", source:""});
  check(await get());
  const long = edited + "\n" + "길다 ".repeat(2100);
  await save(long);
  const result = await get();
  assert.equal(result.page.content, "");
  assert.deepEqual(result.metadata.fileDetails, details);
  assert.ok(result.clientRender && result.clientRender.source.includes("길다"));
  assert.doesNotMatch(result.clientRender.source, /이미지 라이선스|직접 제작/);
  assert.deepEqual((await preview(long)).metadata.fileDetails, details);
  await save("본문만 남깁니다.");
  assert.deepEqual((await get()).metadata.fileDetails, {license:"",source:""});
  assert(!await inCategory("파일/프로필 이미지"));
  assert(!await inCategory("파일/원래분류"));
  assert.deepEqual(await search("기존출처"), []);
  assert.equal((await search("업로드요약"))[0].source, "");
  check(await preview((await revision(initialEdit.id)).content));
  await restore(initialEdit.id);
  check(await get());
  assert(await inCategory("파일/프로필 이미지"));
  await restore(-1);
  const restored = await get();
  assert.equal(restored.metadata.fileDetails, undefined);
  assert.equal(restored.image.source, "기존출처");
  assert.equal(restored.page.content, "");
  assert.equal((await search("기존출처"))[0].license, "CC0");
  assert(await inCategory("파일/원래분류"));
  assert(!await inCategory("파일/프로필 이미지"));
  assert.match(await article(), /기존출처/);
  assert.deepEqual(uploads(), snapshot);
  for (const permission of ["move", "edit"]) {
    await api("acl", admin, "PUT", {title, scope:"document", permission, version:0,
      rules:[{condition:"everyone",action:"deny"}]});
    assert.equal((await page(member)).canRenameImage, false);
    await api("file", member, "PATCH", {id, filename:"금지.png"}, 403);
    await api("acl", admin, "PUT", {title, scope:"document", permission, version:1,
      rules:[{condition:"everyone",action:"allow"}]});
    assert.equal((await page(member)).canRenameImage, true);
  }
  console.log("File editor source, preview, SSR, categories, search, long text and restores passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
