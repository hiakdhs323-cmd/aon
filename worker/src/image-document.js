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

// Reserve the old name first and keep the old image row until the last write.
// Every statement verifies the reservation in the same transaction. In
// particular a stale request cannot move somebody else's freshly created page.
export async function moveImageDocument(db, image, filename) {
  const oldTitle = "파일:" + image.filename;
  const title = "파일:" + filename;
  const now = new Date().toISOString();
  const conflicts = relations.map(([table, column, scope = ""]) =>
    `SELECT 1 FROM ${table} WHERE ${column} = ? COLLATE NOCASE AND ${column} <> ? COLLATE BINARY${scope}`);
  const reserve = db.prepare(`INSERT INTO image_aliases(alias, image_id, created_at)
    SELECT filename, id, ? FROM images WHERE id = ? AND filename = ? AND owner = ?
      AND NOT EXISTS (SELECT 1 FROM images WHERE filename = ? COLLATE NOCASE AND id <> ?)
      AND NOT EXISTS (SELECT 1 FROM image_aliases WHERE alias = ? AND image_id <> ?)
      AND NOT EXISTS (SELECT 1 FROM page_aliases WHERE alias IN (?, ?) AND title <> ?)
      AND NOT EXISTS (${conflicts.join(" UNION ALL ")})`)
    .bind(now, image.id, image.filename, image.owner, filename, image.id, filename, image.id,
      title, oldTitle, oldTitle, ...relations.flatMap(() => [title, oldTitle]));
  const guarded = (sql, ...args) => db.prepare(sql + ` EXISTS (
    SELECT 1 FROM images i JOIN image_aliases a ON a.image_id = i.id AND a.alias = i.filename
    WHERE i.id = ? AND i.filename = ? AND a.created_at = ?)`).bind(...args, image.id, image.filename, now);
  const [result] = await db.batch([
    reserve,
    guarded("DELETE FROM page_aliases WHERE alias = ? AND title = ? AND", title, oldTitle),
    ...relations.map(([table, column, scope = ""]) =>
      guarded(`UPDATE ${table} SET ${column} = ? WHERE ${column} = ?${scope} AND`, title, oldTitle)),
    // Only descriptions need a page alias. Virtual links use image_aliases.
    guarded(`INSERT INTO page_aliases(alias, title, created_at)
      SELECT ?, ?, ? WHERE ? <> ? COLLATE NOCASE AND EXISTS(SELECT 1 FROM pages WHERE title = ?) AND`,
      oldTitle, title, now, oldTitle, title, title),
    guarded("UPDATE images SET filename = ? WHERE id = ? AND", filename, image.id),
    db.prepare(`DELETE FROM image_aliases WHERE alias = ? AND image_id = ?
      AND EXISTS(SELECT 1 FROM images WHERE id = ? AND filename = ?)`).bind(filename, image.id, image.id, filename)
  ]);
  return result.meta.changes === 1;
}
