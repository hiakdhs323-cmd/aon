import { publicReason } from "./blocks.js";
import { aclGroupLabels } from "./acl-defaults.js";

// Private rule snapshots and public, redacted document revisions are separate.
// Both are appended by the same D1 transaction as the successful permission write.
export async function ensureAclEvents(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_acl_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL, target TEXT NOT NULL,
    permission TEXT NOT NULL, event TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_acl_events ON wiki_acl_events(scope, target, permission, id DESC)").run();
}

export async function aclLog(db, scope, target, permission, before, legacy) {
  const {results} = await db.prepare(`SELECT id, event FROM wiki_acl_events
    WHERE scope = ? AND target = ? AND permission = ? AND id < ? ORDER BY id DESC LIMIT 31`)
    .bind(scope, target, permission, before || Number.MAX_SAFE_INTEGER).all();
  const log = results.slice(0, 30).map(({id, event}) => ({id, ...JSON.parse(event)}));
  // Pre-upgrade records only have a count, editor and time. Keep them private.
  const hasMore = results.length > 30 || (results.length === 30 && legacy.length > 0);
  if (!hasMore) log.push(...legacy);
  return {log, hasMore};
}

const actionCode = {allow:"allow", deny:"deny", namespace:"gotons", document:"gotodocument"};
const conditionCode = {
  everyone:"perm:any", member:"perm:member", admin:"perm:admin", anonymous:"not perm:member",
  member15:"perm:auto_verified_member", self:"perm:match_username_and_document_title",
  ...Object.fromEntries(Object.entries(aclGroupLabels).map(([key, label]) => [key, "aclgroup:" + label]))
};
function conditionName(rule) {
  const condition = rule.condition === "ip" ? "ip:비공개" :
    conditionCode[rule.condition] || rule.condition + ":" + publicReason(rule.value);
  if (rule.negated && rule.condition === "anonymous") return "perm:member";
  return (rule.negated ? "not " : "") + condition;
}
const signature = rule => JSON.stringify([rule.condition, rule.value, rule.action, rule.expiresAt, Boolean(rule.negated)]);
export function describeAclChange(permission, before, after) {
  const from = before.map(signature), to = after.map(signature);
  const removed = before.filter((_, i) => !to.includes(from[i]));
  const added = after.filter((_, i) => !from.includes(to[i]));
  const start = from.findIndex((v, i) => v !== to[i]);
  if (!removed.length && !added.length && start === -1) return null;
  let operation, label, rule;
  if (!removed.length && !added.length) {
    operation = "move"; label = "순서 변경"; rule = after[start];
  } else if (!removed.length && added.length === 1) {
    operation = "insert"; label = "추가"; rule = added[0];
  } else if (!added.length && removed.length === 1) {
    operation = "delete"; label = "삭제"; rule = removed[0];
  } else if (removed.length === 1 && added.length === 1) {
    operation = "update"; label = "수정"; rule = added[0];
  } else {
    return {summary:"규칙 일괄 변경", description:"update," + permission + ",규칙 " + after.length + "개로 ACL 변경"};
  }
  const summary = "규칙 " + label + " · " + conditionName(rule);
  const condition = conditionName(rule);
  const particle = /[가-힣]$/.test(condition) && (condition.charCodeAt(condition.length - 1) - 44032) % 28 === 0 ? "로" : "으로";
  const description = [operation, permission, actionCode[rule.action], condition].join(",") + particle + " ACL 변경";
  return {summary, description};
}

export function recordAclChange(db, scope, target, permission, event) {
  const {user, at, reason, description} = event;
  const writes = [
    db.prepare(`INSERT INTO wiki_acl_events (scope, target, permission, event)
      SELECT ?, ?, ?, ? WHERE changes() = 1`).bind(scope, target, permission, JSON.stringify(event))
  ];
  if (scope !== "document") return writes;
  // Keep pages.updated_at intact so a pending edit request stays based on the
  // same text. For imported pages capture the unrecorded original first. An
  // absent title with no deletion marker has no content history to append to.
  writes.push(db.prepare(`WITH live AS (
      SELECT content, updated_at FROM pages WHERE title = ?1
    ), last AS (
      SELECT content, is_deleted FROM revisions WHERE title = ?1 ORDER BY id DESC LIMIT 1
    ), snapshots AS (
      SELECT 0 AS seq, content, '아온위키' AS editor, updated_at AS stamp,
        'ACL 변경 전 원문 보존' AS summary, 0 AS deleted, NULL AS metadata FROM live
      WHERE NOT EXISTS (SELECT 1 FROM last WHERE last.is_deleted = 0 AND last.content = live.content)
      UNION ALL
      SELECT 1, content, ?2, ?3, ?4, 0, ?5 FROM live
      UNION ALL
      SELECT 1, '', ?2, ?3, ?4, 1, ?5 FROM last WHERE is_deleted = 1 AND NOT EXISTS (SELECT 1 FROM live)
    )
    INSERT INTO revisions (title, content, editor, created_at, summary, is_deleted, acl_change)
    SELECT ?1, content, editor, stamp, summary, deleted, metadata
    FROM snapshots WHERE changes() = 1 ORDER BY seq`)
    .bind(target, user, at, description + (reason ? " · " + reason : ""),
      JSON.stringify({scope, permission, description, reason})));
  return writes;
}
