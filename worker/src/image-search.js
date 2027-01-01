// Public metadata belongs to the image ID, not to a file's changeable name.
// Existing uploads need no backfill. Do not expose owner or data_base64 here.
const limits = {source:2000, license:100, category:120, summary:200};
const labels = {source:"출처", license:"라이선스", category:"분류", summary:"설명"};
const fields = Object.keys(limits);
const metadata = fields.map(key => `COALESCE(m.${key}, '') AS ${key}`).join(", ");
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

export async function searchImages(db, patterns, compact, ranking, rankValues, limit, offset) {
  const columns = ["filename", ...fields.map(key => "m." + key)];
  const args = [];
  function condition(pattern, folded = false) {
    const match = column => {
      args.push(pattern);
      return (folded ? `replace(${column}, ' ', '')` : column) + " LIKE ? ESCAPE '!'";
    };
    const values = columns.map(match);
    values.push(`EXISTS (SELECT 1 FROM image_aliases a WHERE a.image_id = images.id AND ${match("a.alias")})`);
    return "(" + values.join(" OR ") + ")";
  }
  const words = patterns.map(pattern => condition(pattern)).join(" AND ");
  const filter = words && compact ? "(" + words + ") OR " + condition(compact, true) : words;
  const query = fromImages + (filter ? " WHERE " + filter : "");
  const order = filter ? ranking + " ELSE 4 END, " : "";
  const [count, rows] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS total " + query).bind(...args).first(),
    db.prepare(`SELECT id, filename, content_type, created_at, ${metadata},
      (SELECT GROUP_CONCAT(alias, ' · ') FROM image_aliases WHERE image_id = images.id) AS aliases
      ${query} ORDER BY ${order}created_at DESC, filename COLLATE NOCASE, id LIMIT ? OFFSET ?`)
      .bind(...args, ...(filter ? rankValues : []), limit, offset).all()
  ]);
  return {files:rows.results || [], total:Number(count?.total || 0)};
}

// Preserve source order, including tables and styled blocks. Skip code,
// comments, escapes and nested includes. Never use a remote URL as a preview.
function imageReferences(text) {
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
    SELECT filename AS name, id FROM images WHERE filename COLLATE NOCASE IN (SELECT value FROM wanted)
    UNION ALL SELECT a.alias AS name, i.id FROM image_aliases a JOIN images i ON i.id = a.image_id
      WHERE a.alias COLLATE NOCASE IN (SELECT value FROM wanted)`).bind(JSON.stringify([...files])).all();
  const ids = new Map(results.map(row => [row.name.toLowerCase(), row.id]));
  lists.forEach((candidates, index) => {
    for (const candidate of candidates) {
      const id = ids.get(candidate.toLowerCase());
      if (id) { pages[index].thumbnail_id = id; break; }
    }
  });
}
