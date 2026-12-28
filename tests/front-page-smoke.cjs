const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

// Exercise the insert and its matching first revision against the shipped schema.
function testDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("worker/schema.sql", "utf8"));
  function prepare(sql, values = []) {
    return {
      bind: (...parameters) => prepare(sql, parameters),
      all: () => ({ results: db.prepare(sql).all(...values) }),
      run: () => db.prepare(sql).run(...values)
    };
  }
  function batch(statements) {
    db.exec("BEGIN");
    try {
      for (const statement of statements) statement.run();
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return { db, env: { DB: { prepare, batch } } };
}

async function test() {
  const { FRONT_PAGE, createFrontPageIfMissing, initialFrontPage, wikiShortcuts } =
    await import("../worker/src/front-page.js");
  const worker = readFileSync("worker/src/index.js", "utf8");
  const app = readFileSync("app.js", "utf8");
  const css = readFileSync("namumark-aon.css", "utf8");
  assert.equal(FRONT_PAGE, "아온위키:대문");
  assert.ok(worker.includes('Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE)'));
  assert.ok(!worker.includes("renderWikiHome(") && !app.includes("editHomepage("));
  assert.ok(!worker.includes("INSERT INTO wiki_settings"), "legacy settings must never receive a parallel copy of the edited page");
  assert.ok(css.includes("light-dark(#0275d8, #ec9f19)") && css.includes("light-dark(#0056a8, #ffbd4c)"));
  assert.match(css, /wiki-link-internal\.not-exist:visited\s*\{\s*color: #dc4343/);

  for (const legacy of [false, true]) {
    const { db, env } = testDatabase();
    try {
      if (legacy) {
        db.exec("ALTER TABLE revisions ADD COLUMN summary TEXT NOT NULL DEFAULT ''");
        db.exec("CREATE TABLE wiki_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
        db.exec("INSERT INTO wiki_settings VALUES ('home_content', '기존 소개문'), ('home_notice', '기존 공지'), ('home_tagline', '함께 쓰는 위키')");
        db.exec("INSERT INTO pages VALUES ('대문', '예전 이미지', '2020', '2020')");
      }
      await Promise.all([createFrontPageIfMissing(env), createFrontPageIfMissing(env)]);
      const page = () => db.prepare("SELECT content FROM pages WHERE title = ?").get(FRONT_PAGE).content;
      const first = page();
      const revisions = () => db.prepare("SELECT content FROM revisions WHERE title = ?").all(FRONT_PAGE);
      assert.equal(revisions().length, 1);
      assert.equal(revisions()[0].content, first);
      assert.ok(first.includes("[[분류:아온위키]]") && first.includes("오신 것을 환영합니다") && first.includes("||<tablewidth=100%>"));
      for (const [, title] of first.matchAll(/\[\[(특수:[^|\]]+)/g)) assert.ok(wikiShortcuts.has(title), title);
      if (legacy) {
        assert.ok(["기존 소개문", "기존 공지", "함께 쓰는 위키"].every(text => first.includes(text)));
        assert.equal(db.prepare("SELECT content FROM pages WHERE title = '대문'").get().content, "예전 이미지");
      }
      for (const edited of ["바꾼 내용", ""]) {
        db.prepare("UPDATE pages SET content = ? WHERE title = ?").run(edited, FRONT_PAGE);
        await createFrontPageIfMissing(env);
        assert.equal(page(), edited, "even deliberately empty documents must survive repeated visits");
        assert.equal(revisions().length, 1);
      }
    } finally {
      db.close();
    }
  }
  const longIntroduction = "가".repeat(200000);
  assert.equal(initialFrontPage({home_content: longIntroduction}), longIntroduction);
  console.log("Front page document smoke test passed.");
}

test().catch(error => { console.error(error); process.exitCode = 1; });
