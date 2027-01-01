// A URL namespace UUID (v5) gives legacy and new revisions the same stable
// identifier across renames, independently of their visible document numbers.
const cache = new Map();
export async function revisionUuid(id, image) {
  if (id == null) return null;
  if (id === -1) return image?.key || null;
  if (cache.has(id)) return cache.get(id);
  const namespace = Uint8Array.of(0x6b,0xa7,0xb8,0x11,0x9d,0xad,0x11,0xd1,0x80,0xb4,0x00,0xc0,0x4f,0xd4,0x30,0xc8);
  const name = new TextEncoder().encode("https://aon.hiakdhs323.workers.dev/api/revision?id=" + id);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-1", new Uint8Array([...namespace, ...name])));
  bytes[6] = (bytes[6] & 15) | 0x50;
  bytes[8] = (bytes[8] & 63) | 0x80;
  const hex = Array.from(bytes.subarray(0, 16), b => b.toString(16).padStart(2, "0")).join("");
  const uuid = [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
  if (cache.size >= 4096) cache.delete(cache.keys().next().value);
  cache.set(id, uuid);
  return uuid;
}

// Resolve only within a document the requester can read. File uploads are
// virtual r1 rows whose numeric ID (-1) is shared across all file histories.
export async function resolveHistoryLink(db, title, image, params) {
  const uuid = params.get("uuid")?.toLowerCase();
  const old = params.get("olduuid")?.toLowerCase();
  const valid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
  if (!valid(uuid) || (old != null && (!valid(old) || old === uuid))) return null;
  const ids = new Map();
  if (image) ids.set(image.key, -1);
  let before = Number.MAX_SAFE_INTEGER;
  while (!ids.has(uuid) || (old && !ids.has(old))) {
    const {results} = await db.prepare(
      "SELECT id FROM revisions WHERE title = ? AND id < ? ORDER BY id DESC LIMIT 128"
    ).bind(title, before).all();
    if (!results.length) break;
    await Promise.all(results.map(async ({id}) => {
      const key = await revisionUuid(id);
      if (key === uuid || key === old) ids.set(key, id);
    }));
    before = results.at(-1).id;
    if (results.length < 128) break;
  }
  if (!ids.has(uuid) || (old && (!ids.has(old) || ids.get(old) >= ids.get(uuid)))) return null;
  return {id:ids.get(uuid), uuid, older:old ? {id:ids.get(old), uuid:old} : null};
}
