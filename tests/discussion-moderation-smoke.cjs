// Only synthetic, in-memory discussion data. Test the same ordered SQLite
// batch semantics used by the local Worker adapter, including rollbacks.
const assert = require("node:assert/strict");
const {DatabaseSync} = require("node:sqlite");

async function run() {
  const {moderatePost} = await import("../worker/src/discussion-moderation.js");
  const sql = new DatabaseSync(":memory:");
  try {
    sql.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE discussions (
        id INTEGER PRIMARY KEY, page_title TEXT NOT NULL, updated_at TEXT NOT NULL,
        last_post_at TEXT NOT NULL, reply_count INTEGER NOT NULL, deleted_at TEXT NOT NULL
      );
      CREATE TABLE discussion_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT, discussion_id INTEGER NOT NULL REFERENCES discussions(id),
        body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL,
        edited_at TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0,
        status_event TEXT NOT NULL DEFAULT '', event_type TEXT NOT NULL DEFAULT '',
        is_hidden INTEGER NOT NULL DEFAULT 0, is_pinned INTEGER NOT NULL DEFAULT 0
      );
      CREATE UNIQUE INDEX one_pin ON discussion_posts(discussion_id) WHERE is_pinned = 1;
      INSERT INTO discussions VALUES
        (1,'연습장','old','old',3,''), (2,'다른 문서','old','old',1,''), (3,'삭제','old','old',1,'removed');
      INSERT INTO discussion_posts VALUES
        (1,1,'원본 비공개','기여자','old','edited',0,'','',0,0),
        (2,2,'다른 토론','기여자','old','',0,'','',0,1),
        (4,1,'삭제 전 내용','기여자','old','',1,'','',0,0),
        (7,1,'상태 변경','관리자','old','',0,'pause','',0,0),
        (9,1,'문서 이동','관리자','old','',0,'','move',0,0),
        (10,1,'숨긴 본문','기여자','old','',0,'','',1,0),
        (11,1,'나중 댓글','다른이','old','',0,'','',0,0),
        (13,3,'삭제된 토론','기여자','old','',0,'','',0,0);
    `);
    const prepare = (query, args = []) => {
      const statement = sql.prepare(query);
      return {
        bind(...values) { return prepare(query, values); },
        async first() { return statement.get(...args) || null; },
        run() {
          const {changes,lastInsertRowid} = statement.run(...args);
          return {meta:{changes,last_row_id:lastInsertRowid}};
        }
      };
    };
    let beforeBatch;
    const db = {prepare, async batch(writes) {
      if (beforeBatch) { beforeBatch(); beforeBatch = null; }
      sql.exec("BEGIN IMMEDIATE");
      try {
        const result = writes.map(write => write.run());
        sql.exec("COMMIT");
        return result;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    }};
    const moderator = {username:"운영자",isAdmin:true};
    const row = id => sql.prepare("SELECT * FROM discussion_posts WHERE id = ?").get(id);
    const topic = id => sql.prepare("SELECT * FROM discussions WHERE id = ?").get(id);
    const snapshot = () => [sql.prepare("SELECT * FROM discussions ORDER BY id").all(),
      sql.prepare("SELECT * FROM discussion_posts ORDER BY id").all()];
    const eventCount = () => sql.prepare("SELECT count(*) AS n FROM discussion_posts WHERE event_type <> ''").get().n;
    const pins = () => sql.prepare("SELECT id FROM discussion_posts WHERE is_pinned=1 ORDER BY id").all().map(r=>r.id);
    const perform = (id, action, actor = moderator) => moderatePost(db,id,actor,action,"now","연습장");
    const rejected = (id, action, status, actor) => assert.rejects(perform(id,action,actor), err=>err.status === status);
    async function change(id, action, body) {
      const before = eventCount();
      const result = await perform(id,action);
      assert.deepEqual(Object.keys(result).sort(),["eventId","ok"]);
      assert(result.ok && Number.isSafeInteger(result.eventId));
      assert.equal(eventCount(),before+1);
      const event = row(result.eventId);
      assert.deepEqual([event.discussion_id,event.body,event.event_type,event.author,event.created_at],
        [1,body,action,moderator.username,"now"]);
      assert.deepEqual([event.status_event,event.is_hidden,event.is_pinned,event.is_deleted],["",0,0,0]);
      assert.deepEqual([topic(1).reply_count,topic(1).updated_at,topic(1).last_post_at],[3,"now","now"]);
      const stable = snapshot();
      assert.deepEqual(await moderatePost(db,id,moderator,action,"later","연습장"),{ok:true,eventId:null});
      await rejected(event.id,"hide",403);
      assert.deepEqual(snapshot(),stable);
    }
    const initial = snapshot();
    await rejected(1,"hide",403,{username:"운영자",isAdmin:false});
    await rejected(1,"hide",403,null);
    await rejected(1,"delete",400);
    await rejected(0,"pin",400);
    for (const id of [4,13,100]) await rejected(id,"restore",404);
    for (const id of [7,9]) await rejected(id,"pin",403);
    await rejected(2,"unpin",409); // the page changed after authorization
    await rejected(10,"pin",409);
    await rejected(10,"unpin",409);
    assert.deepEqual(await perform(1,"restore"),{ok:true,eventId:null});
    assert.deepEqual(snapshot(),initial);

    await change(1,"pin","댓글 #2를 상단에 고정함");
    assert.deepEqual(pins(),[1,2]);
    const before = snapshot();
    sql.exec(`CREATE TRIGGER reject_action BEFORE INSERT ON discussion_posts
      WHEN NEW.event_type <> '' BEGIN SELECT RAISE(ABORT, 'event rejected'); END`);
    await assert.rejects(perform(11,"pin"),/event rejected/);
    await assert.rejects(perform(1,"hide"),/event rejected/);
    assert.deepEqual(snapshot(),before);
    sql.exec("DROP TRIGGER reject_action");
    // Another writer hides the new target after validation. Keep the first pin.
    beforeBatch = () => sql.exec("UPDATE discussion_posts SET is_hidden=1 WHERE id=11");
    await rejected(11,"pin",409);
    assert.deepEqual(pins(),[1,2]);
    assert.equal(eventCount(),2);
    sql.exec("UPDATE discussion_posts SET is_hidden=0 WHERE id=11");
    assert.deepEqual(snapshot(),before);

    await change(11,"pin","댓글 #7을 상단에 고정함");
    assert.deepEqual(pins(),[2,11]);
    await change(11,"unpin","댓글 #7의 상단 고정을 해제함");
    assert.deepEqual(pins(),[2]);
    await change(1,"pin","댓글 #2를 상단에 고정함");
    await change(1,"hide","댓글 #2를 숨김");
    assert.deepEqual(pins(),[2]);
    assert.equal(row(1).is_hidden,1);
    await rejected(1,"pin",409);
    await change(1,"restore","댓글 #2를 복구함");
    assert.deepEqual(row(1),initial[1][0]);
    assert.deepEqual(row(2),initial[1][1]);
    assert.deepEqual(topic(2),initial[0][1]);
    assert.deepEqual(row(10),initial[1][5]);
    console.log("Moderation permissions, numbering, single pin, hidden replies, audit records and rollback passed.");
  } finally {
    sql.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
