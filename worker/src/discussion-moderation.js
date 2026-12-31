// An event is part of a thread's permanent numbering, never a counted reply.
// No moderation query needs to read the original text.
const actions = {
  hide:    {field:"is_hidden", value:1, assignment:"is_hidden = 1, is_pinned = 0", label:"숨김"},
  restore: {field:"is_hidden", value:0, assignment:"is_hidden = 0", label:"복구함"},
  pin:     {field:"is_pinned", value:1, assignment:"is_pinned = 1", label:"상단에 고정함"},
  unpin:   {field:"is_pinned", value:0, assignment:"is_pinned = 0", label:"상단 고정을 해제함"}
};

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

// The route has already checked the thread's ACL. Recheck its identity and
// the post state in the transaction, including before releasing a previous pin.
export async function moderatePost(db, id, actor, action, now, authorizedPage) {
  if (actor?.isAdmin !== true || !actor.username) fail(403, "댓글 관리는 위키 관리자만 할 수 있습니다.");
  if (!Number.isSafeInteger(id) || id < 1 || typeof action !== "string" || !Object.hasOwn(actions, action)) {
    fail(400, "올바른 댓글 관리 요청이 아닙니다.");
  }
  const operation = actions[action];
  // The topic is #1. All earlier slots count, including hidden/deleted
  // replies and system events. New posts append, and deletion keeps a slot.
  const find = () => db.prepare(`SELECT p.discussion_id, p.status_event, p.event_type, p.edited_at,
      p.is_hidden, p.is_pinned, d.page_title, 1 + (SELECT COUNT(*) FROM discussion_posts earlier
        WHERE earlier.discussion_id = p.discussion_id AND earlier.id <= p.id) AS number
    FROM discussion_posts p JOIN discussions d ON d.id = p.discussion_id
    WHERE p.id = ? AND p.is_deleted = 0 AND d.deleted_at = ''`).bind(id).first();
  const post = await find();
  if (!post) fail(404, "댓글을 찾을 수 없습니다.");
  if (post.page_title !== authorizedPage) fail(409, "토론이 이동되었습니다. 새로고침해 주세요.");
  if (post.status_event || post.event_type) fail(403, "토론 변경 기록은 관리할 수 없습니다.");
  if (post.is_hidden && operation.field === "is_pinned") fail(409, "숨긴 댓글은 먼저 복구하세요.");
  const unchanged = {ok:true, eventId:null};
  if (post[operation.field] === operation.value) return unchanged;

  const thread = post.discussion_id;
  const eligible = `id = ? AND discussion_id = ? AND is_deleted = 0
    AND status_event = '' AND event_type = '' AND edited_at = ? AND is_hidden = ? AND is_pinned = ?
    AND EXISTS (SELECT 1 FROM discussions WHERE id = ? AND deleted_at = '' AND page_title = ?)`;
  const args = [id, thread, post.edited_at, post.is_hidden, post.is_pinned, thread, post.page_title];
  const writes = [];
  if (action === "pin") {
    writes.push(db.prepare(`UPDATE discussion_posts SET is_pinned = 0
      WHERE discussion_id = ? AND id <> ? AND is_pinned = 1
        AND EXISTS (SELECT 1 FROM discussion_posts WHERE ${eligible})`).bind(thread, id, ...args));
  }
  const particle = action === "unpin" ? "의" : /[2459]$/.test(post.number) ? "를" : "을";
  const message = "댓글 #" + post.number + particle + " " + operation.label;
  writes.push(
    db.prepare(`UPDATE discussion_posts SET ${operation.assignment} WHERE ${eligible}`).bind(...args),
    db.prepare(`INSERT INTO discussion_posts (discussion_id, body, author, created_at, event_type)
      SELECT ?, ?, ?, ?, ? WHERE changes() = 1`).bind(thread, message, actor.username, now, action),
    db.prepare(`UPDATE discussions SET updated_at = ?, last_post_at = ?
      WHERE id = ? AND changes() = 1`).bind(now, now, thread)
  );
  const results = await db.batch(writes);
  const event = results[results.length - 2];
  if (event.meta.changes) return {ok:true, eventId:Number(event.meta.last_row_id)};
  const current = await find();
  if (current && current.discussion_id === thread && current.page_title === post.page_title &&
      !current.status_event && !current.event_type && current[operation.field] === operation.value) return unchanged;
  fail(409, "토론이나 댓글이 변경되었습니다. 새로고침해 주세요.");
}
