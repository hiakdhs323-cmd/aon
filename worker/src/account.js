import { OWNER_NAME } from "./admin-roles.js";

const initialized = new WeakSet();
const avatarBytes = 160 * 160 * 4;

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

export async function ensureAccountSchema(db) {
  if (initialized.has(db)) return;
  // Profile data never goes through the public wiki file catalogue.
  await db.prepare(`CREATE TABLE IF NOT EXISTS account_profiles (
    user_id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT ''
  )`).run();
  // A released name must never inherit contributions, ACLs or ownership.
  await db.prepare(`CREATE TABLE IF NOT EXISTS retired_usernames (
    username TEXT PRIMARY KEY NOT NULL COLLATE NOCASE
  )`).run();
  initialized.add(db);
}

export async function readProfile(db, userId) {
  if (!userId) return {email:"", avatar:""};
  await ensureAccountSchema(db);
  return await db.prepare("SELECT email, avatar FROM account_profiles WHERE user_id = ?").bind(userId).first()
    || {email:"", avatar:""};
}

function validAvatar(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length !== Math.ceil(avatarBytes / 3) * 4) return false;
  try {
    const bytes = atob(value);
    return bytes.length === avatarBytes && btoa(bytes) === value;
  } catch { return false; }
}

function validEmail(value) {
  if (value === "") return true;
  if (!value || value.length > 254 || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  const parts = value.split("@");
  if (parts.length !== 2 || !parts[0] || parts[0].length > 64 ||
      parts[0].split(".").some(label => !label || /[()<>,:;\[\]\\"]/.test(label))) return false;
  const labels = parts[1].split(".");
  return labels.length > 1 && labels.every(label =>
    /^[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?$/u.test(label));
}

export function validateProfileChange(body) {
  const picture = Object.hasOwn(body, "avatar");
  if (picture === Object.hasOwn(body, "email")) fail(400, "한 번에 한 가지 항목만 수정하세요.");
  const field = picture ? "avatar" : "email";
  const value = picture ? body.avatar : typeof body.email === "string" ? body.email.trim() : null;
  if (picture && !validAvatar(value)) fail(400, "프로필 사진 형식이 올바르지 않습니다.");
  if (!picture && !validEmail(value)) fail(400, "올바른 이메일 주소를 입력하세요.");
  return {field, value};
}

export async function saveProfile(db, user, body) {
  const {field, value} = validateProfileChange(body);
  await ensureAccountSchema(db);
  const saved = await db.prepare(`INSERT INTO account_profiles (user_id, ${field})
    SELECT users.id, ? FROM users JOIN sessions ON sessions.user_id = users.id
      WHERE users.id = ? AND users.username = ? AND sessions.token_hash = ?
    ON CONFLICT(user_id) DO UPDATE SET ${field} = excluded.${field}`)
    .bind(value, user.id, user.username, user.tokenHash).run();
  if (!saved.meta.changes) fail(409, "로그인한 계정이 변경되었습니다. 다시 확인하세요.");
}

// SQLite rolls back the entire batch if this NOT NULL / UNIQUE check fails.
// Validate the original session and name in the transaction, after reauthentication.
function retireName(db, user, extra = "", bindings = []) {
  return db.prepare(`INSERT INTO retired_usernames (username) VALUES ((
    SELECT u.username FROM users u JOIN sessions s ON s.user_id = u.id
    WHERE u.id = ? AND u.username = ? AND u.password_hash = ? AND s.token_hash = ?
      AND s.expires_at > ? AND s.absolute_expires_at > ? ${extra}
  ))`).bind(user.id, user.username, user.password_hash, user.tokenHash,
    new Date().toISOString(), new Date().toISOString(), ...bindings);
}

async function commit(db, statements) {
  try {
    await db.batch(statements);
  } catch (error) {
    if (/UNIQUE constraint failed|NOT NULL constraint failed: retired_usernames/i.test(error.message)) {
      fail(409, "이미 사용된 아이디이거나 계정 또는 사용자 문서가 변경되었습니다.");
    }
    throw error;
  }
}

// Keep all page-bound state, including deleted history, and refuse to merge
// unrelated pages. The SQL identifiers below are constants, never request data.
const references = [
  ["pages","title"], ["revisions","title"], ["page_stars","title"], ["page_aliases","title"],
  ["page_link_colors","title"], ["page_protections","title"], ["official_documents","title"],
  ["discussions","page_title"], ["edit_requests","page_title"],
  ["wiki_acl","target"], ["wiki_acl_events","target"]
];
const documentOnly = table => table.startsWith("wiki_acl") ? "scope = 'document' AND " : "";

export async function validateRename(env, user, requestedName) {
  const db = env.DB;
  const old = user.username;
  const name = typeof requestedName === "string" ? requestedName.trim() : "";
  if (old === OWNER_NAME || name === OWNER_NAME) fail(403, "사이트 소유자 아이디는 변경할 수 없습니다.");
  if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(name)) fail(400, "아이디는 한글/영문/숫자/_/- 2~20자로 입력하세요.");
  if (name.toLowerCase() === old.toLowerCase()) fail(400, "현재와 다른 아이디를 입력하세요.");
  await ensureAccountSchema(db);
  const sources = await db.prepare(`SELECT p.title, g.level FROM pages p
      LEFT JOIN page_protections g ON g.title = p.title WHERE p.title COLLATE NOCASE IN (?, ?)`)
    .bind("사용자:" + old, "User:" + old).all();
  for (const {title, level} of sources.results) {
    if (level === "admin" && !env.acl.user.isAdmin) fail(403, "보호된 사용자 문서는 관리자가 이동해야 합니다.");
    env.acl.requirePermission(title, "read");
    env.acl.requirePermission(title, "move");
    env.acl.requirePermission(title, "edit");
  }
  const checks = [
    "NOT EXISTS (SELECT 1 FROM users WHERE username = ? COLLATE NOCASE)",
    "NOT EXISTS (SELECT 1 FROM retired_usernames WHERE username = ?)",
    "NOT EXISTS (SELECT 1 FROM wiki_blocks WHERE target_type = 'user' AND target = ?)",
    `NOT EXISTS (SELECT 1 FROM wiki_acl a, json_each(a.rules) r
      WHERE json_extract(r.value, '$.condition') = 'user' AND json_extract(r.value, '$.value') = ? COLLATE NOCASE)`
  ];
  const bindings = [name, name, name, name];
  for (const [table, column] of [...references, ["page_aliases","alias"]]) {
    checks.push(`NOT EXISTS (SELECT 1 FROM ${table} WHERE ${documentOnly(table)}${column} COLLATE NOCASE IN (?, ?))`);
    bindings.push("사용자:" + name, "User:" + name);
  }
  // Reject existing conflicts before consuming a one-time code. Repeat
  // the same condition inside the write batch to cover concurrent changes.
  const available = checks.join(" AND ");
  if (!await db.prepare("SELECT 1 WHERE " + available).bind(...bindings).first()) {
    fail(409, "이미 사용된 아이디이거나 사용자 문서 또는 권한과 충돌하는 아이디입니다.");
  }
  return {name, available, bindings};
}

export async function renameAccount(env, user, {name, available, bindings}) {
  const db = env.DB;
  const old = user.username;
  const writes = [
    retireName(db, user, " AND " + available, bindings),
    db.prepare("UPDATE users SET username = ? WHERE id = ?").bind(name, user.id),
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    db.prepare("UPDATE wiki_blocks SET target = ?, public_target = ? WHERE target_type = 'user' AND target = ?")
      .bind(name, name, old)
  ];
  for (const [table, column] of [["revisions","editor"], ["discussions","author"], ["discussion_posts","author"],
    ["edit_requests","requester"], ["images","owner"]]) {
    writes.push(db.prepare(`UPDATE ${table} SET ${column} = ? WHERE ${column} = ? COLLATE NOCASE`).bind(name, old));
  }
  // Rewrite live, named rules only. Keep audit events and free text intact.
  const applies = `json_extract(r.value, '$.condition') = 'user' AND json_extract(r.value, '$.value') = ? COLLATE NOCASE`;
  writes.push(db.prepare(`UPDATE wiki_acl SET version = version + 1, rules = (
    SELECT json_group_array(json(CASE WHEN ${applies} THEN json_set(r.value, '$.value', ?) ELSE r.value END))
    FROM json_each(wiki_acl.rules) r)
    WHERE EXISTS (SELECT 1 FROM json_each(wiki_acl.rules) r WHERE ${applies})`).bind(old, name, old));
  const now = new Date().toISOString();
  for (const prefix of ["사용자:", "User:"]) {
    const from = prefix + old, to = prefix + name;
    for (const [table, column] of references) {
      writes.push(db.prepare(`UPDATE ${table} SET ${column} = ? WHERE ${documentOnly(table)}${column} = ? COLLATE NOCASE`)
        .bind(to, from));
    }
    writes.push(db.prepare(`INSERT INTO page_aliases (alias, title, created_at)
      SELECT ?, title, ? FROM pages WHERE title = ?`).bind(from, now, to));
  }
  await commit(db, writes);
  return name;
}

export function validateDeletion(user, confirmUsername) {
  if (user.username === OWNER_NAME) fail(403, "사이트 소유자 계정은 탈퇴할 수 없습니다.");
  if (confirmUsername !== user.username) fail(400, "탈퇴할 계정의 아이디를 정확히 입력하세요.");
}

export async function deleteAccount(db, user, securityDeletes) {
  await ensureAccountSchema(db);
  // Public contributions and moderation history stay attributed to the
  // retired name. No other account can acquire the name after deletion.
  await commit(db, [
    retireName(db, user),
    ...securityDeletes,
    ...["sessions", "wiki_admins", "page_stars", "account_profiles"].map(table =>
      db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(user.id)),
    db.prepare("DELETE FROM users WHERE id = ?").bind(user.id)
  ]);
}
