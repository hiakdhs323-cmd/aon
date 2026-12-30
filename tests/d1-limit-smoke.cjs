const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");

async function test() {
  const {outputFiles} = buildSync({
    entryPoints: ["worker/src/index.js"], bundle: true, platform: "node", format: "esm",
    write: false, loader: {".wasm":"empty"}
  });
  const {default: worker} = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  const originalTime = Date.now;
  const originalError = console.error;
  try {
    Date.now = () => Date.parse("2026-12-30T23:59:12.555Z");
    const reset = Date.parse("2026-12-31T00:00:00Z");
    const limit = new Error("D1_ERROR: Your account has exceeded D1's free tier daily row read limit. INTERNAL DETAIL");
    let failure = limit;
    const reads = [];
    const env = {
      DB: {prepare() {throw failure;}},
      PUBLIC_SNAPSHOT: { async get(key) {
        reads.push(key);
        return key === reset + ":page:안내" ? "<h1>공개본</h1>" : null;
      }}
    };
    const get = (path, method = "GET") => worker.fetch(new Request("https://example.org" + path, {
      method, headers: {"X-AonWiki-Request":"1"}
    }), env);
    const check = async (path, method) => {
      const res = await get(path, method);
      assert.equal(res.status,503);
      assert.equal(res.headers.get("Retry-After"),"48");
      assert.equal(res.headers.get("Cache-Control"),"no-store");
      assert.equal(res.headers.get("Access-Control-Expose-Headers"),"Retry-After");
      const data = await res.json();
      assert.equal(data.code,"D1_READ_LIMIT");
      assert.equal(Date.parse(data.retryAt),reset);
      assert.match(data.error,/12월 31일 오전 9시/);
      assert.doesNotMatch(data.error,/INTERNAL DETAIL/);
    };
    await check("/api/page?title=안내");
    failure = new Error("wrapped", {cause:limit});
    await check("/api/page?title=안내","PUT");
    await check("/api/history?title=안내");
    assert.deepEqual(reads,[]);
    const unknown = await get("/w/비공개");
    assert.equal(unknown.status,503);
    assert.match(unknown.headers.get("Content-Type"),/text\/html/);
    const html = await unknown.text();
    assert.match(html,/12월 31일 오전 9시/);
    assert.doesNotMatch(html,/비공개|INTERNAL DETAIL|<script/);
    const page = await get("/w/안내");
    assert.equal(page.status,200);
    assert.equal(page.headers.get("Cache-Control"),"no-store");
    assert.match(page.headers.get("Content-Security-Policy"),/default-src 'none'/);
    assert.equal(page.headers.get("X-AonWiki-Render"),"read-only");
    assert.equal(await page.text(),"<h1>공개본</h1>");
    assert.equal((await get("/w/안내","HEAD")).body,null);
    Date.now = () => reset;
    assert.equal((await get("/w/안내")).status,503,"never reuse yesterday's copy");
    const count = reads.length;
    console.error = () => {};
    for (const [error, status] of [
      [Object.assign(new Error("forbidden"),{status:403}),403],
      [new Error("D1_ERROR: daily row write limit"),500],
      [new Error("generic database failure"),500]
    ]) {
      failure = error;
      assert.equal((await get("/w/안내")).status,status);
    }
    assert.equal(reads.length,count);
    console.log("Daily D1 exhaustion, expiry, no fallback for API writes or permissions passed.");
  } finally {
    Date.now = originalTime;
    console.error = originalError;
  }
}
test().catch(error => { console.error(error.message); process.exitCode = 1; });
