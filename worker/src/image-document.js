// The image itself is a document even before anyone writes its description.
// No empty pages, invented authors or synthetic revisions are needed.
export function documentSource(title) {
  const sql = "SELECT title FROM pages WHERE title = ?";
  return title.startsWith("파일:")
    ? {sql:sql + " UNION SELECT '파일:' || filename AS title FROM images WHERE filename = ?", args:[title, title.slice(3)]}
    : {sql, args:[title]};
}

// Keep a separately authored page at a former filename distinct. Otherwise
// map older file links and case variants to the actual document title.
// Callers check ACLs on both the requested title and the canonical title.
export async function imageTitle(db, title) {
  const match = /^(?:file|파일):(.+)$/i.exec(title);
  if (!match) return title;
  const name = match[1].trim().normalize("NFC");
  const result = await db.prepare(`SELECT filename FROM images WHERE
    (filename = ? COLLATE NOCASE OR id = (SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE))
    AND NOT EXISTS (SELECT 1 FROM pages WHERE title = ?)`).bind(name, name, title).first();
  return result ? "파일:" + result.filename : title;
}

const relations = [
  ...["pages", "revisions", "page_stars", "page_aliases", "page_link_colors",
    "page_protections", "official_documents"].map(table => [table, "title"]),
  ["discussions", "page_title"], ["edit_requests", "page_title"],
  ["wiki_acl", "target", " AND scope = 'document'"], ["wiki_acl_events", "target", " AND scope = 'document'"]
];

