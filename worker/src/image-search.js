import { extractNamuCategoryNames } from "./category-source.js";
import { parseFileSource } from "./file-source.js";

// Public metadata belongs to the image ID, not to a file's changeable name.
// Existing uploads need no backfill. Do not expose owner or data_base64 here.
const limits = {source:2000, license:100, category:120, summary:200};
const labels = {source:"출처", license:"라이선스", category:"분류", summary:"설명"};
const fields = Object.keys(limits);
const metadata = fields.map(key => `COALESCE(m.${key}, '') AS ${key}`).join(", ");
// Once a description is saved, search its current text. The upload summary
// still belongs to the file, even if the other original fields were removed.
const searchMetadata = fields.map(key => key === "summary" ? "COALESCE(m.summary, '') AS summary" :
  `CASE WHEN p.content <> '' THEN '' ELSE COALESCE(m.${key}, '') END AS ${key}`).join(", ");
const fromImages = "FROM images LEFT JOIN image_metadata m ON m.image_id = images.id";

export function uploadMetadata(form) {
  const result = {};
  for (const key of fields) {
    const items = form.getAll(key);
    const raw = items[0] ?? "";
    const value = typeof raw === "string" ? raw.normalize("NFC").replace(/\r\n?/g, "\n") : "";
    if (items.length > 1 || typeof raw !== "string" || value.length > limits[key] ||
        /[\x00-\x09\x0b-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(value) ||
        (key !== "source" && value.includes("\n"))) {
      throw Object.assign(new Error(labels[key] + " 항목은 제어문자 없이 " + limits[key] + "자 이하로 입력하세요."), {status:400});
    }
    result[key] = value.trim();
  }
  return result;
}

export async function lookupImage(db, name) {
  // Uploads use canonical padded base64. Compute decoded size in SQLite,
  // keeping binary data out of both the JSON and the Worker heap.
  const select = `SELECT id AS key, filename, content_type, created_at, ${metadata},
      length(data_base64) * 3 / 4 - CASE WHEN substr(data_base64, -2) = '==' THEN 2
      WHEN substr(data_base64, -1) = '=' THEN 1 ELSE 0 END AS size ${fromImages} WHERE `;
  if (/^[a-f0-9-]{36}$/i.test(name)) {
    return db.prepare(select + "id = ?").bind(name.toLowerCase()).first();
  }
  return await db.prepare(select + "filename = ? COLLATE NOCASE ORDER BY created_at DESC LIMIT 1").bind(name).first()
    || db.prepare(select + "id = (SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE)").bind(name).first();
}

// Rank both collections first, then hydrate only the requested window. Sorting
// whole pages or base64 data here makes even title autocomplete expensive.
export async function searchWiki(db, {
  q, terms, phrase, scope, namespace, namespaces, visibility, snippets,
  numbered, pageOffset, fileOffset, limit
}) {
  const names = scope !== "raw" && scope !== "content";
  const bodies = scope !== "title";
  const includeFiles = !namespace || namespace === "파일";
  const escape = value => value.replace(/[!%_]/g, "!$&");
  const compact = q.replace(/\s+/g, "");
  const args = [JSON.stringify(terms.map(word => "%" + escape(word) + "%")),
    q, compact, escape(compact) + "%", "%" + escape(compact) + "%"];
  // Aliases are searchable names too. Apply their ACL before both matching
  // and collecting names to display alongside the canonical filename.
  args.push(...visibility.values);
  const filters = [visibility.sql];
  args.push(...visibility.values);
  if (namespace) {
    const primary = namespace === "문서";
    const prefixes = primary ? [...namespaces.values()].flat() : namespaces.get(namespace);
    filters.push((primary ? "NOT (" : "(") + prefixes.map(() => "title LIKE ?").join(" OR ") + ")");
    args.push(...prefixes.map(prefix => prefix + ":%"));
  }
  // A file description is a real page. Return it with the upload once, or
  // keep it as a normal search hit when the corresponding upload is absent.
  if (includeFiles) {
    filters.push("title NOT IN (SELECT title FROM library)");
    args.push(...visibility.values);
  }
  const docName = namespace === "파일" ? "substr(title, instr(title, ':') + 1)" : "title";
  const candidates = `
    SELECT title, NULL AS image_id, ${docName} AS name, updated_at AS changed,
      ${bodies ? "content" : "''"} AS body, '' AS source, '' AS license, '' AS category, '' AS summary
    FROM pages WHERE ${filters.join(" AND ")}` + (includeFiles ? `
    UNION ALL
    SELECT p.title, l.id, l.filename, COALESCE(p.updated_at, l.uploaded),
      ${bodies ? "COALESCE(content, '')" : "''"}, ${searchMetadata}
    FROM (SELECT * FROM library WHERE ${visibility.sql}) l
    LEFT JOIN pages p ON p.title = l.title
    LEFT JOIN image_metadata m ON m.image_id = l.id` : "");
  const matches = (pattern, folded = false) => {
    const like = column => (folded ? `replace(${column}, ' ', '')` : column) + ` LIKE ${pattern} ESCAPE '!'`;
    const parts = names ? [like("c.name")] : [];
    if (names && includeFiles) parts.push(`(c.image_id IS NOT NULL AND EXISTS
      (SELECT 1 FROM visible_aliases a WHERE a.image_id = c.image_id AND ${like("a.alias")}))`);
    if (bodies && !folded) parts.push(like("c.body"));
    if (bodies && folded && includeFiles) parts.push(`(c.image_id IS NOT NULL AND ${like("c.body")})`);
    if (bodies && includeFiles) parts.push(...fields.map(like));
    return "(" + parts.join(" OR ") + ")";
  };
  const match = q ? `NOT EXISTS (SELECT 1 FROM words WHERE NOT ${matches("words.value")})` +
    (!phrase && names ? " OR " + matches("needle.contains", true) : "") : "1";
  const rank = column => `CASE WHEN ${column} = needle.exact COLLATE NOCASE THEN 0
    WHEN replace(${column}, ' ', '') = needle.compact COLLATE NOCASE THEN 1
    WHEN replace(${column}, ' ', '') LIKE needle.prefix ESCAPE '!' THEN 2
    WHEN replace(${column}, ' ', '') LIKE needle.contains ESCAPE '!' THEN 3
    WHEN NOT EXISTS (SELECT 1 FROM words WHERE ${column} NOT LIKE words.value ESCAPE '!') THEN 4 ELSE 5 END`;
  const score = !q || !names ? "5" : !includeFiles ? rank("c.name") :
    `MIN(${rank("c.name")}, CASE WHEN c.image_id IS NULL THEN 5 ELSE COALESCE(
      (SELECT MIN(${rank("a.alias")}) FROM visible_aliases a WHERE a.image_id = c.image_id), 5) END)`;
  // Numbered searches have one global offset. Legacy consumers request
  // independent windows for pages and files via page_offset/file_offset.
  const window = numbered ? "?" : "CASE WHEN is_file THEN ? ELSE ? END";
  args.push(pageOffset, ...(numbered ? [pageOffset] : [fileOffset, pageOffset]), limit);
  const {results} = await db.prepare(`
    WITH words AS (SELECT value FROM json_each(?)),
    needle AS (SELECT ? AS exact, ? AS compact, ? AS prefix, ? AS contains),
    visible_aliases AS (
      SELECT alias, image_id FROM (SELECT alias, image_id, '파일:' || alias AS title FROM image_aliases)
      WHERE ${visibility.sql}
    ),
    library AS (
      SELECT id, filename, created_at AS uploaded, '파일:' || filename AS title FROM images
    ),
    candidates AS (${candidates}),
    hits AS (
      SELECT title, image_id, name, changed, image_id IS NOT NULL AS is_file,
        ${score} AS score
      FROM candidates c CROSS JOIN needle WHERE ${match}
    ),
    ranked AS (
      SELECT *, row_number() OVER (${numbered ? "" : "PARTITION BY is_file"}
        ORDER BY score, changed DESC, name COLLATE NOCASE, is_file, name, title, image_id) AS pos
      FROM hits
    ),
    totals AS (
      SELECT count(*) FILTER (WHERE NOT is_file) AS page_total,
        count(*) FILTER (WHERE is_file) AS file_total,
        count(*) FILTER (WHERE is_file AND pos <= ?) AS prior_files
      FROM ranked
    ),
    selected AS (SELECT * FROM ranked WHERE pos - (${window}) BETWEEN 1 AND ?)
    SELECT totals.*, s.pos, s.score, p.title, p.created_at, p.updated_at,
      ${bodies || snippets ? "p.content" : "CASE WHEN s.image_id IS NOT NULL THEN p.content END AS content"},
      i.id, i.filename, i.content_type, i.created_at AS uploaded, ${searchMetadata},
      (SELECT GROUP_CONCAT(alias, ' · ') FROM visible_aliases WHERE image_id = i.id) AS aliases
    FROM totals LEFT JOIN selected s ON 1
      LEFT JOIN pages p ON p.title = s.title
      LEFT JOIN images i ON i.id = s.image_id
      LEFT JOIN image_metadata m ON m.image_id = i.id
    ORDER BY s.pos`).bind(...args).all();
  const {page_total, file_total, prior_files} = results[0];
  const rows = results.filter(row => row.pos != null);
  for (const row of rows) {
    if (row.id == null || !row.content) continue;
    const {body, source, license} = parseFileSource(row.content);
    row.source = source;
    row.license = license;
    row.category = (extractNamuCategoryNames(body)[0] || "").replace(/^파일\//, "");
    if (scope !== "raw") row.content = body;
  }
  return {
    rows,
    pageTotal:page_total, fileTotal:file_total,
    fileOffset:numbered ? prior_files : fileOffset
  };
}

// Preserve source order, including tables and styled blocks. Skip code,
// comments, escapes and nested includes. Never use a remote URL as a preview.
export function imageReferences(text) {
  const tokens = /\\[\s\S]|\{\{\{|\}\}\}|^[ \t]*##|<!--|\[include\(|\[\[(?:파일|file):([^[\]|#\r\n]+)(?:#[^[\]|\r\n]*)?(?:\|[^[\]\r\n]*)?\]\]/gim;
  const refs = [];
  let depth = 0, match;
  while (refs.length < 500 && (match = tokens.exec(text))) {
    const token = match[0];
    if (token === "{{{") {
      const header = text.slice(tokens.lastIndex, tokens.lastIndex + 12);
      if (depth || !/^(?:#!(?:wiki|folding|if)(?:\s|$)|#(?!!)|[+-]\d|@#)/i.test(header)) depth++;
    } else if (depth) {
      if (token === "}}}") depth--;
    } else if (token === "<!--" || token.endsWith("##")) {
      const close = token === "<!--" ? "-->" : "\n";
      const end = text.indexOf(close, tokens.lastIndex);
      if (end < 0) break;
      tokens.lastIndex = end + close.length;
    } else if (match[1]) {
      let name = match[1].trim();
      try { name = decodeURIComponent(name); } catch { /* literal percent */ }
      if (name && name.length <= 160 && !/[\\/:]/.test(name)) refs.push(name.normalize("NFC"));
    } else if (token.toLowerCase() === "[include(") {
      const end = text.indexOf(")]", tokens.lastIndex);
      if (end < 0) break;
      const name = text.slice(tokens.lastIndex, end).split(",", 1)[0].trim();
      if (name && name.length <= 120) refs.push({template:name});
      tokens.lastIndex = end + 2;
    }
  }
  return refs;
}

export async function addPageThumbnails(env, sourceRows, pages) {
  const references = sourceRows.map(row => {
    const refs = imageReferences(row.content || "");
    const file = /^(?:파일|file):(.+)$/i.exec(row.title);
    if (file) refs.unshift(file[1].trim());
    return refs;
  });
  // The renderer only transcludes publicly readable, first-level templates.
  const names = new Set();
  for (const refs of references) {
    for (const ref of refs) {
      if (names.size >= 50) break;
      if (ref.template && (!env.acl || env.acl.publicRead(ref.template))) names.add(ref.template);
    }
  }
  const templates = new Map();
  if (names.size) {
    const rows = await env.DB.prepare("SELECT title, content FROM pages WHERE title IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify([...names])).all();
    for (const row of rows.results) {
      templates.set(row.title, imageReferences(row.content).filter(name => typeof name === "string"));
    }
  }
  const files = new Set();
  const lists = references.map(refs => {
    const candidates = new Set();
    for (const ref of refs) {
      const next = typeof ref === "string" ? [ref] : templates.get(ref.template) || [];
      for (const name of next) {
        candidates.add(name);
        files.add(name);
        if (candidates.size >= 500) break;
      }
      if (candidates.size >= 500) break;
    }
    return candidates;
  });
  if (!files.size) return;
  // A single JSON parameter avoids one DB call per result or attachment.
  const {results} = await env.DB.prepare(`WITH wanted AS (SELECT value FROM json_each(?))
    SELECT filename AS name, id, filename FROM images WHERE filename COLLATE NOCASE IN (SELECT value FROM wanted)
    UNION ALL SELECT a.alias AS name, i.id, i.filename FROM image_aliases a JOIN images i ON i.id = a.image_id
      WHERE a.alias COLLATE NOCASE IN (SELECT value FROM wanted)`).bind(JSON.stringify([...files])).all();
  const ids = new Map();
  for (const row of results) {
    if (env.acl && (!env.acl.canRead("파일:" + row.filename) || !env.acl.canRead("파일:" + row.name))) continue;
    ids.set(row.name.toLowerCase(), row.id);
  }
  lists.forEach((candidates, index) => {
    for (const candidate of candidates) {
      const id = ids.get(candidate.toLowerCase());
      if (id) { pages[index].thumbnail_id = id; break; }
    }
  });
}
