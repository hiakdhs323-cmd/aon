import { documentSource } from "./image-document.js";

// Stars belong to an account and a document's title. There is deliberately no
// foreign key to pages: deleting a document leaves its history and stars intact.
const initialized = new WeakSet();

export async function ensureStars(db) {
  if (initialized.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS page_stars (
    user_id TEXT NOT NULL, title TEXT NOT NULL, starred_at TEXT NOT NULL,
    PRIMARY KEY (user_id, title)
  ) WITHOUT ROWID`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_page_stars_title ON page_stars(title)").run();
  initialized.add(db);
}

// Keep the per-viewer flag out of the shared rendered document cache.
export async function starSummary(db, title, user) {
  await ensureStars(db);
  const row = await db.prepare(`SELECT
    (SELECT count(*) FROM page_stars WHERE title = ?) AS starCount,
    EXISTS (SELECT 1 FROM page_stars WHERE user_id = ? AND title = ?) AS starred`)
    .bind(title, user?.id ?? null, title).first();
  return { starCount: row.starCount, starred: Boolean(row.starred) };
}

export async function setStar(db, title, user, starred) {
  await ensureStars(db);
  if (starred) {
    // A concurrent move or deletion must not leave a new, orphaned star.
    // Retrying the same PUT preserves the original timestamp.
    const source = documentSource(title);
    await db.prepare(`INSERT OR IGNORE INTO page_stars (user_id, title, starred_at)
      SELECT ?, title, ? FROM (${source.sql})`)
      .bind(user.id, new Date().toISOString(), ...source.args).run();
  } else {
    await db.prepare("DELETE FROM page_stars WHERE user_id = ? AND title = ?").bind(user.id, title).run();
  }
}

export async function listStars(env, user) {
  const db = env.DB;
  await ensureStars(db);
  // An indexed lookup of the latest revision supplies the deletion time when
  // there is no live row. Do not issue one D1 request per saved title.
  const { results } = await db.prepare(`SELECT s.title, s.starred_at AS starredAt,
    COALESCE(p.updated_at, (SELECT created_at FROM revisions
      WHERE title = s.title AND acl_change IS NULL ORDER BY id DESC LIMIT 1), i.created_at, s.starred_at) AS updatedAt,
    (p.title IS NULL AND i.id IS NULL) AS deleted,
    (SELECT count(*) FROM page_stars other WHERE other.title = s.title) AS count
    FROM page_stars s LEFT JOIN pages p ON p.title = s.title
    LEFT JOIN images i ON substr(s.title,1,3) = '파일:' AND i.filename = substr(s.title,4)
    WHERE s.user_id = ?
    ORDER BY updatedAt DESC, starredAt DESC, s.title`).bind(user.id).all();
  return results
    .filter(row => !env.acl || env.acl.canRead(row.title))
    .map(row => ({...row, deleted: Boolean(row.deleted)}));
}