// An alias is removable and may later point in the opposite direction.
// Store the actual pair of titles with its revision, never infer it from a
// contributor's free-form summary or re-create it for past uploads.
const moveSchema = new WeakSet();
export async function ensureFileMoves(db) {
  if (moveSchema.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS file_moves (
    revision_id INTEGER PRIMARY KEY, old_title TEXT NOT NULL, new_title TEXT NOT NULL
  )`).run();
  moveSchema.add(db);
}

// Reserve the old name first and keep the old image row until the last write.
// Every statement verifies the reservation in the same transaction. In
// particular a stale request cannot move somebody else's freshly created page.
export async function moveImageDocument(db, image, filename, editor) {
  if (!editor || filename === image.filename) return false;
  await ensureFileMoves(db);
  const oldTitle = "파일:" + image.filename;
  const title = "파일:" + filename;
  const now = new Date().toISOString();
  // Two requests can arrive in the same millisecond. The marker is replaced
  // with the actual timestamp before commit, never published or used as a date.
  const reservation = crypto.randomUUID();
  const conflicts = relations.map(([table, column, scope = ""]) =>
    `SELECT 1 FROM ${table} WHERE ${column} = ? COLLATE NOCASE AND ${column} <> ? COLLATE BINARY${scope}`);
  const reserve = db.prepare(`INSERT INTO image_aliases(alias, image_id, created_at)
    SELECT filename, id, ? FROM images WHERE id = ? AND filename = ? AND owner = ?
      AND NOT EXISTS (SELECT 1 FROM images WHERE filename = ? COLLATE NOCASE AND id <> ?)
      AND NOT EXISTS (SELECT 1 FROM image_aliases WHERE alias = ? AND image_id <> ?)
      AND NOT EXISTS (SELECT 1 FROM page_aliases WHERE alias IN (?, ?) AND title <> ?)
      AND NOT EXISTS (${conflicts.join(" UNION ALL ")})`)
    .bind(reservation, image.id, image.filename, image.owner, filename, image.id, filename, image.id,
      title, oldTitle, oldTitle, ...relations.flatMap(() => [title, oldTitle]));
  const guarded = (sql, ...args) => db.prepare(sql + ` EXISTS (
    SELECT 1 FROM images i JOIN image_aliases a ON a.image_id = i.id AND a.alias = i.filename
    WHERE i.id = ? AND i.filename = ? AND a.created_at = ?)`).bind(...args, image.id, image.filename, reservation);
  const [result] = await db.batch([
    reserve,
    guarded("DELETE FROM page_aliases WHERE alias = ? AND title = ? AND", title, oldTitle),
    ...relations.map(([table, column, scope = ""]) =>
      guarded(`UPDATE ${table} SET ${column} = ? WHERE ${column} = ?${scope} AND`, title, oldTitle)),
    guarded("UPDATE pages SET updated_at = ? WHERE title = ? AND", now, title),
    // Snapshot the current text inside this transaction, even if an edit
    // landed between authorization and the rename. A file without a page
    // has an empty description, not a newly created page or synthetic edit.
    guarded(`INSERT INTO revisions(title, content, editor, created_at, summary, is_deleted)
      SELECT ?, COALESCE((SELECT content FROM pages WHERE title = ?), ''), ?, ?, '파일 이름 변경',
        CASE WHEN EXISTS(SELECT 1 FROM pages WHERE title = ?) THEN 0 ELSE COALESCE(
          (SELECT is_deleted FROM revisions WHERE title = ? ORDER BY id DESC LIMIT 1), 0) END
      WHERE`, title, title, editor, now, title, title),
    guarded(`INSERT INTO file_moves(revision_id, old_title, new_title)
      SELECT (SELECT id FROM revisions WHERE title = ? ORDER BY id DESC LIMIT 1), ?, ?
      WHERE changes() = 1 AND`, title, oldTitle, title),
    // Only descriptions need a page alias. Virtual links use image_aliases.
    guarded(`INSERT INTO page_aliases(alias, title, created_at)
      SELECT ?, ?, ? WHERE ? <> ? COLLATE NOCASE AND EXISTS(SELECT 1 FROM pages WHERE title = ?) AND`,
      oldTitle, title, now, oldTitle, title, title),
    guarded("UPDATE images SET filename = ? WHERE id = ? AND", filename, image.id),
    db.prepare(`UPDATE image_aliases SET created_at = ? WHERE alias = ? AND image_id = ?
      AND created_at = ? AND changes() = 1`).bind(now, image.filename, image.id, reservation),
    db.prepare("DELETE FROM image_aliases WHERE alias = ? AND image_id = ? AND changes() = 1").bind(filename, image.id)
  ]);
  return result.meta.changes === 1;
}

// -1 is local to this file and never occupies a real revisions.id. The
// description initially had no text. The image and its public metadata live
// outside that text, unchanged when a description edit is rolled back.
export async function uploadRevision(env, title, image, withSource) {
  // Do not return the raw owner field. It can contain an IP, a retired
  // identity or unverified imported data. The current upload form commits
  // image_metadata and the authenticated owner together. Only show an
  // imported account if it already has a publicly readable contribution.
  const owner = await env.DB.prepare(`SELECT i.owner LIKE 'IP %' AS anonymous,
    EXISTS (SELECT 1 FROM image_metadata WHERE image_id = i.id) AS native_upload,
    (SELECT substr(m.old_title, 4) FROM revisions r JOIN file_moves m ON m.revision_id = r.id
      WHERE r.title = '파일:' || i.filename ORDER BY r.id LIMIT 1) AS initial_name,
    u.username, EXISTS (SELECT 1 FROM wiki_admins WHERE user_id = u.id) AS is_admin
    FROM images i LEFT JOIN users u ON u.username = i.owner COLLATE BINARY AND u.created_at <= i.created_at
    WHERE i.id = ? AND i.filename = ?`).bind(image.key, image.filename).first();
  if (!owner) throw Object.assign(new Error("파일 이름이 변경되었습니다. 새로고침 후 다시 시도하세요."), {status:409});
  let editor = owner.anonymous ? "비회원" : "";
  if (owner.username && /^[A-Za-z0-9가-힣_-]{2,20}$/.test(owner.username)) {
    if (owner.native_upload) editor = owner.username;
    else {
      const {results} = await env.DB.prepare("SELECT DISTINCT title FROM revisions WHERE editor = ? LIMIT 128")
        .bind(owner.username).all();
      if (results.some(row => !env.acl || env.acl.publicRead(row.title))) editor = owner.username;
    }
  }
  return {
    id:-1, title, rev_no:1, previous_id:null, moved_from:null, restored_no:null,
    is_upload:true, upload_key:image.key, created_at:image.created_at,
    editor, is_anonymous:Boolean(owner.anonymous), is_admin:Boolean(owner.is_admin && editor && !owner.anonymous),
    summary:image.summary || "파일 " + (owner.initial_name || image.filename) + "을 올림",
    is_deleted:0, acl_change:null, delta:0, ...(withSource ? {content:""} : {})
  };
}

// The upload precedes every stored description revision. A stored restore
// refers to the global revision ID, while the displayed number is page-local.
export function fileRevisionNumbers(row) {
  if (row.restored_no) return {...row, restored_no:row.restored_no + 1};
  if (!row.is_deleted && !row.acl_change && row.summary === "이전 버전 #-1 복원") {
    return {...row, restored_no:1};
  }
  return row;
}
