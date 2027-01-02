import { revisionUuid, resolveHistoryLink } from "./revision-uuid.js";
import { fileAttribution, fileLicenseNotice } from "./file-license-notice.js";
import { FRONT_PAGE, createFrontPageIfMissing, wikiShortcuts } from "./front-page.js";
import { extractNamuCategoryNames, isNamuRedirect } from "./category-source.js";
import { parseFileSource } from "./file-source.js";
import { prepareTableColors } from "./table-colors.js";
import { renderPictures, imageFileHash } from "./picture-article.js";
import { isReadLimitError, readLimitResponse } from "./d1-limit.js";
import { loadAcl, setPageProtection } from "./acl.js";
import { adminRoles, OWNER_NAME } from "./admin-roles.js";
import { documentSource, imageTitle, ensureFileMoves, moveImageDocument, uploadRevision, fileRevisionNumbers } from "./image-document.js";
import { ensureStars, listStars, setStar, starSummary } from "./stars.js";
import { activeBlock, blockHistory, changeBlock, publicReason, ensureBlocks } from "./blocks.js";
import { ensureAccountSchema, readProfile, validateProfileChange, saveProfile,
  validateRename, renameAccount, validateDeletion, deleteAccount } from "./account.js";
import { securityStatus, checkOtp, handleSecurity, clearSecurity } from "./security.js";
import { moderatePost } from "./discussion-moderation.js";
import { discussionVersion, discussionChanged, watchDiscussion } from "./discussion-live.js";
import { uploadMetadata, lookupImage, searchWiki, imageReferences, addPageThumbnails } from "./image-search.js";
import { SPELLING_BOT, correctSpelling, mayNeedSpelling } from "./spelling-bot.js";
import { initSync as initAonNamuMark, RendererOptions, parse_with_callbacks_and_options } from "../../Namu_test-main/namumark.js";
import AON_NAMU_WASM_MODULE from "../../Namu_test-main/namumark_bg.wasm";

// The special license view reads this exact article. Its protection is fixed
// even before creation and cannot be relaxed by a document or namespace ACL.
const LICENSE_PAGE = "라이선스";
const LICENSE_PROTECTION = { level: "admin", reason: "라이선스 문서는 위키 관리자만 편집하거나 복원할 수 있습니다." };

function ensureAonNamuWasm() {
  return initAonNamuMark({ module: AON_NAMU_WASM_MODULE });
}
// Keep Worker builds in sync with the regenerated SSR parser bundle.
function response(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}
function getSecurityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), xr-spatial-tracking=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Origin-Agent-Cluster": "?1",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-DNS-Prefetch-Control": "off",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  };
}
function getCors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGIN || "https://hiakdhs323-cmd.github.io").split(",").map(v => v.trim()).filter(Boolean);
  const trustedOrigin = origin && allowed.includes(origin) ? origin : (allowed[0] || "");
  return {
    ...getSecurityHeaders(),
    ...(trustedOrigin ? { "Access-Control-Allow-Origin": trustedOrigin } : {}),
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-AonWiki-Admin-Token,X-Admin-Bootstrap-Secret,X-AonWiki-Request,X-AonWiki-Request-Key",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function isStateChangingMethod(method) {
  return !["GET", "HEAD", "OPTIONS"].includes(String(method || "").toUpperCase());
}
function isTrustedStateChangingRequest(request, env) {
  if (!isStateChangingMethod(request.method)) return true;
  if (request.headers.get("X-AonWiki-Request") !== "1") return false;
  const origin = request.headers.get("Origin");
  if (origin) {
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(v => v.trim()).filter(Boolean);
    const sameOrigin = (() => {
      try { return origin === new URL(request.url).origin; } catch { return false; }
    })();
    if (!sameOrigin && !allowed.includes(origin)) return false;
  }
  return true;
}
async function readJsonBody(request, maxBytes = 512 * 1024) {
  const contentType = String(request.headers.get("Content-Type") || "").toLowerCase().split(";")[0].trim();
  if (contentType !== "application/json" && !contentType.endsWith("+json")) {
    const error = new Error("JSON 요청은 application/json 형식이어야 합니다.");
    error.status = 415;
    throw error;
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes) {
    const error = new Error("JSON 요청 본문이 너무 큽니다.");
    error.status = 413;
    throw error;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      const error = new Error("올바른 JSON 객체가 필요합니다.");
      error.status = 400;
      throw error;
    }
    return parsed;
  } catch (error) {
    if (error?.status) throw error;
    const invalid = new Error("올바른 JSON 요청이 아닙니다.");
    invalid.status = 400;
    throw invalid;
  }
}
function cleanTitle(value) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
}

function namuFileHash(data) {
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const value = Math.imul(hash ^ (0x9e3779b9 * (i + 1)), 0x85ebca6b);
    parts.push((value >>> 0).toString(16).padStart(8, "0"));
  }
  return parts.join("").slice(0, 56);
}
// Workers can cancel pending I/O when a request ends. Only cache completed setup.
let authRateLimitSchemaReady = false;
let adminTokenSchemaReady = false;
let wikiAdminSchemaReady = false;

async function ensureAuthRateLimitSchema(env) {
  if (!authRateLimitSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS auth_rate_limits (ip TEXT NOT NULL, action TEXT NOT NULL, attempts INTEGER NOT NULL, window_started_at TEXT NOT NULL, PRIMARY KEY(ip, action))").run();
    authRateLimitSchemaReady = true;
  }
}
async function authRateLimited(request, env, action, limit, windowMs) {
  await ensureAuthRateLimitSchema(env);
  const ip = String(request.headers.get("CF-Connecting-IP") || "unknown").slice(0, 64);
  const now = new Date().toISOString();
  const row = await env.DB.prepare("SELECT attempts, window_started_at FROM auth_rate_limits WHERE ip = ? AND action = ?").bind(ip, action).first();
  const age = row ? Date.now() - Date.parse(row.window_started_at) : Infinity;
  if (row && age >= 0 && age < windowMs && Number(row.attempts) >= limit) return true;
  if (!row || age < 0 || age >= windowMs) {
    await env.DB.prepare("INSERT INTO auth_rate_limits (ip, action, attempts, window_started_at) VALUES (?, ?, 1, ?) ON CONFLICT(ip, action) DO UPDATE SET attempts = 1, window_started_at = excluded.window_started_at").bind(ip, action, now).run();
  } else {
    await env.DB.prepare("UPDATE auth_rate_limits SET attempts = attempts + 1 WHERE ip = ? AND action = ?").bind(ip, action).run();
  }
  return false;
}
async function ensureAdminTokenTable(env) {
  if (!adminTokenSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_tokens (id TEXT PRIMARY KEY NOT NULL, token_hash TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_auth_attempts (ip TEXT PRIMARY KEY NOT NULL, attempts INTEGER NOT NULL, window_started_at TEXT NOT NULL)").run();
    adminTokenSchemaReady = true;
  }
}
async function ensureWikiAdminSchema(env) {
  if (!wikiAdminSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS wiki_admins (user_id TEXT PRIMARY KEY NOT NULL, granted_at TEXT NOT NULL, granted_by TEXT NOT NULL)").run();
    wikiAdminSchemaReady = true;
  }
}
function constantTimeEqual(left, right) {
  const a = String(left || ""), b = String(right || "");
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) difference |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return difference === 0;
}
async function isAdminRequest(request, env) {
  const authorization = request.headers.get("X-AonWiki-Admin-Token") || "";
  if (!authorization) return false;
  await ensureAdminTokenTable(env);
  const ip = String(request.headers.get("CF-Connecting-IP") || "unknown").slice(0, 64);
  const now = new Date().toISOString();
  const rate = await env.DB.prepare("SELECT attempts, window_started_at FROM admin_auth_attempts WHERE ip = ?").bind(ip).first();
  const windowAge = rate ? Date.now() - Date.parse(rate.window_started_at) : Infinity;
  if (rate && windowAge >= 0 && windowAge < 15 * 60 * 1000 && Number(rate.attempts) >= 10) return false;

  const presented = authorization;
  const saved = await env.DB.prepare("SELECT token_hash FROM admin_tokens WHERE id = 'primary'").first();
  let valid = false;
  if (saved) {
    valid = constantTimeEqual(await sha256(presented), saved.token_hash);
  } else if (env.ADMIN_TOKEN) {
    valid = constantTimeEqual(presented, env.ADMIN_TOKEN);
  }
  if (valid) {
    if (!saved) {
      await env.DB.prepare("INSERT INTO admin_tokens (id, token_hash, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO NOTHING")
        .bind(await sha256(presented), now).run();
      const confirmed = await env.DB.prepare("SELECT token_hash FROM admin_tokens WHERE id = 'primary'").first();
      valid = Boolean(confirmed && constantTimeEqual(await sha256(presented), confirmed.token_hash));
    }
    if (valid) {
      await env.DB.prepare("DELETE FROM admin_auth_attempts WHERE ip = ?").bind(ip).run();
      return true;
    }
  }
  if (!rate || windowAge < 0 || windowAge >= 15 * 60 * 1000) {
    await env.DB.prepare("INSERT INTO admin_auth_attempts (ip, attempts, window_started_at) VALUES (?, 1, ?) ON CONFLICT(ip) DO UPDATE SET attempts = 1, window_started_at = excluded.window_started_at")
      .bind(ip, now).run();
  } else {
    await env.DB.prepare("UPDATE admin_auth_attempts SET attempts = attempts + 1 WHERE ip = ?").bind(ip).run();
  }
  return false;
}
const SESSION_COOKIE_NAME = "__Host-aon_session";
const SESSION_IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const SESSION_ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1000;

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return "";
}
function makeSessionCookie(token, request) {
  let sameSite = "Lax";
  const origin = request.headers.get("Origin") || "";
  if (origin) {
    try {
      if (origin !== new URL(request.url).origin) sameSite = "None";
    } catch {}
  }
  return SESSION_COOKIE_NAME + "=" + token + "; Path=/; Secure; HttpOnly; SameSite=" + sameSite;
}
function clearSessionCookie() {
  return SESSION_COOKIE_NAME + "=; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=0";
}
// Only the active session has a usable cookie. Inactive rows keep the original
// user_id and absolute lifetime so existing revocation paths apply to them too.
const MAX_BROWSER_ACCOUNTS = 8;
function freshSessionToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function sessionConflict() {
  throw Object.assign(new Error("로그인 상태가 변경되었습니다. 계정 목록을 다시 확인하세요."), {status:409});
}
async function requireBrowserSession(request, env, body) {
  const current = await getSessionUser(request, env);
  if (!current) throw Object.assign(new Error("로그인이 만료되었습니다. 다시 로그인하세요."), {status:401});
  if (body.currentUsername !== undefined && body.currentUsername !== current.username) sessionConflict();
  return current;
}
async function browserAccounts(request, env) {
  const hash = await sha256(readCookie(request, SESSION_COOKIE_NAME));
  const now = new Date().toISOString();
  const {results} = await env.DB.prepare(`SELECT u.username FROM sessions active
    JOIN sessions other ON other.switch_group = active.switch_group
    JOIN users u ON u.id = other.user_id
    WHERE active.token_hash = ? AND active.expires_at > ? AND active.absolute_expires_at > ?
      AND other.token_hash LIKE 'inactive:%' AND other.expires_at > ? AND other.absolute_expires_at > ?
    ORDER BY other.rowid DESC LIMIT ?`).bind(hash, now, now, now, now, MAX_BROWSER_ACCOUNTS - 1).all();
  return results.map(row => row.username);
}
async function addBrowserSession(env, current, user) {
  const db = env.DB;
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const group = current.switch_group || crypto.randomUUID();
  const token = freshSessionToken();
  const tokenHash = await sha256(token);
  const expires = new Date(nowMs + SESSION_IDLE_TIMEOUT_MS).toISOString();
  const absolute = new Date(nowMs + SESSION_ABSOLUTE_TIMEOUT_MS).toISOString();
  // The first write is conditional on both logins still being valid. A racing
  // switch consumes the old hash, so a late add cannot attach to the winner.
  const [, issued, parked] = await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at <= ? OR absolute_expires_at <= ?").bind(now, now),
    db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at, absolute_expires_at, switch_group)
      SELECT ?, u.id, ?, ?, ? FROM users u JOIN sessions s ON s.token_hash = ?
      WHERE u.id = ? AND u.username = ? AND u.password_hash = ? AND s.user_id <> u.id
        AND (s.switch_group IS NULL OR s.switch_group = ?)
        AND NOT EXISTS (SELECT 1 FROM sessions WHERE switch_group = ? AND user_id = u.id)
        AND (SELECT count(*) FROM sessions WHERE switch_group = ?) < ?`)
      .bind(tokenHash, expires, absolute, group, current.tokenHash, user.id, user.username, user.password_hash,
        group, group, group, MAX_BROWSER_ACCOUNTS),
    db.prepare("UPDATE sessions SET token_hash = ?, switch_group = ? WHERE token_hash = ? AND changes() = 1")
      .bind("inactive:" + crypto.randomUUID(), group, current.tokenHash)
  ]);
  if (!issued.meta.changes || !parked.meta.changes) sessionConflict();
  return {token};
}
async function selectBrowserAccount(request, env, body, forget, cors) {
  const current = await requireBrowserSession(request, env, body);
  const db = env.DB;
  const username = typeof body.username === "string" ? body.username.trim() : "";
  if (!username || username.length > 40 || !current.switch_group) sessionConflict();
  const token = forget ? null : freshSessionToken();
  const nextHash = forget ? null : await sha256(token);
  const now = new Date().toISOString();
  // No lookups by username alone. A candidate must still be in this browser's
  // group and both sessions must be unexpired when the write takes place.
  const target = await db.prepare(`SELECT s.token_hash, u.username FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.switch_group = ? AND s.token_hash LIKE 'inactive:%'
    AND u.username = ? COLLATE NOCASE AND s.expires_at > ? AND s.absolute_expires_at > ?`)
    .bind(current.switch_group, username, now, now).first();
  if (!target) sessionConflict();
  if (forget) {
    const result = await db.prepare(`DELETE FROM sessions WHERE token_hash = ? AND switch_group = ?
      AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND switch_group = ?
        AND expires_at > ? AND absolute_expires_at > ?)`)
      .bind(target.token_hash, current.switch_group, current.tokenHash, current.switch_group, now, now).run();
    if (!result.meta.changes) sessionConflict();
    return response({ok:true, username:current.username}, 200, cors);
  }
  // Both updates run under a single SQLite write lock. No usable old cookie
  // survives the switch, and there is never a new login for an unlinked user.
  const [parked, selected] = await db.batch([
    db.prepare(`UPDATE sessions SET token_hash = ? WHERE token_hash = ? AND switch_group = ?
      AND expires_at > ? AND absolute_expires_at > ?
      AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND switch_group = ?
        AND expires_at > ? AND absolute_expires_at > ?)`)
      .bind("inactive:" + crypto.randomUUID(), current.tokenHash, current.switch_group, now, now,
        target.token_hash, current.switch_group, now, now),
    db.prepare("UPDATE sessions SET token_hash = ? WHERE token_hash = ? AND changes() = 1")
      .bind(nextHash, target.token_hash)
  ]);
  if (!parked.meta.changes || !selected.meta.changes) sessionConflict();
  return response({ok:true, username:target.username}, 200, {...cors, "Set-Cookie":makeSessionCookie(token, request)});
}
async function createUserSession(env, userId, username, expectedHash) {
  await ensureUserSchema(env);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const idleExpiresAt = new Date(nowMs + SESSION_IDLE_TIMEOUT_MS).toISOString();
  const absoluteExpiresAt = new Date(nowMs + SESSION_ABSOLUTE_TIMEOUT_MS).toISOString();
  const token = freshSessionToken();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ? OR absolute_expires_at <= ?").bind(now, now).run();
  // A concurrent rename, password change or deletion invalidates a pending login.
  const issued = await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at, absolute_expires_at)
    SELECT ?, id, ?, ? FROM users WHERE id = ? AND username = ? AND password_hash = ?`)
    .bind(await sha256(token), idleExpiresAt, absoluteExpiresAt, userId, username, expectedHash).run();
  if (!issued.meta.changes) throw Object.assign(new Error("계정이 변경되었습니다. 다시 로그인하세요."), {status:409});
  return { token, expiresAt: idleExpiresAt, absoluteExpiresAt };
}
async function refreshSessionIdleTimeout(request, env) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!/^[a-f0-9]{64}$/i.test(token)) return;
  await ensureUserSchema(env);
  const tokenHash = await sha256(token);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const session = await env.DB.prepare("SELECT expires_at, absolute_expires_at, switch_group FROM sessions WHERE token_hash = ?")
    .bind(tokenHash).first();
  if (!session) return;
  const expiresAt = Date.parse(session.expires_at);
  const absoluteExpiresAt = Date.parse(session.absolute_expires_at);
  if (!Number.isFinite(expiresAt) || !Number.isFinite(absoluteExpiresAt) || expiresAt <= nowMs || absoluteExpiresAt <= nowMs) return;
  if (session.switch_group) {
    // Share browser activity, but never revive expired logins or extend an
    // account's own absolute deadline. Background polls are excluded upstream.
    await env.DB.prepare(`UPDATE sessions SET expires_at = min(?, absolute_expires_at)
      WHERE switch_group = ? AND expires_at > ? AND absolute_expires_at > ?
        AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND switch_group = ?
          AND expires_at > ? AND absolute_expires_at > ?)`)
      .bind(new Date(nowMs + SESSION_IDLE_TIMEOUT_MS).toISOString(), session.switch_group, now, now,
        tokenHash, session.switch_group, now, now).run();
    return;
  }
  const nextExpiresAt = new Date(Math.min(nowMs + SESSION_IDLE_TIMEOUT_MS, absoluteExpiresAt)).toISOString();
  await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ? AND expires_at > ? AND absolute_expires_at > ?")
    .bind(nextExpiresAt, tokenHash, now, now).run();
}
async function getSessionUser(request, env, includePasswordFields = false) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  await ensureUserSchema(env);
  const tokenHash = await sha256(token);
  const now = new Date().toISOString();
  const userFields = includePasswordFields
    ? "users.id, users.username, users.salt, users.password_hash, users.password_iterations"
    : "users.id, users.username, users.created_at";
  const user = await env.DB.prepare(
    "SELECT " + userFields + ", sessions.expires_at, sessions.absolute_expires_at, sessions.switch_group " +
    "FROM sessions JOIN users ON users.id = sessions.user_id " +
    "WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND sessions.absolute_expires_at > ?"
  ).bind(tokenHash, now, now).first();
  if (!user) return null;
  return { ...user, tokenHash };
}
async function currentUser(request, env) {
  if (env.acl) return env.acl.user;
  const user = await getSessionUser(request, env);
  if (user) {
    await ensureWikiAdminSchema(env);
    const admin = await env.DB.prepare("SELECT user_id FROM wiki_admins WHERE user_id = ?").bind(user.id).first();
    return { id: user.id, username: user.username, joinedAt: user.created_at, role: admin ? "admin" : "user", isAdmin: Boolean(admin),
      hasAccount: true, canManageAdmins: Boolean(admin) && user.username === OWNER_NAME };
  }
  if (await isAdminRequest(request, env)) return { username: "위키 관리자", role: "admin", isAdmin: true, canManageAdmins: true };
  return null;
}
function anonymousEditorIdentity(request) {
  const raw = String(request.headers.get("CF-Connecting-IP") || "").trim().toLowerCase();
  const ipv4 = raw.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  const validIPv4 = Boolean(ipv4 && ipv4.slice(1).every(part => Number(part) >= 0 && Number(part) <= 255));
  const validIPv6 = raw.includes(":") && raw.length <= 45 && /^(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$/i.test(raw);
  const ip = validIPv4 || validIPv6 ? raw : "";
  return {
    username: ip ? "IP " + ip : "IP 알 수 없음",
    ip,
    role: "anonymous",
    isAdmin: false,
    isAnonymous: true
  };
}
let pageProtectionSchemaReady = false;
let officialDocumentSchemaReady = false;
let pageAliasSchemaReady = false;
let pageLinkColorsSchemaReady = false;
let imageSchemaReady = false;
let revisionSchemaReady = false;
async function ensureRevisionSchema(env) {
  if (revisionSchemaReady) return;
  const db = env.DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, editor TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  const { results } = await db.prepare("PRAGMA table_info(revisions)").all();
  for (const [name, type] of [["summary", "TEXT NOT NULL DEFAULT ''"], ["is_deleted", "INTEGER NOT NULL DEFAULT 0"], ["acl_change", "TEXT"]]) {
    if (results.some(column => column.name === name)) continue;
    try {
      await db.prepare(`ALTER TABLE revisions ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      // Another Worker may have added the same column during deployment.
      if (!/duplicate column name/i.test(error.message)) throw error;
    }
  }
  await ensureFileMoves(db);
  revisionSchemaReady = true;
}
async function wasPageDeleted(env, title) {
  await ensureRevisionSchema(env);
  const latest = await env.DB.prepare("SELECT is_deleted FROM revisions WHERE title = ? ORDER BY id DESC LIMIT 1").bind(title).first();
  return latest?.is_deleted === 1;
}
// The token identity contains a space, which registered usernames cannot use.
// Callers supply fixed column expressions, never input from the request.
function adminAuthorSql(author) {
  return `(${author} = '위키 관리자' OR EXISTS (
    SELECT 1 FROM users u JOIN wiki_admins a ON a.user_id = u.id
    WHERE u.username = ${author} COLLATE NOCASE
  ))`;
}

// A file can return to a former name, losing the alias that was used
// for its earlier move. Its recorded title pair stays with the revision.
const movementSql = `
  COALESCE((SELECT old_title FROM file_moves WHERE revision_id = r.id),
    (SELECT a.alias FROM page_aliases a WHERE r.acl_change IS NULL
      AND r.title NOT LIKE '파일:%' AND a.title = r.title AND a.created_at = r.created_at LIMIT 1)) AS moved_from,
  (SELECT new_title FROM file_moves WHERE revision_id = r.id) AS moved_to`;

// The stored restore summary references a global ID. Resolve it only for a
// preceding, restorable revision of this title, even outside the visible page.
const revisionMetadataSql = `
  r.acl_change,
  CASE WHEN r.is_deleted = 0 AND r.summary LIKE '이전 버전 #% 복원' THEN (
    SELECT (SELECT count(*) FROM revisions p WHERE p.title = src.title AND p.id <= src.id)
    FROM revisions src
    WHERE src.id = CAST(substr(r.summary, 8) AS INTEGER) AND src.title = r.title
      AND src.id < r.id AND src.is_deleted = 0 AND r.summary = '이전 버전 #' || src.id || ' 복원'
  ) END AS restored_no,
  ${adminAuthorSql("r.editor")} AS is_admin`;

async function ensureRevisionReadSchema(env) {
  await ensureRevisionSchema(env);
  await ensureUserSchema(env);
  await ensureWikiAdminSchema(env);
}

function withAclChange(row) {
  return row.acl_change ? {...row, acl_change: JSON.parse(row.acl_change)} : row;
}

function withAuthorRole(row) {
  return { ...withAclChange(row), is_admin: Boolean(row.is_admin) };
}

// Some imported pages predate revisions. Capture only unrecorded live text
// inside the same D1 transaction that removes or replaces it.
function preserveLiveRevision(db, title, summary, upload = null) {
  return db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
    SELECT p.title, p.content, '아온위키', p.updated_at, ?
    FROM pages p LEFT JOIN revisions last ON last.id = (
      SELECT id FROM revisions WHERE title = p.title ORDER BY id DESC LIMIT 1
    )
    WHERE p.title = ? AND (last.id IS NULL OR last.is_deleted = 1 OR last.content <> p.content)
      ${upload ? "AND p.content <> '' AND EXISTS (SELECT 1 FROM images WHERE id = ? AND '파일:' || filename = p.title)" : ""}`)
    .bind(summary, title, ...(upload ? [upload.key] : []));
}
// Record a save only if its page still exists. The page write and this
// statement run in a single D1 batch, so a late save cannot mask a deletion.
function recordPageChange(db, title, updatedAt, editor, summary) {
  return db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
    SELECT title, content, ?, updated_at, ? FROM pages WHERE title = ? AND updated_at = ? AND changes() = 1`)
    .bind(editor, summary, title, updatedAt);
}
// Keep the contributor's exact submission, the optional correction and the
// published page together. No follow-up task can race a newer edit or deletion.
async function saveWithSpelling(db, writes, humanIndex, title, source, now, previousTitle) {
  let correction = null;
  // Keep the exact license text reviewed by the administrator.
  if (title !== LICENSE_PAGE && mayNeedSpelling.test(source)) {
    const prior = previousTitle
      ? await db.prepare("SELECT content FROM pages WHERE title = ?").bind(previousTitle).first()
      : null;
    correction = correctSpelling(source, prior?.content);
  }
  // The history identifies a move by the time of the title alias. Give the
  // bot a distinct timestamp and preserve the submitted timestamp on the move.
  const updatedAt = correction ? new Date(Date.parse(now) + 1).toISOString() : now;
  if (correction) {
    writes.push(
      db.prepare(`UPDATE pages SET content = ?, updated_at = ?
        WHERE title = ? AND updated_at = ? AND content = ? AND changes() = 1`)
        .bind(correction.content, updatedAt, title, now, source),
      recordPageChange(db, title, updatedAt, SPELLING_BOT, "맞춤법·띄어쓰기 자동 교정 " + correction.count + "건")
    );
  }
  const results = await db.batch(writes);
  const applied = correction && results.at(-1).meta.changes;
  return {
    saved: results[0].meta.changes,
    updated_at: applied ? updatedAt : now,
    spellingBot: applied ? {
      count: correction.count,
      originalId: results[humanIndex].meta.last_row_id,
      revisionId: results.at(-1).meta.last_row_id
    } : null
  };
}

async function ensurePageProtectionSchema(env) {
  if (!pageProtectionSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS page_protections (title TEXT PRIMARY KEY NOT NULL, level TEXT NOT NULL CHECK(level IN ('registered','admin')), reason TEXT NOT NULL DEFAULT '', protected_by TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    pageProtectionSchemaReady = true;
  }
}
async function ensureOfficialDocumentSchema(env) {
  if (!officialDocumentSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS official_documents (title TEXT PRIMARY KEY NOT NULL, marked_by TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    officialDocumentSchemaReady = true;
  }
}
async function checkPageEditPermission(env, user, title, protectionTitle = title, protection = undefined) {
  if (!user) return { status: 401, error: "문서를 편집하려면 로그인하세요." };
  if ((title === FRONT_PAGE || protectionTitle === FRONT_PAGE) && !user.isAdmin) return { status: 403, error: "대문은 위키 관리자만 편집하거나 복원할 수 있습니다." };
  if ((title === "대문" || protectionTitle === "대문") && !user.isAdmin) return { status: 403, error: "대문은 위키 관리자만 편집하거나 복원할 수 있습니다." };
  if ((title === LICENSE_PAGE || protectionTitle === LICENSE_PAGE) && !user.isAdmin) {
    return { status: 403, error: LICENSE_PROTECTION.reason };
  }
  if (env.acl && (!env.acl.canRead(protectionTitle) || !env.acl.allowed(protectionTitle, "edit"))) {
    return {status:403, error:"문서 ACL에 따라 편집 권한이 없습니다."};
  }
  if (protection === undefined) {
    await ensurePageProtectionSchema(env);
    protection = await env.DB.prepare("SELECT level FROM page_protections WHERE title = ?").bind(protectionTitle).first();
  }
  if (protection?.level === "admin" && !user.isAdmin) {
    return { status: 403, error: "이 문서는 관리자만 편집하거나 복원할 수 있도록 보호되어 있습니다." };
  }
  if (protection?.level === "registered" && !user.isAdmin && user.role !== "user") {
    return { status: 403, error: "이 문서는 로그인한 회원만 편집하거나 복원할 수 있도록 보호되어 있습니다." };
  }
  return null;
}
async function ensurePageAliasSchema(env) {
  if (!pageAliasSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS page_aliases (alias TEXT PRIMARY KEY COLLATE NOCASE, title TEXT NOT NULL, created_at TEXT NOT NULL)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_page_aliases_title ON page_aliases(title)").run();
    pageAliasSchemaReady = true;
  }
}
async function ensurePageLinkColorsSchema(env) {
  if (!pageLinkColorsSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS page_link_colors (title TEXT PRIMARY KEY NOT NULL, config_json TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL DEFAULT '')").run();
    pageLinkColorsSchemaReady = true;
  }
}
async function ensureImageSchema(env) {
  if (!imageSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY NOT NULL, content_type TEXT NOT NULL, data_base64 TEXT NOT NULL, filename TEXT NOT NULL, created_at TEXT NOT NULL, owner TEXT NOT NULL DEFAULT '')").run();
    const columns = await env.DB.prepare("PRAGMA table_info(images)").all();
    if (!(columns.results || []).some(column => column.name === "owner")) {
      await env.DB.prepare("ALTER TABLE images ADD COLUMN owner TEXT NOT NULL DEFAULT ''").run();
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS image_aliases (alias TEXT PRIMARY KEY COLLATE NOCASE, image_id TEXT NOT NULL, created_at TEXT NOT NULL)").run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_metadata (
      image_id TEXT PRIMARY KEY NOT NULL REFERENCES images(id) ON DELETE CASCADE,
      source TEXT NOT NULL DEFAULT '', license TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT ''
    )`).run();
    imageSchemaReady = true;
  }
}

let discussionSchemaReady = false;
async function ensureDiscussionSchema(env) {
  if (!discussionSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS discussions (id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_post_at TEXT NOT NULL, reply_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')), deleted_at TEXT NOT NULL DEFAULT '', deleted_by TEXT NOT NULL DEFAULT '')").run();
    // Keep the original status CHECK and foreign keys intact. Old readers
    // safely see a paused discussion as closed.
    const columns = await env.DB.prepare("PRAGMA table_info(discussions)").all();
    if (!columns.results.some(column => column.name === "is_paused")) {
      try {
        await env.DB.prepare("ALTER TABLE discussions ADD COLUMN is_paused INTEGER NOT NULL DEFAULT 0 CHECK(is_paused IN (0,1))").run();
      } catch (error) {
        if (!/duplicate column name/i.test(error.message)) throw error;
      }
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS discussion_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, discussion_id INTEGER NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL, edited_at TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0, FOREIGN KEY(discussion_id) REFERENCES discussions(id))").run();
    // Old posts remain ordinary replies. Never infer past events from their
    // text or from a thread's current state.
    const postColumns = await env.DB.prepare("PRAGMA table_info(discussion_posts)").all();
    const fields = {
      status_event: "TEXT NOT NULL DEFAULT '' CHECK(status_event IN ('','open','pause','close'))",
      event_type: "TEXT NOT NULL DEFAULT '' CHECK(event_type IN ('','title','move','hide','restore','pin','unpin'))",
      is_hidden: "INTEGER NOT NULL DEFAULT 0 CHECK(is_hidden IN (0,1))",
      is_pinned: "INTEGER NOT NULL DEFAULT 0 CHECK(is_pinned IN (0,1))"
    };
    for (const [name, definition] of Object.entries(fields)) {
      if (postColumns.results.some(column => column.name === name)) continue;
      try {
        await env.DB.prepare(`ALTER TABLE discussion_posts ADD COLUMN ${name} ${definition}`).run();
      } catch (error) {
        if (!/duplicate column name/i.test(error.message)) throw error;
      }
    }
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussions_last_post ON discussions(deleted_at, last_post_at DESC)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussions_page_title ON discussions(page_title, deleted_at, last_post_at DESC)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussion_posts_topic ON discussion_posts(discussion_id, id)").run();
    await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_discussion_pinned ON discussion_posts(discussion_id) WHERE is_pinned = 1").run();
    discussionSchemaReady = true;
  }
}

async function ensureDiscussionReadSchema(env) {
  await ensureDiscussionSchema(env);
  await ensureUserSchema(env);
  await ensureWikiAdminSchema(env);
}

function discussionPaging(params) {
  return {
    limit: Math.min(50, Math.max(1, Number.parseInt(params.get("limit"), 10) || 20)),
    offset: Math.min(100000, Math.max(0, Number.parseInt(params.get("offset"), 10) || 0))
  };
}

function discussionMoveText(title) {
  return "스레드를 " + title + " 문서로 이동";
}

function discussionPost(row, pageTitle) {
  // An old destination might since have been restricted or renamed. Only
  // name the current document, whose read ACL has already been checked.
  if (row.event_type === "move" && row.body !== discussionMoveText(pageTitle)) {
    row.body = "스레드를 다른 문서로 이동";
  }
  return withAuthorRole(row);
}

// Read one page of previews together. Count hidden and deleted posts for
// permanent anchors without selecting their bodies or displacing visible posts.
async function addDiscussionPreviews(env, topics) {
  if (!topics.length) return;
  const byId = new Map(topics.map(topic => {
    topic.posts = [];
    return [topic.id, topic];
  }));
  const {results} = await env.DB.prepare(`
    SELECT p.id, p.discussion_id, p.body, p.author, p.created_at, p.edited_at,
           p.status_event, p.event_type, p.is_hidden, p.is_pinned,
           ${adminAuthorSql("p.author")} AS is_admin,
           1 + (SELECT count(*) FROM discussion_posts earlier
                WHERE earlier.discussion_id = d.id AND earlier.id <= p.id) AS number
    FROM discussions d JOIN discussion_posts p ON p.id IN (
      SELECT recent.id FROM discussion_posts recent
      WHERE recent.discussion_id = d.id AND recent.is_deleted = 0 AND recent.is_hidden = 0
      ORDER BY recent.id DESC LIMIT 3
    )
    WHERE d.deleted_at = '' AND d.id IN (${topics.map(() => "?").join(",")})
    ORDER BY d.id, p.id
  `).bind(...byId.keys()).all();
  for (const {discussion_id, ...post} of results) {
    const topic = byId.get(discussion_id);
    topic.posts.push(discussionPost(post, topic.page_title));
  }
}

// Compare the thread that passed authorization and record the operation in
// one transaction. Only actual replies change reply_count. The assignment
// expressions below are fixed SQL supplied by this module, never the request.
async function changeThread(db, thread, actor, now, assignment, values, message, type, status = "") {
  const destination = type === "move" ? documentSource(values[0]) : null;
  const moveTarget = destination ? " AND EXISTS (" + destination.sql + ")" : "";
  const [changed, posted] = await db.batch([
    db.prepare(`UPDATE discussions SET ${assignment}, updated_at = ?, last_post_at = ?
      WHERE id = ? AND deleted_at = '' AND page_title = ? AND title = ? AND author = ?
        AND status = ? AND is_paused = ? AND updated_at = ?${moveTarget}`)
      .bind(...values, now, now, thread.id, thread.page_title, thread.title, thread.author,
        thread.status, thread.is_paused, thread.updated_at, ...(destination?.args || [])),
    db.prepare(`INSERT INTO discussion_posts (discussion_id, body, author, created_at, event_type, status_event)
      SELECT ?, ?, ?, ?, ?, ? WHERE changes() = 1`).bind(thread.id, message, actor, now, type, status)
  ]);
  if (!changed.meta.changes) return null;
  discussionChanged(db, thread.id);
  return Number(posted.meta.last_row_id);
}

let editRequestSchemaReady = false;
async function ensureEditRequestSchema(env) {
  if (!editRequestSchemaReady) {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS edit_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL, requester TEXT NOT NULL, proposed_content TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', base_updated_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')), created_at TEXT NOT NULL, reviewed_by TEXT NOT NULL DEFAULT '', reviewed_at TEXT NOT NULL DEFAULT '')"
    ).run();
    // Existing requests stay private. Only the submitter of a new request can opt in.
    const extra = {
      base_content: "TEXT", delta: "INTEGER", published: "INTEGER NOT NULL DEFAULT 0",
      owner_hash: "TEXT NOT NULL DEFAULT ''", edited_at: "TEXT NOT NULL DEFAULT ''",
      close_reason: "TEXT NOT NULL DEFAULT ''", version: "INTEGER NOT NULL DEFAULT 1"
    };
    const columns = await env.DB.prepare("PRAGMA table_info(edit_requests)").all();
    for (const [column, type] of Object.entries(extra)) {
      if (columns.results.some(row => row.name === column)) continue;
      try {
        await env.DB.prepare(`ALTER TABLE edit_requests ADD COLUMN ${column} ${type}`).run();
      } catch (error) {
        if (!/duplicate column name/i.test(error.message)) throw error;
      }
    }
    editRequestSchemaReady = true;
  }
}

async function ownsEditRequest(request, user, row) {
  if (!row.owner_hash) return false;
  if (row.owner_hash === "account") return user?.username === row.requester;
  const key = request.headers.get("X-AonWiki-Request-Key");
  return Boolean(key && key.length === 36 && constantTimeEqual(await sha256(key), row.owner_hash));
}

function publicRequestName(name) {
  return name?.startsWith("IP ") ? "비로그인 사용자" : name;
}

async function describeEditRequest(env, request, user, row, detail, canRequest) {
  const {id, page_title, created_at, reviewed_at, status} = row;
  const result = {id, page_title, created_at, reviewed_at, status};
  const owner = detail && await ownsEditRequest(request, user, row);
  const fileOffset = detail && await documentImage(env, page_title, true) ? 1 : 0;
  if (!user?.isAdmin && !owner && !row.published) {
    if (!detail || status !== "accepted") return result;
    // Historical approvals are already public in the page history. Only link
    // a verified matching revision, never expose the original private submission.
    await ensureRevisionSchema(env);
    const rev = await env.DB.prepare(`SELECT r.id, r.editor,
      (SELECT COUNT(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no,
      (SELECT MAX(p.id) FROM revisions p WHERE p.title = r.title AND p.id < r.id AND p.is_deleted = 0 AND p.acl_change IS NULL) AS base_id
      FROM revisions r WHERE r.title = ? AND r.created_at = ? AND r.is_deleted = 0 AND r.summary LIKE ?
      ORDER BY r.id DESC LIMIT 1`).bind(page_title, reviewed_at, "편집 요청 #" + id + " 승인:%").first();
    if (!rev) return result;
    result.accepted = {id:rev.id, rev_no:rev.rev_no + fileOffset};
    result.reviewed_by = publicRequestName(rev.editor);
    if (rev.base_id) result.base = {id:rev.base_id};
    return result;
  }
  const name = value => user?.isAdmin ? value : publicRequestName(value);
  Object.assign(result, {requester: name(row.requester), delta: row.delta, edited_at: row.edited_at});
  if (!detail) return result;
  await ensureRevisionSchema(env);
  // Match by timestamp within this page, using the same page-local numbers as history.
  const revision = stamp => env.DB.prepare(`SELECT id, content,
    (SELECT COUNT(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no
    FROM revisions r WHERE title = ? AND created_at = ? AND is_deleted = 0 AND acl_change IS NULL ORDER BY id DESC LIMIT 1`)
    .bind(page_title, stamp).first();
  const [page, base, accepted] = await Promise.all([
    env.DB.prepare("SELECT content, updated_at FROM pages WHERE title = ?").bind(page_title).first(),
    revision(row.base_updated_at), status === "accepted" ? revision(reviewed_at) : null
  ]);
  const stale = !page || page.updated_at !== row.base_updated_at;
  const baseContent = row.base_content ?? base?.content ?? (stale ? null : page.content);
  const info = rev => rev ? {id: rev.id, rev_no: rev.rev_no + fileOffset} : null;
  const canManage = canRequest && Boolean(user?.isAdmin || owner);
  return {...result, reviewed_by: name(row.reviewed_by), summary: row.summary, proposed_content: row.proposed_content,
    base_updated_at: row.base_updated_at, base_content: baseContent, close_reason: row.close_reason,
    delta: baseContent == null ? null : row.proposed_content.length - baseContent.length,
    base: info(base), accepted: info(accepted), published: !!row.published, stale, version: row.version,
    canAccept: Boolean(user?.isAdmin && !stale), canEdit: canRequest && owner, canClose: canManage,
    canReopen: canManage && Boolean(user?.isAdmin || row.requester === row.reviewed_by)};
}

function cleanImageName(value, contentType) {
  const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg" })[contentType] || "img";
  let name = String(value || "").normalize("NFC").replace(/[\\/:*?"<>|]/g, "_").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  name = name.replace(/\.(?:png|jpe?g|gif|webp|svg)$/i, "").replace(/[. ]+$/g, "").slice(0, 100);
  if (!name) name = "image";
  return name + "." + extension;
}
function validateSvgUpload(text) {
  const svg = String(text || "").trim();
  if (!svg || svg.length > 1024 * 1024) throw new Error("SVG 파일은 1MB 이하만 지원합니다.");
  if (!/^<svg(?:\s|>)/i.test(svg.replace(/^<\?xml[^>]*>\s*/i, ""))) throw new Error("올바른 SVG 파일이 아닙니다.");
  if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed|audio|video|use)\b|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html|url\s*\(\s*['"]?\s*(?:https?:|\/\/|javascript:)|\b(?:href|xlink:href)\s*=\s*['"]\s*(?:https?:|\/\/|javascript:|data:)/i.test(svg)) {
    throw new Error("보안상 스크립트, 외부 리소스 또는 실행 가능한 요소가 포함된 SVG는 업로드할 수 없습니다.");
  }
  if (!/<\/svg\s*>\s*$/i.test(svg)) throw new Error("SVG 문서가 올바르게 닫혀 있지 않습니다.");
  return svg;
}
function hasValidRasterImageSignature(bytes, contentType) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (contentType === "image/png") {
    return data.length >= 8 && [137,80,78,71,13,10,26,10].every((value,index) => data[index] === value);
  }
  if (contentType === "image/jpeg") return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (contentType === "image/gif") {
    const header = new TextDecoder().decode(data.subarray(0,6));
    return header === "GIF87a" || header === "GIF89a";
  }
  if (contentType === "image/webp") {
    return data.length >= 12
      && new TextDecoder().decode(data.subarray(0,4)) === "RIFF"
      && new TextDecoder().decode(data.subarray(8,12)) === "WEBP";
  }
  return false;
}
function makeAdminToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function imageNameMatches(filename, hash, extension) {
  const value = String(filename || "");
  const dot = value.lastIndexOf(".");
  const base = dot > 0 ? value.slice(0, dot) : value;
  const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
  return imageFileHash(base).toLowerCase() === String(hash || "").toLowerCase()
    && ext === String(extension || "").toLowerCase();
}
function mediaAssetPath(id) {
  const key = String(id || "").trim();
  return "/media/" + encodeURIComponent(key) + "?aonwiki_image=" + encodeURIComponent(key);
}


const SERVER_WIKI_TAGS = new Set("A ABBR B BDI BDO BLOCKQUOTE BR CAPTION CENTER CODE COL COLGROUP DD DEL DETAILS DIV DL DT EM FIGCAPTION FIGURE FONT FOOTNOTE_TITLE H1 H2 H3 H4 H5 H6 HR I IFRAME IMG INS KBD LI MARK OL P PRE Q RUBY RT RP S SAMP SMALL SPAN STRIKE STRONG STYLE SUB SUMMARY SUP TABLE TBODY TD TFOOT TH THEAD TR TT U UL VAR VIDEO AUDIO SOURCE".split(" "));
const SERVER_WIKI_ATTRS = new Set("alt allow allowfullscreen class colspan data-namumark-action fn_target frameborder height href id lang loading open poster referrerpolicy rel rowspan src start style target title type width align valign controls loop muted".split(" "));
function sanitizeServerWikiStyle(raw) {
  const allowed = new Set(["color","background","background-color","font-size","font-weight","font-style","text-align","text-decoration","text-transform","line-height","letter-spacing","word-spacing","width","max-width","min-width","height","max-height","min-height","margin","margin-left","margin-right","margin-top","margin-bottom","padding","border","border-top","border-right","border-bottom","border-left","border-color","border-top-color","border-right-color","border-bottom-color","border-left-color","border-width","border-top-width","border-right-width","border-bottom-width","border-left-width","border-style","border-top-style","border-right-style","border-bottom-style","border-left-style","border-radius","border-collapse","float","clear","display","vertical-align","white-space","list-style-type","image-rendering","object-fit","overflow","overflow-wrap","box-shadow","opacity"]);
  const themeVariable = /^--aonwiki-table-(?:(?:bg|fg|border)-(?:light|dark)|auto-fg-(?:light|dark))$/;
  const safeColor = /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|(?:rgba?|hsla?)\([\d.%+\-/ ,]+\))$/i;
  const output=[];
  String(raw||"").split(";").forEach(entry=>{
    const at=entry.indexOf(":");if(at<1)return;
    const rawKey=entry.slice(0,at).trim().toLowerCase();
    const key=rawKey.replace(/^\\2d\s+\\2d\s+/i,"--");
    const value=entry.slice(at+1).trim();
    const isThemeVariable=themeVariable.test(key);
    if((!allowed.has(key)&&!isThemeVariable)||!value||/url\s*\(|expression|javascript|@import|[<>{}]/i.test(value))return;
    if(isThemeVariable&&!safeColor.test(value))return;
    output.push(key+":"+value);
  });
  return output.join(";");
}
function sanitizeServerWikiStylesheet(raw) {
  const allowedSelectorPart=/^(?:\*|[a-z][a-z0-9-]*|[.#][a-z_][a-z0-9_-]*)(?::(?:hover|focus|active|first-child|last-child|only-child|nth-child\(\d+(?:n[+-]\d+)?\)|nth-of-type\(\d+(?:n[+-]\d+)?\)))?$/i;
  const rules=String(raw||"").replace(/\/\*[\s\S]*?\*\//g,"").match(/[^{}]+\{[^{}]*\}/g)||[];
  const safe=[];
  for(const rule of rules){
    const brace=rule.indexOf("{");
    const declarations=sanitizeServerWikiStyle(rule.slice(brace+1,rule.lastIndexOf("}")));
    if(!declarations)continue;
    const selectors=rule.slice(0,brace).trim().split(",").map(value=>value.trim());
    if(!selectors.length||selectors.length>20)continue;
    const valid=selectors.filter(selector=>{
      const parts=selector.split(/\s*>\s*|\s+/).filter(Boolean);
      return parts.length>0&&parts.length<=8&&parts.every(part=>allowedSelectorPart.test(part));
    });
    if(valid.length)safe.push(valid.map(selector=>".wiki-content "+selector).join(",")+"{"+declarations+"}");
  }
  return safe.join("\n");
}
const ADMIN_LINK_COLOR_KEYS = new Set(["light", "dark", "visited-light", "visited-dark", "hover-light", "hover-dark"]);
function normalizeAdminLinkColor(value) {
  const color = String(value || "").trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color.toLowerCase();
  if (/^[a-z]{1,20}$/i.test(color) && !/^(?:inherit|initial|unset|revert|revert-layer|currentcolor)$/i.test(color)) return color.toLowerCase();
  if (/^rgba?\(\s*\d{1,3}(?:\.\d+)?%?(?:\s*,\s*|\s+)\d{1,3}(?:\.\d+)?%?(?:\s*,\s*|\s+)\d{1,3}(?:\.\d+)?%?(?:\s*[,/]\s*(?:0|1|0?\.\d+|\d{1,3}%))?\s*\)$/i.test(color)) return color;
  if (/^hsla?\(\s*-?\d+(?:\.\d+)?(?:deg|rad|turn)?(?:\s*,\s*|\s+)\d{1,3}(?:\.\d+)?%(?:\s*,\s*|\s+)\d{1,3}(?:\.\d+)?%(?:\s*[,/]\s*(?:0|1|0?\.\d+|\d{1,3}%))?\s*\)$/i.test(color)) return color;
  return "";
}
function extractAdminLinkColors(source) {
  const colors = {}, errors = [];
  let found = false;
  const input = String(source || "");
  const content = input.replace(/^\{\{\{#!linkcolor[ \t]*\r?\n([\s\S]*?)^\}\}\}[ \t]*(?:\r?\n|$)/gim, (_block, body) => {
    found = true;
    for (const [index, rawLine] of String(body || "").split(/\r?\n/).entries()) {
      const line = rawLine.trim();
      if (!line) continue;
      const separator = line.indexOf(":");
      if (separator < 1) { errors.push("링크 색상 설정 " + (index + 1) + "번째 줄은 key: color 형식이어야 합니다."); continue; }
      const key = line.slice(0, separator).trim().toLowerCase();
      if (!ADMIN_LINK_COLOR_KEYS.has(key)) { errors.push("지원하지 않는 링크 색상 항목입니다: " + key); continue; }
      const normalized = normalizeAdminLinkColor(line.slice(separator + 1).trim());
      if (!normalized) { errors.push("올바르지 않은 색상 값입니다: " + key); continue; }
      colors[key] = normalized;
    }
    return "";
  });
  if (/\{\{\{#!linkcolor\b/i.test(input) && !found) errors.push("링크 색상 설정 블록을 }}} 로 닫아야 합니다.");
  return { content, colors, found, errors };
}
function buildAdminLinkColorMarkup(html, colors) {
  const selectors = {
    light: 'html[data-theme="light"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number)',
    dark: 'html[data-theme="dark"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number)',
    "visited-light": 'html[data-theme="light"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number):visited',
    "visited-dark": 'html[data-theme="dark"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number):visited',
    "hover-light": 'html[data-theme="light"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number):hover',
    "hover-dark": 'html[data-theme="dark"] .aonwiki-page-content a:not(.not-exist):not(.wiki-heading-number):hover'
  };
  const rules = [];
  for (const [key, selector] of Object.entries(selectors)) {
    const color = normalizeAdminLinkColor(colors?.[key]);
    if (color) rules.push(selector + "{color:" + color + " !important}");
  }
  if (!rules.length) return String(html || "");
  // Heading section numbers are structural navigation, not page-authored body links.
  // Keep them in the wiki link palette even when a document defines custom link colors.
  rules.push('html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number, html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number:visited, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number:visited, html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number:hover, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number:hover {color:var(--wiki-link) !important}');
  // Explicit NamuMark text colors take precedence over page-wide link colors,
  // including configured visited and hover states.
  rules.push('.aonwiki-page-content span[style*="color"] a, .aonwiki-page-content span[style*="color"] a:visited, .aonwiki-page-content span[style*="color"] a:hover{color:inherit !important}');

  return "<style>" + rules.join("\n") + "</style><div class=\"aonwiki-page-content\">" + String(html || "") + "</div>";
}
async function getPageLinkColors(env, title) {
  await ensurePageLinkColorsSchema(env);
  const row = await env.DB.prepare("SELECT config_json FROM page_link_colors WHERE title = ?").bind(title).first();
  if (!row) return {};
  try {
    const saved = JSON.parse(row.config_json || "{}"), colors = {};
    for (const key of ADMIN_LINK_COLOR_KEYS) { const color = normalizeAdminLinkColor(saved?.[key]); if (color) colors[key] = color; }
    return colors;
  } catch { return {}; }
}
async function savePageLinkColors(env, title, extracted, editor) {
  await ensurePageLinkColorsSchema(env);
  if (!extracted?.found || !Object.keys(extracted.colors || {}).length) {
    await env.DB.prepare("DELETE FROM page_link_colors WHERE title = ?").bind(title).run();
    return;
  }
  await env.DB.prepare("INSERT INTO page_link_colors (title, config_json, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(title) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
    .bind(title, JSON.stringify(extracted.colors), new Date().toISOString(), String(editor || "")).run();
}
function isNamuMarkupContainer(source, index) {
  const header = String(source || "").slice(index + 3);
  if (header.startsWith("#!")) {
    return ["#!wiki", "#!folding", "#!if"].some(name =>
      header === name || header.startsWith(name + " ") || header.startsWith(name + "\n") || header.startsWith(name + "\r") || header.startsWith(name + "\t")
    );
  }
  const first = header[0] || "";
  const second = header[1] || "";
  return first === "#" || ((first === "+" || first === "-") && second >= "0" && second <= "9");
}
function replaceNamuIncludesOutsideCode(source, replacer) {
  const text = String(source || "");
  let output = "";
  let cursor = 0;
  while (cursor < text.length) {
    if (text[cursor] === "\\") {
      output += text.slice(cursor, cursor + 2);
      cursor += 2;
      continue;
    }
    if (text.startsWith("<!--", cursor) || ((cursor === 0 || text[cursor - 1] === "\n") && /^[ \t]*##/.test(text.slice(cursor)))) {
      const close = text[cursor] === "<" ? "-->" : "\n";
      const end = text.indexOf(close, cursor + 2);
      if (end < 0) return output + text.slice(cursor);
      output += text.slice(cursor, end + close.length);
      cursor = end + close.length;
      continue;
    }
    if (text.startsWith("{{{", cursor) && !isNamuMarkupContainer(text, cursor)) {
      const close = text.indexOf("}}}", cursor + 3);
      if (close < 0) {
        output += text.slice(cursor);
        break;
      }
      output += text.slice(cursor, close + 3);
      cursor = close + 3;
      continue;
    }
    if (text.slice(cursor, cursor + 9).toLowerCase() === "[include(") {
      const close = text.indexOf(")]", cursor + 9);
      if (close >= 0) {
        const match = text.slice(cursor, close + 2);
        const rawName = text.slice(cursor + 9, close);
        if (!String(rawName || "").toLowerCase().includes("[include(")) {
          output += replacer(match, rawName);
          cursor = close + 2;
          continue;
        }
      }
    }
    output += text[cursor];
    cursor++;
  }
  return output;
}
function collectIncludeTargets(source, calls) {
  const targets = [];
  replaceNamuIncludesOutsideCode(source, (match, rawName) => {
    const comma = rawName.indexOf(",");
    const first = (comma < 0 ? rawName : rawName.slice(0, comma)).trim();
    if (first && !first.includes("=")) {
      targets.push(first);
      if (calls) calls.push([first, comma < 0 ? "" : rawName.slice(comma + 1)]);
    }
    return match;
  });
  return [...new Set(targets)];
}
function collectCategoryTargets(source) {
  return extractNamuCategoryNames(source);
}
const wikiNamespaces = new Map([
  ["아온위키", ["아온위키", "AonWiki"]], ["틀", ["틀", "Template"]], ["분류", ["분류", "Category"]],
  ["사용자", ["사용자", "User"]], ["도움말", ["도움말", "Help"]], ["파일", ["파일", "File"]]
]);
const namespaceByPrefix = new Map(Array.from(wikiNamespaces).flatMap(([name, aliases]) =>
  aliases.map(alias => [alias.toLowerCase(), name])));
function pageNamespace(title) {
  const colon = title.indexOf(":");
  return colon > 0 && namespaceByPrefix.get(title.slice(0, colon).toLowerCase()) || "문서";
}

function canReadPage(env, title) {
  return !title || !env.acl || env.acl.canRead(title);
}
// Older moves left some threads and requests under the former page title.
// Check both names for writes even if no read restrictions are configured.
async function relatedPageAccess(env, title) {
  const titles = [title || ""];
  if (title && env.acl) {
    await ensurePageAliasSchema(env);
    const alias = await env.DB.prepare("SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE").bind(title).first();
    if (alias?.title && alias.title !== title) titles.push(alias.title);
  }
  return {
    canRead: titles.every(name => canReadPage(env, name)),
    publicRead: !env.acl || titles.every(name => env.acl.publicRead(name)),
    allowed: permission => !env.acl || titles.every(name => env.acl.allowed(name, permission)),
    requirePermission(permission) {
      for (const name of titles) env.acl?.requirePermission(name, permission);
    }
  };
}
async function canReadRelatedPage(env, title) {
  return !env.acl?.restricted || (await relatedPageAccess(env, title)).canRead;
}
async function checkRelatedWrite(env, title, permission, cors) {
  const access = await relatedPageAccess(env, title);
  if (!access.canRead) return readDenied(cors);
  access.requirePermission(permission);
  return null;
}
function readDenied(cors, method) {
  if (method === "HEAD") return new Response(null, {status: 403, headers: {...cors, "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8"}});
  return response({code: "READ_DENIED", error: "이 문서를 읽을 권한이 없습니다."}, 403, cors);
}

// Apply visibility before counting and pagination. One JSON parameter keeps
// the statement size and bind count independent of the number of hidden titles.
async function readableTitles(env, column = "title") {
  const denied = env.acl?.restricted ? await env.acl.deniedTitles() : null;
  if (!denied?.size) return {sql: "1", values: []};
  return {sql: column + " NOT IN (SELECT value FROM json_each(?))", values: [JSON.stringify([...denied])]};
}

// Both category spellings refer to the same index. Check the title that is
// actually stored so a document-specific grant can override a namespace ban.
async function categoryReader(env) {
  if (!env.acl?.restricted) return () => true;
  const {results} = await env.DB.prepare("SELECT title FROM pages WHERE title LIKE '분류:%' OR title LIKE 'category:%'").all();
  const visibility = new Map();
  for (const {title} of results) {
    const key = normalizeNamuLookupKey(title);
    visibility.set(key, visibility.get(key) !== false && canReadPage(env, title));
  }
  return name => visibility.get(normalizeNamuLookupKey("분류:" + name)) ?? canReadPage(env, "분류:" + name);
}

// Include upload classifications in the category index without generating
// markup from contributor input or counting a saved description twice.
function uploadCategory(value) {
  if (!value) return "";
  return (value.startsWith("파일/") ? value : "파일/" + value).slice(0, 117);
}
async function addUploadCategories(env, rows, category = "") {
  if (category && !category.startsWith("파일/")) return;
  await ensureImageSchema(env);
  const {results} = await env.DB.prepare(`SELECT '파일:' || i.filename AS title,
    i.created_at AS updated_at, m.category FROM image_metadata m
    JOIN images i ON i.id = m.image_id WHERE m.category <> ''
      AND NOT EXISTS (SELECT 1 FROM pages p WHERE p.title = '파일:' || i.filename AND p.content <> '')`).all();
  if (!results.length) return;
  const byTitle = new Map(rows.map(page => [page.title, page]));
  for (const file of results) {
    const name = uploadCategory(file.category);
    if (!canReadPage(env, file.title) || (category && name.toLowerCase() !== category.toLowerCase())) continue;
    const page = byTitle.get(file.title);
    if (page) page.uploadCategory = name;
    else rows.push({title:file.title, updated_at:file.updated_at, content:"", uploadCategory:name});
  }
  if (category) rows.sort((a,b) => a.title.localeCompare(b.title, "ko"));
}

async function specialPages(request, env, params, cors) {
  const type = (params.get("type") || "").trim();
  const supported = ["missing", "orphan", "orphan-categories", "uncategorized", "old", "short", "long", "blocked", "random"];
  if (!supported.includes(type)) return response({ error: "지원하지 않는 특수 문서입니다." }, 400, cors);
  if (type === "blocked") {
    const user = await currentUser(request, env);
    return response(await blockHistory(env, params, Boolean(user?.isAdmin)), 200, cors);
  }
  const ns = params.get("namespace");
  const query = (params.get("q") || "").normalize("NFC").trim().slice(0, 100).toLowerCase();
  const matches = title => canReadPage(env, title) && (!ns || (pageNamespace(title) === ns)) && (!query || title.toLowerCase().includes(query));
  const key = title => title.normalize("NFC").replace(/^category:/i, "분류:").toLowerCase();
  const graph = ["missing", "orphan", "orphan-categories"].includes(type);
  const needSource = graph || type === "uncategorized";
  const projection = needSource ? "content" : "length(content) AS characters, substr(ltrim(content), 1, 32) AS prefix";
  const visibility = await readableTitles(env);
  const { results: pages } = await env.DB.prepare(
    "SELECT title, updated_at, " + projection + " FROM pages WHERE " + visibility.sql + " ORDER BY title COLLATE NOCASE LIMIT 10000"
  ).bind(...visibility.values).all();
  const redirect = page => isNamuRedirect(page.prefix || page.content);
  const selected = pages.filter(page => page.title !== "대문" && matches(page.title));
  let items;
  if (graph) {
    await ensurePageAliasSchema(env);
    const aliases = (await env.DB.prepare("SELECT alias, title FROM page_aliases LIMIT 10000").all()).results;
    const targets = new Map(aliases.map(row => [key(row.alias), key(row.title)]));
    const hiddenAliases = new Set(aliases.filter(row => !canReadPage(env, row.title)).map(row => key(row.alias)));
    const existing = new Set(pages.map(page => key(page.title)));
    const edges = new Map(), missing = new Map();
    const connect = (from, to) => {
      if (!edges.has(from)) edges.set(from, new Set());
      edges.get(from).add(to);
    };
    for (const page of pages) {
      const from = key(page.title);
      const links = new Set(collectWikiLinkTargets(page.content));
      for (const match of page.content.matchAll(/\[include\(\s*([^,)\n]+)/gi)) links.add(match[1].trim());
      if (redirect(page)) links.add(page.content.trimStart().replace(/^#\S+\s+/, "").split(/[\n#]/)[0].trim());
      for (const raw of links) {
        const title = raw.replace(/^category:/i, "분류:").trim();
        if (!title || wikiShortcuts.has(title) || /^(?:file|파일|https?):/i.test(title)) continue;
        const id = key(title === "대문" ? FRONT_PAGE : title);
        if (hiddenAliases.has(id)) continue;
        const to = targets.get(id) || id;
        if (type === "missing") {
          if (!existing.has(to) && pageNamespace(title) !== "분류" && matches(title)) {
            const item = missing.get(to) || { title, count: 0, source: page.title };
            item.count++;
            missing.set(to, item);
          }
        } else if (type === "orphan-categories") {
          if (from.startsWith("분류:") && to.startsWith("분류:")) connect(to, from);
        } else connect(from, to);
      }
    }
    if (type === "missing") {
      items = [...missing.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "ko"));
    } else {
      // A cycle with no path from the root is still isolated.
      const categories = type === "orphan-categories";
      const reachable = new Set([key(categories ? "분류:분류" : FRONT_PAGE)]);
      for (const page of reachable) for (const child of edges.get(page) || []) reachable.add(child);
      items = selected.filter(page => (pageNamespace(page.title) === "분류") === categories && !reachable.has(key(page.title)));
    }
  } else if (type === "uncategorized") {
    items = selected.filter(page => !redirect(page) && pageNamespace(page.title) !== "분류" &&
      !extractNamuCategoryNames(page.content).length);
  } else {
    items = selected.filter(page => !redirect(page));
    if (type === "old") items.sort((a, b) => a.updated_at.localeCompare(b.updated_at));
    if (type === "short" || type === "long") items.sort((a, b) => (a.characters - b.characters) * (type === "short" ? 1 : -1));
    if (type === "random") {
      for (let i = 0; i < Math.min(items.length, 20); i++) {
        const j = i + Math.floor(Math.random() * (items.length - i));
        [items[i], items[j]] = [items[j], items[i]];
      }
      items = items.slice(0, 20);
    }
  }
  const total = items.length;
  const limit = Math.min(500, Math.max(1, parseInt(params.get("limit"), 10) || 500));
  const page = Math.min(Math.ceil(total / limit) || 1, Math.max(1, parseInt(params.get("page"), 10) || 1));
  const rows = items.slice((page - 1) * limit, page * limit).map(({title, updated_at, characters, count, source}) =>
    ({title, updated_at, characters, count, source}));
  return response({ type, available: true, total, items: rows, page, limit }, 200, cors);
}

function collectWikiLinkTargets(source) {
  const targets = new Set();
  const text = String(source || "");
  // Nested links are legal in NamuMark, e.g. [[Page|{{{#!wiki ... [[파일:x.png]] ...}}}]].
  // The generic [[...]] matcher stops at the inner ]] and therefore misses the
  // file target entirely. Collect file/category targets independently first.
  for (const match of text.matchAll(/\[\[(?:파일|file):([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/gi)) {
    const name = String(match[1] || "").trim();
    if (name) targets.add("file:" + name);
  }
  for (const match of text.matchAll(/\[\[(?:분류|category):([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/gi)) {
    const name = String(match[1] || "").trim();
    if (name) targets.add("category:" + name);
  }
  for (const match of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    let target = String(match[1] || "").split("|")[0].trim();
    if (!target || target.startsWith("#") || /^https?:\/\//i.test(target)) continue;
    const hash = target.indexOf("#");
    if (hash >= 0) target = target.slice(0, hash).trim();
    if (!target) continue;
    if (/^(?:분류|category):/i.test(target)) {
      targets.add("category:" + target.replace(/^(?:분류|category):/i, ""));
    } else if (/^(?:파일|file):/i.test(target)) {
      targets.add("file:" + target.replace(/^(?:파일|file):/i, ""));
    } else {
      targets.add(target);
    }
  }
  return [...targets];
}

// Resolve only placeholders used in link destinations. Keep the original
// include and its formatting for WASM. All candidates still go through the
// normal ACL checks and batched existence queries below.
function addIncludeLinkTargets(calls, templates, targets) {
  const patterns = new Map();
  let remaining = 200000; // bound repeated template work to one page of markup
  for (const [name, raw] of calls) {
    const template = templates.get(name);
    if (!template) continue;
    if (!patterns.has(name)) {
      const links = template.data.includes("@") ? collectWikiLinkTargets(template.data) : [];
      patterns.set(name, links.filter(target => /@[^@\n]+@/.test(target)));
    }
    const links = patterns.get(name);
    if (!links.length) continue;
    const params = new Map();
    // An escaped comma belongs to the value. WASM uses the first occurrence.
    for (const part of raw.match(/(?:\\.|[^,\\])+/g) || []) {
      const at = part.indexOf("=");
      if (at < 1) continue;
      const key = part.slice(0, at).trim();
      if (!params.has(key)) params.set(key, part.slice(at + 1).trim().replace(/\\(.)/g, "$1"));
    }
    for (const pattern of links) {
      remaining -= pattern.length;
      if (remaining < 0) return;
      const target = pattern.replace(/@([^@=\n]+)(?:=([^@\n]*))?@/g, (_, key, fallback = "") => {
        const value = params.get(key) ?? fallback;
        remaining -= value.length;
        return remaining < 0 ? "" : value;
      }).split("#", 1)[0].trim();
      if (remaining < 0) return;
      if (target && target.length <= 120 && !/^(?:https?|file|category|파일|분류):/i.test(target)) targets.add(target);
    }
  }
}

function normalizeNamuLookupKey(name) {
  const raw = String(name || "").trim();
  if (/^(?:\uD30C\uC77C|file):/i.test(raw)) return "file:" + raw.replace(/^(?:\uD30C\uC77C|file):/i, "").trim().toLocaleLowerCase();
  if (/^(?:\uBD84\uB958|category):/i.test(raw)) return "category:" + raw.replace(/^(?:\uBD84\uB958|category):/i, "").trim().toLocaleLowerCase();
  return raw.toLocaleLowerCase();
}

// Only load records actually referenced by this document and its transclusions.
// The parser uses database.data.length for the page-count magic word, and lookup
// for existence checks, so a sparse array preserves the count without loading
// every page title into memory on each Worker isolate.
async function buildNamuServerDatabase(env, title, content) {
  const source = String(content || "");
  const records = new Map([[title, { title, data: source }]]);
  const maxIncludes = 50;
  const calls = [];
  // Only first-level includes from the document are resolved. Included
  // templates are not scanned for further includes: nested includes are
  // intentionally unsupported.
  const batch = collectIncludeTargets(source, calls)
    .filter(name => name && name !== title && (!env.acl || env.acl.publicRead(name)))
    .slice(0, maxIncludes);
  if (batch.length) {
    const placeholders = batch.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "SELECT title, content FROM pages WHERE title IN (" + placeholders + ")"
    ).bind(...batch).all();
    for (const page of result.results || []) {
      records.set(page.title, { title: page.title, data: String(page.content || "") });
    }
  }

  const allMarkup = [...records.values()].map(item => item.data || "").join("\n");
  const linkTargets = new Set(collectWikiLinkTargets(allMarkup));
  addIncludeLinkTargets(calls, records, linkTargets);
  // collectWikiLinkTargets already extracts category aliases; reuse that set
  // instead of scanning the same markup with a second category-only regex.
  const categoryAliases = new Set(
    [...linkTargets].filter(name => name.startsWith("category:"))
  );
  for (const alias of categoryAliases) linkTargets.delete(alias);
  for (const name of linkTargets) {
    if (wikiShortcuts.has(name)) {
      records.set(name, { title: name, data: "" });
      linkTargets.delete(name);
    }
  }

  // Keep existence lookups bounded. The old implementation created every D1
  // query first and then ran all of them at once, which amplified CPU/memory
  // usage on link-heavy pages.
  const documentTargets = [...linkTargets]
    .filter(name => !name.startsWith("file:") && !records.has(name) && canReadPage(env, name))
    .slice(0, 900);

  const documentRows = [];
  for (let index = 0; index < documentTargets.length; index += 90) {
    const batch = documentTargets.slice(index, index + 90);
    const placeholders = batch.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "SELECT title FROM pages WHERE title IN (" + placeholders + ")"
    ).bind(...batch).all();
    documentRows.push(...(result.results || []));
  }

  // Resolve only the image names actually referenced by the document. Loading
  // the complete images/image_aliases tables for every page was unnecessarily
  // expensive and could push a Worker over its resource limit.
  const fileTargets = [...linkTargets]
    .filter(name => name.startsWith("file:"))
    .map(name => {
      const raw = name.slice(5);
      try { return decodeURIComponent(raw); } catch { return raw; }
    })
    .filter(Boolean)
    .slice(0, 500);

  const imageRows = [];
  const imageAliasRows = [];
  if (fileTargets.length) {
    await ensureImageSchema(env);
    for (let index = 0; index < fileTargets.length; index += 90) {
      const batch = fileTargets.slice(index, index + 90);
      const placeholders = batch.map(() => "?").join(",");
      const [images, aliases] = await Promise.all([
        env.DB.prepare("SELECT id, filename FROM images WHERE filename COLLATE NOCASE IN (" + placeholders + ")")
          .bind(...batch).all(),
        env.DB.prepare("SELECT a.alias, a.image_id, i.filename FROM image_aliases a JOIN images i ON i.id = a.image_id " +
          "WHERE a.alias COLLATE NOCASE IN (" + placeholders + ")")
          .bind(...batch).all()
      ]);
      imageRows.push(...(images.results || []));
      imageAliasRows.push(...(aliases.results || []));
    }
  }

  // Page count is needed by a small number of magic words. Cache it briefly
  // instead of running COUNT(*) on every render.
  const pageCount = /\[pagecount\]/i.test(allMarkup)
    ? await getCachedNamuPageCount(env)
    : { total: 0 };

  for (const row of documentRows) {
    const key = row.title;
    if (key) records.set(key, { title: key, data: "" });
  }
  for (const row of imageRows) {
    const key = "file:" + row.filename;
    if (row.filename) records.set(key, { title: key, data: "" });
  }
  for (const row of imageAliasRows) {
    const key = "file:" + row.alias;
    if (row.alias) records.set(key, { title: key, data: "" });
  }
  for (const categoryTitle of categoryAliases) {
    records.set(categoryTitle, { title: categoryTitle, data: "" });
  }

  const imageMap = new Map();
  for (const row of imageRows) {
    const value = String(row.filename || "");
    const dot = value.lastIndexOf(".");
    const base = dot > 0 ? value.slice(0, dot) : value;
    const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
    if (row.filename && row.id) {
      imageMap.set(imageFileHash(base).toLowerCase() + "." + ext, row.id);
      imageMap.set("name:" + value.toLocaleLowerCase(), row.id);
      // The alt text may be customized. Keep the exact stored spelling for
      // file-page links without another lookup per image.
      imageMap.set("filename:" + row.id, row.filename);
    }
  }
  for (const row of imageAliasRows) {
    const value = String(row.alias || "");
    const dot = value.lastIndexOf(".");
    const base = dot > 0 ? value.slice(0, dot) : value;
    const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
    const key = imageFileHash(base).toLowerCase() + "." + ext;
    if (row.alias && row.image_id) {
      if (!imageMap.has(key)) imageMap.set(key, row.image_id);
      imageMap.set("name:" + value.toLocaleLowerCase(), row.image_id);
      imageMap.set("filename:" + row.image_id, row.filename);
    }
  }

  const lookup = new Map(records);
  const normalizedLookup = new Map();
  for (const [key, value] of lookup) normalizedLookup.set(normalizeNamuLookupKey(key), value);

  return {
    data: new Array(Math.max(0, Number(pageCount?.total) || 0)),
    lookup,
    normalizedLookup,
    imageMap
  };
}

let namuPageCountCache = { value: null, expiresAt: 0 };
async function getCachedNamuPageCount(env) {
  if (env.acl?.restricted) {
    const visibility = await readableTitles(env);
    return env.DB.prepare("SELECT COUNT(*) AS total FROM pages WHERE " + visibility.sql).bind(...visibility.values).first();
  }
  if (namuPageCountCache.value && namuPageCountCache.expiresAt > Date.now()) {
    return namuPageCountCache.value;
  }
  return env.DB.prepare("SELECT COUNT(*) AS total FROM pages").first()
    .then(row => {
      const value = { total: Number(row?.total) || 0 };
      namuPageCountCache = { value, expiresAt: Date.now() + 60 * 1000 };
      return value;
    });
}
function rewriteNamuImageUrls(markup, imageMap, source) {
  // NamuMark can emit an invalid nested anchor for a linked file.
  return renderPictures(markup, source, imageMap, mediaAssetPath);
}
async function sanitizeServerWikiHtml(markup) {
  const source = String(markup || "");
  // NamuMark already escapes source text before generating its trusted HTML.
  // Skip the expensive HTMLRewriter pass when there is no construct that
  // requires sanitization; this is important on the 10 ms Free-plan CPU cap.
  if (!/<(?:script|style|object|embed|form|input|button|link|meta|iframe|svg|math|base|applet)\b|\bon[a-z]+\s*=|style\s*=|(?:href|src|poster)\s*=\s*["']\s*(?:javascript|data|vbscript):|srcdoc\s*=|formaction\s*=|xlink:href\s*=/i.test(source)) {
    return source;
  }
  const input=new Response(source,{headers:{"Content-Type":"text/html; charset=utf-8"}});
  const rewritten=new HTMLRewriter().on("*",{
    element(element){
      const tag=String(element.tagName||"").toUpperCase();
      if(["SCRIPT","STYLE","OBJECT","EMBED","FORM","INPUT","BUTTON","LINK","META"].includes(tag)){
        element.remove();return;
      }
      if(!SERVER_WIKI_TAGS.has(tag)){
        element.removeAndKeepContent();return;
      }
      for(const [rawName,rawValue] of [...element.attributes]){
        const name=String(rawName).toLowerCase(),value=String(rawValue||"");
        if(name==="onclick"){
          if(tag==="A"&&/^javascript:namumark_heading_folding\('[a-f0-9_]+', this\);?$/i.test(value))element.setAttribute("data-namumark-action","heading-fold");
          element.removeAttribute(rawName);continue;
        }
        if(name.startsWith("on")||!SERVER_WIKI_ATTRS.has(name)){
          element.removeAttribute(rawName);continue;
        }
        if(name==="style"){
          const safe=sanitizeServerWikiStyle(value);
          if(safe)element.setAttribute("style",safe);else element.removeAttribute("style");
          continue;
        }
        if(["href","src","poster"].includes(name)&&/^\s*(?:javascript|data|vbscript):/i.test(value)){
          element.removeAttribute(rawName);continue;
        }
        if(name==="href"&&/^\s*\/\//.test(value))element.removeAttribute(rawName);
      }
      if(tag==="A"){
        const href=element.getAttribute("href")||"";
        if(/^https?:\/\//i.test(href)){
          element.setAttribute("target","_blank");
          element.setAttribute("rel","noopener noreferrer");
        }
      }
      if(tag==="A"){
        const classes=(element.getAttribute("class")||"").split(/\s+/);
        if(classes.includes("not-exist")){
          const current=element.getAttribute("style")||"";
          const cleaned=current.split(";").filter(part=>!/^\s*(?:color|text-decoration)(?:\s|:)/i.test(part)).join(";");
          element.setAttribute("style",(cleaned?cleaned.replace(/;?$/,";"):"")+"color:#d1242f;text-decoration:underline;");
        }
      }
      if(tag==="IFRAME"){
        const src=element.getAttribute("src")||"";
        const allowedHosts=new Set(["www.youtube.com","youtube.com","www.instagram.com","www.facebook.com","www.tiktok.com","twitframe.com","tv.kakao.com","tv.naver.com","embed.nicovideo.jp","player.vimeo.com"]);
        try{
          const parsed=new URL(src);
          if(parsed.protocol!=="https:"||!allowedHosts.has(parsed.hostname)){element.remove();return}
          element.setAttribute("src",parsed.href);
          element.setAttribute("loading","lazy");
          element.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
          element.setAttribute("allowfullscreen","");
        }catch{element.remove();return}
      }
    }
  }).transform(input);
  return await rewritten.text();
}
const namuRenderCache = new Map();
// A small D1 cache makes parsed HTML reusable even after a Worker isolate is recycled.
let namuRenderCacheSchemaReady = false;
async function ensureNamuRenderCacheSchema(env) {
  if (!namuRenderCacheSchemaReady) {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS namu_render_cache (title TEXT PRIMARY KEY NOT NULL, source_hash TEXT NOT NULL, html TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL)"
    ).run();
    namuRenderCacheSchemaReady = true;
  }
}
async function clearPersistentNamuRenderCache(env, title = "") {
  try {
    await ensureNamuRenderCacheSchema(env);
    const target = cleanTitle(title);
    if (target) {
      await env.DB.prepare("DELETE FROM namu_render_cache WHERE title = ?").bind(target).run();
    } else {
      await env.DB.prepare("DELETE FROM namu_render_cache").run();
    }
  } catch (error) {
    console.warn("AonWiki persistent render cache clear failed:", error);
  }
}
// Only cache the public document. Permissions are computed for each request.
const namuPageResponseCache = new Map();
let namuPageGeneration = 0;
function clearNamuPageResponseCache() {
  namuPageGeneration++;
  namuPageResponseCache.clear();
}
function invalidateNamuServerIndexes() {
  namuRenderCache.clear();
  clearNamuPageResponseCache();
}
function mergeNamuRenderMetadata(metadata, source, fileDetails) {
  const value = metadata && typeof metadata === "object" ? { ...metadata } : {};
  // Categories belong to the page being rendered. Parser metadata can include
  // categories encountered inside transcluded [include] documents, so derive
  // this field exclusively from the original page source.
  value.categories = extractNamuCategoryNames(source);
  if (fileDetails) value.fileDetails = fileDetails;
  return value;
}
function parseTableColorRgb(value) {
  const input = String(value || "").trim().toLowerCase();
  const named = {black:"#000000",white:"#ffffff",red:"#ff0000",green:"#008000",blue:"#0000ff",yellow:"#ffff00",orange:"#ffa500",purple:"#800080",gray:"#808080",grey:"#808080",navy:"#000080",teal:"#008080"};
  const color = named[input] || input;
  let match = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (match) {
    const hex = match[1].length === 3 ? match[1].split("").map(c => c + c).join("") : match[1];
    return [parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16)];
  }
  match = color.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
  if (match) return [Number(match[1]),Number(match[2]),Number(match[3])];
  return null;
}
function resolveThemeTableColor(value, theme) {
  const input = String(value || "").trim();
  const match = input.match(/^light-dark\(([\s\S]+)\)$/i);
  if (!match) return input;
  const inner = match[1];
  let depth = 0;
  for (let index = 0; index < inner.length; index++) {
    const character = inner[index];
    if (character === "(") depth++;
    else if (character === ")") depth--;
    else if (character === "," && depth === 0) {
      const light = inner.slice(0, index).trim();
      const dark = inner.slice(index + 1).trim();
      return theme === "dark" ? dark : light;
    }
  }
  return input;
}
function tableLuminance(rgb) {
  const linear = value => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
}
function tableContrast(a,b) {
  const x=tableLuminance(a),y=tableLuminance(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
function chooseTableTextColor(backgroundValue, theme) {
  const canvas = theme === "dark" ? [26,29,32] : [255,255,255];
  const background = parseTableColorRgb(backgroundValue) || canvas;
  const black=[0,0,0],white=[255,255,255];
  return tableContrast(black,background) >= tableContrast(white,background) ? "#000000" : "#ffffff";
}
function getInlineStyleProperties(element) {
  const properties = {};
  const style = element.getAttribute("style") || "";
  for (const declaration of style.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 1) continue;
    const name = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (name && value) properties[name] = value;
  }
  return properties;
}
async function applyTableTextContrast(markup) {
  const tableStack = [];
  const rowStack = [];
  const getThemeValue = (levels, key, theme) => {
    for (const properties of levels) {
      const paired = properties["--aonwiki-table-" + key + "-" + theme];
      if (paired) return resolveThemeTableColor(paired, theme);
      if (key === "bg") {
        const fixed = properties["background-color"] || properties.background || "";
        if (fixed && !/^transparent$/i.test(fixed)) return resolveThemeTableColor(fixed, theme);
      } else if (key === "fg" && properties.color && !/^var\(/i.test(properties.color)) {
        // A paired background alone may cause WASM to synthesize a dark
        // foreground. The light currentcolor still inherits the row or table.
        if (/^light-dark\(\s*currentcolor\s*,/i.test(properties.color)) continue;
        return resolveThemeTableColor(properties.color, theme);
      }
    }
    return "";
  };
  const rewriter = new HTMLRewriter()
    .on("table", { element(el) { tableStack.push(getInlineStyleProperties(el)); }, endTag() { tableStack.pop(); } })
    .on("tr", { element(el) { rowStack.push(getInlineStyleProperties(el)); }, endTag() { rowStack.pop(); } })
    .on("td, th", {
      element(el) {
        const levels = [getInlineStyleProperties(el), rowStack[rowStack.length-1] || {}, tableStack[tableStack.length-1] || {}];
        const authoredLightBg = getThemeValue(levels,"bg","light");
        const authoredDarkBg = getThemeValue(levels,"bg","dark");
        const lightBg = authoredLightBg || authoredDarkBg || "#ffffff";
        const darkBg = authoredDarkBg || authoredLightBg || "#1a1d20";
        // A second color declaration overrides both explicit cell colors and
        // inherited table/row colors. Keep WASM's theme pair intact instead.
        if (getThemeValue(levels,"fg","light") || getThemeValue(levels,"fg","dark")) {
          el.setAttribute("data-aonwiki-authored-fg", "1");
          return;
        }
        const lightText = chooseTableTextColor(lightBg,"light");
        const darkText = chooseTableTextColor(darkBg,"dark");
        const current = el.getAttribute("style") || "";
        // Preserve the existing CSS/theme background. Only choose a readable
        // foreground; a authored row/table fill must not be copied onto cells.
        el.setAttribute("style",
          (current.trim() ? current.trim().replace(/;?$/,";") : "") +
          "--aonwiki-table-auto-fg-light:" + lightText + ";" +
          "--aonwiki-table-auto-fg-dark:" + darkText + ";" +
          "color:light-dark(var(--aonwiki-table-auto-fg-light,var(--wiki-text)),var(--aonwiki-table-auto-fg-dark,var(--wiki-text)));"
        );
        el.removeAttribute("data-aonwiki-authored-fg");
      }
    });
  return await rewriter.transform(new Response(String(markup || ""), {
    headers: {"Content-Type":"text/html; charset=utf-8"}
  })).text();
}

async function expandAonIncludes(env, source) {
  const text = String(source || "");
  const seen = new Set(["아온"]);
  const names = [...new Set(collectIncludeTargets(text))]
    .filter(name => name && !seen.has(name) && (!env.acl || env.acl.publicRead(name)))
    .slice(0, 50);
  if (!names.length) return text;
  const placeholders = names.map(() => "?").join(",");
  const result = await env.DB.prepare(
    "SELECT title, content FROM pages WHERE title IN (" + placeholders + ")"
  ).bind(...names).all();
  const rows = new Map((result.results || []).map(row => [String(row.title), String(row.content || "")]));
  return replaceNamuIncludesOutsideCode(text, (match, rawName) => {
    const name = String(rawName || "").split(",")[0].trim();
    // Leave named arguments intact for the renderer and its link callbacks.
    if (rawName.includes(",") && rawName.includes("=")) return match;
    if (!name || name.includes("=") || !rows.has(name)) return match;
    // Keep parameter defaults and nested includes inside the parser's normal
    // one-level callback boundary even on long, browser-rendered documents.
    if (/@[^@\n]+@|\[include\(/i.test(rows.get(name))) return match;
    return "\n" + rows.get(name) + "\n";
  });
}

async function buildAonClientRenderPayload(env, title, source, linkColors = {}) {
  // Keep the constrained Worker responsible only for source expansion and
  // database-backed link/image existence. The browser performs the expensive
  // NamuMark parsing without the Worker's 10 ms CPU ceiling.
  const expandedSource = await expandAonIncludes(env, source);
  const extracted = extractAdminLinkColors(expandedSource);
  const renderSource = extracted.content;
  const database = await buildNamuServerDatabase(env, title, source);
  const records = [...database.lookup.values()].map(item => ({
    title: String(item.title || ""),
    data: String(item.data || "")
  }));
  const imageMap = {};
  for (const [key, id] of database.imageMap || []) {
    if (id) imageMap[String(key)] = String(id);
  }
  return {
    source: renderSource,
    records,
    pageCount: Number(database.data?.length) || 0,
    imageMap,
    linkColors: linkColors || {}
  };
}

// Upload metadata is immutable. File fields come from the selected revision
// (including an unsaved preview), never from the latest page or render cache.
// The empty description of the upload and r1 restores uses the upload itself.
function readingSource(content, image) {
  if (!image || !content) return {body:content};
  const {body, license, source} = parseFileSource(content);
  return {body, fileDetails:{license, source}};
}

// Readers, edit previews and historical revisions use the same parsing path
// and the original source for categories, even when includes are expanded.
async function renderApiDocument(env, title, rawContent, linkColors) {
  const image = rawContent && title.startsWith("파일:") && await documentImage(env, title, true);
  const {body:content, fileDetails} = readingSource(rawContent, image);
  let rendered = {};
  let clientRender = null;
  if (content.length > 6000 || title === "아온") {
    clientRender = await buildAonClientRenderPayload(env, title, content, linkColors);
  } else {
    try {
      rendered = await renderNamuMarkupOnWorker(env, title, content, linkColors);
    } catch (error) {
      console.warn("AonWiki reader or editor preview switched to browser WASM:", title, error?.message || error);
      clientRender = await buildAonClientRenderPayload(env, title, content, linkColors);
    }
  }
  return {
    html: rendered.html || "",
    metadata: mergeNamuRenderMetadata(rendered.metadata, content, fileDetails),
    imageMap: rendered.imageMap || {},
    clientRender,
    engine: clientRender ? "namumark-client" : "namumark-worker"
  };
}
async function renderNamuMarkupOnWorker(env, title, source, linkColors = {}, cacheOnly = false) {
  // Build the cache key from the unexpanded page source. This lets warm cache
  // hits return before any transclusion D1 reads or parser preparation.
  const sourceText = String(source || "");
  const colors = {};
  for (const key of ADMIN_LINK_COLOR_KEYS) {
    const color = normalizeAdminLinkColor(linkColors?.[key]);
    if (color) colors[key] = color;
  }
  const sourceDigest = namuFileHash(sourceText + "\n" + JSON.stringify(colors));
  const includeVersion = /\[include\(|\|\|/i.test(sourceText) ? ":table-colors-v2" : "";
  const cacheKey = "namutest-main-v7-include-category-isolation:pictures-v2:" + String(title) + ":" + sourceDigest + includeVersion;
  // This key omits transcluded sources. Never reuse old output after an ACL
  // change, or store per-viewer link lookups in a shared cache.
  const shared = !env.acl?.restricted;
  const cached = shared && namuRenderCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const pending = (async () => {
    if (shared) try {
      await ensureNamuRenderCacheSchema(env);
      const stored = await env.DB.prepare("SELECT source_hash, html, metadata_json FROM namu_render_cache WHERE title = ?").bind(title).first();
      // Rendered HTML is tied to a specific parser build. Never reuse a
      // persistent entry created by a different renderer version.
      if (stored && stored.source_hash === cacheKey) {
        let metadata = {};
        try { metadata = JSON.parse(stored.metadata_json || "{}"); } catch {}
        metadata = mergeNamuRenderMetadata(metadata, sourceText);
        const value = { html: String(stored.html || ""), metadata, imageMap: metadata.imageMap || {} };
        namuRenderCache.set(cacheKey, { value, expiresAt: Date.now() + 15 * 60 * 1000 });
        return value;
      }
    } catch (error) {
      console.warn("AonWiki persistent render cache read failed:", error);
    }

    if (cacheOnly) return null;

    // Only resolve includes after both memory and persistent cache misses.
    // The old order re-read Aon's two templates even when rendered HTML was
    // already cached.
    const renderSource = title === "아온"
      ? await expandAonIncludes(env, sourceText)
      : sourceText;
    const extracted = extractAdminLinkColors(renderSource);
    const renderText = extracted.content;
    const database = await buildNamuServerDatabase(env, title, sourceText);

    // Use the exact Namu_test-main WASM renderer for SSR as well as the
    // browser fallback. D1 resolution is prepared before parsing so the WASM
    // callbacks remain synchronous, which keeps the parser deterministic.
    ensureAonNamuWasm();
    const options = new RendererOptions();
    options.document_url_prefix = "/w/";
    options.document_query_prefix = "/w/";
    options.dark_class = "dark";
    const callbacks = {
      documentExists(name) {
        const raw = String(name || "").trim();
        const key = raw.replace(/^(?:\uD30C\uC77C|file):/i, "");
        return database.lookup.has(raw)
          || database.lookup.has(key)
          || database.lookup.has("\uD30C\uC77C:" + key)
          || database.lookup.has("file:" + key)
          || database.lookup.has("category:" + key)
          || database.normalizedLookup.has(normalizeNamuLookupKey(raw));
      },
      getDocumentContent(name) {
        const raw = String(name || "").trim();
        const key = raw.replace(/^(?:\uD30C\uC77C|file):/i, "");
        return (database.lookup.get(raw)
          || database.lookup.get(key)
          || database.lookup.get("\uD30C\uC77C:" + key)
          || database.lookup.get("file:" + key)
          || database.lookup.get("category:" + key)
          || database.normalizedLookup.get(normalizeNamuLookupKey(raw)))?.data || "";
      },
      getPagecount() {
        return Number(database.data.length) || 0;
      }
    };
    const prepared = prepareTableColors(renderText, callbacks);
    const parsed = parse_with_callbacks_and_options(prepared.source, prepared.callbacks, options);
    let parsedHtml = "";
    let parsedMetadata = {};
    try {
      parsedHtml = parsed.html || "";
      parsedMetadata = {
        categories: parsed.categories || [],
        backlinks: parsed.backlinks || [],
        redirect_target: parsed.redirect_target,
        redirect_anchor: parsed.redirect_anchor
      };
    } finally {
      parsed.free();
      options.free();
    }
    const cleanHtml = await sanitizeServerWikiHtml(rewriteNamuImageUrls(parsedHtml, database.imageMap, renderText));
    // Table contrast requires a second HTMLRewriter pass. Documents without
    // tables do not need it.
    const contrastedHtml = /<table\b/i.test(cleanHtml)
      ? await applyTableTextContrast(cleanHtml)
      : cleanHtml;
    const value = { html: buildAdminLinkColorMarkup(contrastedHtml, colors), metadata: { ...mergeNamuRenderMetadata(parsedMetadata, sourceText), imageMap: Object.fromEntries(database.imageMap || []) }, imageMap: Object.fromEntries(database.imageMap || []) };
    if (!shared) return value;
    namuRenderCache.set(cacheKey, { value, expiresAt: Date.now() + 15 * 60 * 1000 });
    if (namuRenderCache.size > 300) {
      const oldest = namuRenderCache.keys().next().value;
      if (oldest) namuRenderCache.delete(oldest);
    }
    if (value.html.length <= 250000) {
      try {
        await ensureNamuRenderCacheSchema(env);
        await env.DB.prepare("INSERT INTO namu_render_cache (title, source_hash, html, metadata_json, updated_at) VALUES (?, ?, ?, ?, datetime('now')) ON CONFLICT(title) DO UPDATE SET source_hash = excluded.source_hash, html = excluded.html, metadata_json = excluded.metadata_json, updated_at = excluded.updated_at").bind(title, cacheKey, value.html, JSON.stringify(value.metadata || {})).run();
      } catch (error) {
        console.warn("AonWiki persistent render cache write failed:", error);
      }
    } else {
      try {
        await ensureNamuRenderCacheSchema(env);
        await env.DB.prepare("DELETE FROM namu_render_cache WHERE title = ?").bind(title).run();
      } catch {}
    }
    return value;
  })();

  return pending;
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function safeJsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
function rewriteFrontendAssets(html, frontendOrigin, localAssets = false) {
  const baseUrl = new URL(frontendOrigin.replace(/\/+$/, "") + "/");
  const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : baseUrl.pathname + "/";
  const staticAssets = new Set([
    "style.css", "icons.css", "app.bundle.js", "theme.js", "namumark-aon.css",
    "namumark-interactions-aon.css", "aonwiki-mark.svg", "design-system.css"
  ]);
  return String(html).replace(/\b(href|src)\s*=\s*(["'])(.*?)\2/gi, (attribute, name, quote, rawUrl) => {
    let parsed;
    try { parsed = new URL(String(rawUrl).trim(), baseUrl); }
    catch { return attribute; }
    if (parsed.origin !== baseUrl.origin || !parsed.pathname.startsWith(basePath)) return attribute;
    let assetPath;
    try { assetPath = decodeURIComponent(parsed.pathname.slice(basePath.length)); }
    catch { return attribute; }
    if (!staticAssets.has(assetPath)) return attribute;
    parsed.searchParams.set("aonfix", "20261115-include-category-isolation-v1");
    const prefix = localAssets ? "/" : "/aon/";
    return name + "=" + quote + prefix + assetPath + parsed.search + parsed.hash + quote;
  });
}
const CACHEABLE_STATIC_ASSETS = new Set([
  "app.js",
  "app.bundle.js",
  "style.css",
  "icons.css",
  "design-system.css",
  "theme.js",
  "namumark-aon.css",
  "namumark-interactions-aon.css",
  "aonwiki-mark.svg"
]);

const CACHEABLE_STATIC_ASSET_PATTERN = /\.(?:js|css|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|wasm)$/i;
const LONG_LIVED_STATIC_CACHE_CONTROL = "public, max-age=31536000, immutable";
const HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";

function isCacheableStaticAsset(pathname) {
  const basename = pathname.split("/").pop() || "";
  return CACHEABLE_STATIC_ASSETS.has(basename) || CACHEABLE_STATIC_ASSET_PATTERN.test(pathname);
}

function withStaticCacheHeaders(response, pathname, requestMethod) {
  if (requestMethod !== "GET" && requestMethod !== "HEAD") return response;
  const staticCacheHeaders = new Headers(response.headers);
  if (isCacheableStaticAsset(pathname)) {
    staticCacheHeaders.set("cache-control", LONG_LIVED_STATIC_CACHE_CONTROL);
  } else if (response.headers.get("content-type")?.toLowerCase().includes("text/html")) {
    staticCacheHeaders.set("cache-control", HTML_CACHE_CONTROL);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: staticCacheHeaders });
}

function applyResponseCachePolicy(response, request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  return withStaticCacheHeaders(response, url.pathname, request.method);
}

const FRONTEND_TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
async function fetchFrontendWithRetry(url, init = {}, attempts = 3) {
  let lastResponse = null;
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const upstream = await fetch(url, init);
      if (!FRONTEND_TRANSIENT_STATUSES.has(upstream.status)) return upstream;
      lastResponse = upstream;
    } catch (error) {
      lastError = error;
    }
    if (attempt + 1 < attempts) {
      await new Promise(resolve => setTimeout(resolve, 120 * (attempt + 1)));
    }
  }
  if (lastResponse) return lastResponse;
  throw lastError || new Error("프런트엔드 서버에 연결할 수 없습니다.");
}

let frontendShellCache = { value: null, expiresAt: 0, staleUntil: 0 };
const frontendAssetCache = new Map();

function makeFrontendAssetResponse(entry, cacheState) {
  const headers = new Headers(getSecurityHeaders());
  headers.set("Content-Type", entry.contentType || "application/octet-stream");
  headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=86400");
  headers.set("X-AonWiki-Asset-Proxy", "1");
  headers.set("X-AonWiki-Asset-Cache", cacheState);
  return new Response(entry.body.slice(), { status: 200, headers });
}

async function loadFrontendAsset(assetUrl, acceptHeader) {
  const now = Date.now();
  const cached = frontendAssetCache.get(assetUrl);
  if (cached && cached.expiresAt > now) return { entry: cached, cacheState: "HIT" };

  const pending = (async () => {
    let upstream;
    try {
      upstream = await fetchFrontendWithRetry(assetUrl, {
        headers: { "Accept": acceptHeader || "*/*" },
        cf: { cacheTtl: 3600, cacheEverything: true }
      });
    } catch (error) {
      if (cached && cached.staleUntil > Date.now()) {
        console.warn("AonWiki static asset using stale cache after upstream network failure:", assetUrl);
        return { entry: cached, cacheState: "STALE" };
      }
      throw error;
    }

    if (!upstream.ok) {
      if (FRONTEND_TRANSIENT_STATUSES.has(upstream.status) && cached && cached.staleUntil > Date.now()) {
        console.warn("AonWiki static asset using stale cache after upstream HTTP failure:", upstream.status, assetUrl);
        return { entry: cached, cacheState: "STALE" };
      }
      return { status: upstream.status };
    }

    const body = new Uint8Array(await upstream.arrayBuffer());
    const entry = {
      body,
      contentType: upstream.headers.get("Content-Type") || "application/octet-stream",
      expiresAt: Date.now() + 15 * 60 * 1000,
      staleUntil: Date.now() + 24 * 60 * 60 * 1000
    };
    if (body.byteLength <= 2 * 1024 * 1024) {
      frontendAssetCache.set(assetUrl, entry);
      while (frontendAssetCache.size > 8) {
        const oldest = frontendAssetCache.keys().next().value;
        if (oldest) frontendAssetCache.delete(oldest);
        else break;
      }
    }
    return { entry, cacheState: "MISS" };
  })();

  return pending;
}

async function loadFrontendShell(env) {
  if (frontendShellCache.value && frontendShellCache.expiresAt > Date.now()) return frontendShellCache.value;
  const staleShell = frontendShellCache.value && frontendShellCache.staleUntil > Date.now()
    ? frontendShellCache.value
    : null;

  return (async () => {
    const frontendOrigin = String(env.FRONTEND_ORIGIN || "https://hiakdhs323-cmd.github.io/aon").replace(/\/$/, "");
    const hasLocalAssets = Boolean(env.ASSETS && typeof env.ASSETS.fetch === "function");
    let localAssetError = null;

    // Prefer the Worker Static Assets binding, but never make the whole wiki
    // unavailable just because the local index.html asset is missing or stale.
    if (hasLocalAssets) {
      try {
        const localOrigin = "https://aonwiki-assets.local";
        const localResponse = await env.ASSETS.fetch(new Request(localOrigin + "/index.html", {
          headers: { "Accept": "text/html" }
        }));
        if (!localResponse.ok) {
          localAssetError = new Error("Worker Assets index.html returned " + localResponse.status);
        } else {
          const localShell = await localResponse.text();
          if (!localShell.includes('id="article"')) {
            localAssetError = new Error("Worker Assets index.html has no article template");
          } else {
            const value = {
              shell: rewriteFrontendAssets(localShell, localOrigin, true),
              origin: localOrigin
            };
            frontendShellCache = {
              value,
              expiresAt: Date.now() + 15 * 60 * 1000,
              staleUntil: Date.now() + 24 * 60 * 60 * 1000
            };
            return value;
          }
        }
      } catch (error) {
        localAssetError = error;
      }
      console.warn("AonWiki local frontend shell unavailable; falling back to FRONTEND_ORIGIN:",
        localAssetError?.message || localAssetError);
    }

    try {
      const upstream = await fetchFrontendWithRetry(
        frontendOrigin + "/?aonwiki-shell=20261115-static-shell-fallback-v1",
        { headers: { "Accept": "text/html" }, cf: { cacheTtl: 300, cacheEverything: true } }
      );
      if (!upstream.ok) {
        const error = new Error("프런트엔드 HTML을 불러오지 못했습니다: " + upstream.status);
        error.status = FRONTEND_TRANSIENT_STATUSES.has(upstream.status) ? 503 : upstream.status;
        throw error;
      }
      const shell = await upstream.text();
      if (!shell.includes('id="article"')) {
        const error = new Error("프런트엔드 문서 템플릿에 article 영역이 없습니다.");
        error.status = 502;
        throw error;
      }
      const value = {
        shell: rewriteFrontendAssets(shell, frontendOrigin, false),
        origin: frontendOrigin
      };
      frontendShellCache = {
        value,
        expiresAt: Date.now() + 15 * 60 * 1000,
        staleUntil: Date.now() + 24 * 60 * 60 * 1000
      };
      return value;
    } catch (error) {
      const transient = !Number(error?.status) || FRONTEND_TRANSIENT_STATUSES.has(Number(error.status));
      if (staleShell && transient) {
        console.warn("AonWiki serving the last known-good frontend shell:", error?.message || error);
        frontendShellCache.expiresAt = Date.now() + 15 * 1000;
        return staleShell;
      }
      if (localAssetError && !Number(error?.status)) error.status = 503;
      throw error;
    }
  })();
}
async function findWikiPage(env, title) {
  const select = () => env.DB.prepare("SELECT title, content, created_at, updated_at FROM pages WHERE title = ?").bind(title).first();
  let page = await select();
  // Never substitute a legacy move alias for the site's license.
  if (title === LICENSE_PAGE) return page;
  if (!page && title === FRONT_PAGE) {
    await createFrontPageIfMissing(env);
    invalidateNamuServerIndexes();
    page = await select();
  }
  if (!page) {
    await ensurePageAliasSchema(env);
    const alias = await env.DB.prepare("SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE").bind(title).first();
    if (alias) page = await env.DB.prepare("SELECT title, content, created_at, updated_at FROM pages WHERE title = ?").bind(alias.title).first();
  }
  return page;
}
// Resolve moves without loading the document text. A newly created page with
// the old title takes precedence over the alias, just as in findWikiPage.
async function starTitle(env, title) {
  if (title === FRONT_PAGE) return (await findWikiPage(env, title)).title;
  if (title === LICENSE_PAGE) return title;
  await ensurePageAliasSchema(env);
  const alias = await env.DB.prepare(`SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE
    AND NOT EXISTS (SELECT 1 FROM pages WHERE title = ?)`).bind(title, title).first();
  return alias?.title || title;
}
async function pageForViewer(request, env, page, viewer) {
  await Promise.all([ensurePageProtectionSchema(env), ensureOfficialDocumentSchema(env)]);
  const [protection, official] = await Promise.all([
    page.title === LICENSE_PAGE ? LICENSE_PROTECTION :
      env.DB.prepare("SELECT level, reason, protected_by, updated_at FROM page_protections WHERE title = ?").bind(page.title).first(),
    env.DB.prepare("SELECT marked_by, updated_at FROM official_documents WHERE title = ?").bind(page.title).first()
  ]);
  const user = viewer || anonymousEditorIdentity(request);
  const denied = await checkPageEditPermission(env, user, page.title, page.title, protection || null);
  return {
    ...page,
    protectionLevel: protection?.level || "none",
    protectionReason: protection?.reason || "",
    protectedBy: protection?.protected_by || "",
    protectionUpdatedAt: protection?.updated_at || "",
    aclRestricted: !!env.acl?.restricted,
    canEdit: !denied,
    canMove: page.title !== LICENSE_PAGE && !denied && !!viewer && (!env.acl || env.acl.allowed(page.title, "move")),
    canDelete: page.title !== LICENSE_PAGE && !denied && !!viewer && (!env.acl || env.acl.allowed(page.title, "delete")),
    canRequest: !env.acl || env.acl.allowed(page.title, "edit_request"),
    editDeniedReason: denied?.error || "",
    official: Boolean(official),
    officialMarkedBy: official?.marked_by || "",
    officialUpdatedAt: official?.updated_at || ""
  };
}
// An upload has a document URL even before anyone writes its description.
// Never insert placeholder pages or attribute an edit to the original uploader.
async function documentImage(env, title, hasDescription = false) {
  const name = /^(?:파일|file):(.+)$/i.exec(title)?.[1].trim();
  if (!name || !canReadPage(env, title)) return null;
  await ensureImageSchema(env);
  const image = await lookupImage(env.DB, name);
  if (!image) return null;
  const canonical = "파일:" + image.filename;
  if (!canReadPage(env, canonical) || (hasDescription && canonical !== title)) return null;
  const category = uploadCategory(image.category);
  if (category && (await categoryReader(env))(category)) image.categoryTitle = category;
  return image;
}
async function canMoveFileTitle(env, user, title) {
  if (title !== cleanTitle(title)) return false;
  const access = await relatedPageAccess(env, title);
  return access.canRead && access.allowed("move") && !await checkPageEditPermission(env, user, title);
}

async function viewerDocument(request, env, title, data) {
  const image = await documentImage(env, data.page?.title || title, Boolean(data.page));
  if (image) data = {...data, image};
  const viewer = await currentUser(request, env);
  if (!data.page) {
    const [denied, stars] = await Promise.all([
      checkPageEditPermission(env, viewer || anonymousEditorIdentity(request), title),
      data.deleted || image ? starSummary(env.DB, title, viewer) : {starCount:0, starred:false}
    ]);
    return {...data, ...stars, canCreate:!denied};
  }
  const [page, stars] = await Promise.all([
    pageForViewer(request, env, data.page, viewer),
    starSummary(env.DB, data.page.title, viewer)
  ]);
  return {...data, ...stars, page: {...page, ...stars}};
}
function publicSiteOrigin(request, env) {
  return new URL(request.url).origin.replace(/\/$/, "");
}
function escapeXml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" }[char]));
}
function sitemapLastmod(value) {
  const raw = String(value ?? "").trim();
  // Sitemap lastmod must be a W3C dateTime. Ignore legacy SQLite-style timestamps
  // such as "2026-11-16 08:34:24" rather than emitting invalid sitemap XML dates.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)) return "";
  const timestamp = Date.parse(raw);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "";
}
async function renderSitemapXml(request, env) {
  const origin = publicSiteOrigin(request, env);
  const result = await env.DB.prepare("SELECT title, updated_at FROM pages ORDER BY title COLLATE NOCASE ASC LIMIT 5000").all();
  const urls = [`<url><loc>${escapeXml(origin + "/")}</loc></url>`];
  for (const page of result.results || []) {
    const title = String(page.title || "").trim();
    if (!title || title === "대문" || title === "." || title === ".." || (env.acl && !env.acl.publicRead(title))) continue;
    const lastmod = sitemapLastmod(page.updated_at);
    urls.push("<url><loc>" + escapeXml(origin + "/w/" + encodeURIComponent(title)) + "</loc>" + (lastmod ? "<lastmod>" + escapeXml(lastmod) + "</lastmod>" : "") + "</url>");
  }
  return '<?xml version="1.0" encoding="UTF-8"?>' + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join("") + "</urlset>";
}
function decodePreviewEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]{1,8});?/gi, (_match, hex) => {
      const point = Number.parseInt(hex, 16);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : " ";
    })
    .replace(/&#([0-9]{1,8});?/g, (_match, decimal) => {
      const point = Number.parseInt(decimal, 10);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : " ";
    })
    .replace(/&nbsp;|&ensp;|&emsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&hellip;/gi, "…")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"');
}

function renderedHtmlToPreviewText(markup) {
  return decodePreviewEntities(String(markup || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<img\b[^>]*\balt=(["'])(.*?)\1[^>]*>/gi, " $2 ")
    .replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6]|tr|td|th|section|article|blockquote|pre|ul|ol|table|figure|figcaption)\s*>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
}

function namuSourceToPreviewText(source, preserveParagraphs = false) {
  let value = String(source || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[include\([\s\S]*?\)\]/gi, " ")
    .replace(/^\s*\[\[(?:분류|category):[^\]]+\]\]\s*$/gim, " ")
    .replace(/\[\[(?:분류|category):[^\]]+\]\]/gi, " ")
    .replace(/\[\[(?:파일|file):([^\]|]+)(?:\|([^\]]*))?\]\]/gi, (_match, _filename, caption) => caption ? " " + caption + " " : " ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/^\s*={1,6}\s*(.*?)\s*={1,6}\s*$/gm, "$1")
    .replace(/^\s*\[\s*(?:목차|clearfix|tableofcontents)\s*\]\s*$/gim, " ")
    .replace(/\[\*([^\]]*)\]/g, "$1")
    .replace(/\{\{\{#!(?:wiki|folding|fold|if|linkcolor)\b[^\r\n]*(?:\r?\n)?/gi, " ")
    .replace(/\{\{\{(?:#[\w-]+|\+\d+|-\d+)?\s*/g, " ")
    .replace(/\}\}\}/g, " ")
    .replace(/'''|''|~~|\^\^|,,/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\|\|/g, " ")
    .replace(/^\s*\|[-:| ]+\|\s*$/gm, " ");
  const decoded = decodePreviewEntities(value);
  if (preserveParagraphs) {
    return decoded.split(/\r?\n[ \t]*\r?\n/).map(paragraph =>
      paragraph.replace(/[\u00a0\s]+/g, " ").trim()
    ).filter(Boolean).join("\n\n");
  }
  return decoded.replace(/[\u00a0\s]+/g, " ").trim();
}

function buildWikiTextFallbackHtml(sourcePreviewText) {
  const text = String(sourcePreviewText || "").trim();
  if (!text) return "";
  return text.split("\n\n").map(paragraph =>
    '<p class="namumark-ssr-text-fallback">' + escapeHtml(paragraph) + '</p>'
  ).join("");
}

function buildWikiPageStructuredData({ title, description, url, siteUrl, createdAt, updatedAt }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": title,
    "headline": title,
    "description": description,
    "url": url,
    "inLanguage": "ko-KR",
    "isPartOf": {
      "@type": "WebSite",
      "name": "AonWiki",
      "alternateName": "아온 위키",
      "url": siteUrl
    },
    "breadcrumb": {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "AonWiki", "item": siteUrl },
        { "@type": "ListItem", "position": 2, "name": title, "item": url }
      ]
    }
  };
  if (createdAt) data.datePublished = String(createdAt);
  if (updatedAt) data.dateModified = String(updatedAt);
  return data;
}

function shouldDeferHeavyWikiSSR(title, source, configuredLimit) {
  const sourceText = String(source || "");
  // Preserve the Worker's CPU budget on include-heavy and long documents.
  // All request types receive the same searchable HTML fallback and browser upgrade.
  const limit = Number(configuredLimit);
  const extendedBudget = Number.isInteger(limit) && limit > 6000 && limit <= 200000;
  return (!extendedBudget && title === "아온") || sourceText.length > (extendedBudget ? limit : 6000);
}

async function renderFullWikiDocument(request, env, title) {
  const [{ shell }, storedPage] = await Promise.all([loadFrontendShell(env), findWikiPage(env, title)]);
  const image = await documentImage(env, storedPage?.title || title, Boolean(storedPage));
  if (image && !storedPage && title !== "파일:" + image.filename) {
    return Response.redirect(new URL("/w/" + encodeURIComponent("파일:" + image.filename), request.url), 302);
  }
  const page = storedPage || (image && {title, content:"", created_at:image.created_at, updated_at:image.created_at});
  const articleSlot = '<article id="article" class="namumark-content-host"></article>';
  if (!shell.includes(articleSlot)) throw new Error("프런트엔드 문서 본문 슬롯을 찾을 수 없습니다.");
  const found = Boolean(page);
  const actualTitle = found ? page.title : title;
  if (!canReadPage(env, title) || !canReadPage(env, actualTitle)) {
    // A plain shell keeps login and navigation available without embedding the
    // protected source, metadata, structured data or rendered fallback.
    return new Response(request.method === "HEAD" ? null : shell, {
      status: 403,
      headers: { ...getSecurityHeaders(), "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
    });
  }
  const deleted = !found && await wasPageDeleted(env, actualTitle);
  const linkColors = found ? await getPageLinkColors(env, actualTitle) : {};
  const {body:sourceText, fileDetails} = readingSource(found ? String(page.content || "") : "", image);
  const fileInfo = fileDetails || image;
  let rendered = { html: "", metadata: {} };
  let clientRenderPending = false;
  if (storedPage) {
    const cacheOnly = shouldDeferHeavyWikiSSR(actualTitle, sourceText, env.SSR_MAX_SOURCE_LENGTH);
    try {
      const result = await renderNamuMarkupOnWorker(env, actualTitle, sourceText, linkColors, cacheOnly);
      if (result) rendered = result;
      else clientRenderPending = true;
    } catch (error) {
      console.warn("AonWiki full-document SSR switched to browser WASM:", actualTitle, error?.message || error);
      clientRenderPending = true;
    }
  }
  let protection = null;
  if (found) {
    await ensurePageProtectionSchema(env);
    protection = actualTitle === LICENSE_PAGE ? LICENSE_PROTECTION :
      await env.DB.prepare("SELECT level, reason, protected_by, updated_at FROM page_protections WHERE title = ?").bind(actualTitle).first();
  }
  await ensureOfficialDocumentSchema(env);
  const official = found
    ? await env.DB.prepare("SELECT marked_by, updated_at FROM official_documents WHERE title = ?").bind(actualTitle).first()
    : null;
  const titleText = found ? actualTitle : actualTitle + (deleted ? " (삭제된 문서)" : " (문서 없음)");
  const missingMessage = deleted
    ? "해당 문서를 찾을 수 없습니다."
    : "아직 작성되지 않은 문서입니다.";
  // Social previews and search snippets must use visible rendered text, never raw NamuMark source.
  const renderedPreviewText = found && rendered.html ? renderedHtmlToPreviewText(rendered.html) : "";
  const sourcePreviewText = found && (!renderedPreviewText || clientRenderPending)
    ? namuSourceToPreviewText(sourceText, clientRenderPending)
    : "";
  const textFallbackHtml = found && clientRenderPending
    ? buildWikiTextFallbackHtml(sourcePreviewText)
    : "";
  const description = found
    ? (renderedPreviewText || sourcePreviewText || fileInfo?.source || image?.summary || actualTitle + " 문서").replace(/\s+/g, " ").slice(0, 240)
    : missingMessage;
  const siteUrl = new URL(request.url).origin + "/";
  const canonicalUrl = new URL(request.url).origin + "/w/" + encodeURIComponent(actualTitle);
  const pageStructuredData = buildWikiPageStructuredData({
    title: titleText + " - AonWiki",
    description,
    url: canonicalUrl,
    siteUrl,
    createdAt: found ? page.created_at : "",
    updatedAt: found ? page.updated_at : ""
  });
  const ssrUser = await currentUser(request, env);
  const ssrEditUser = ssrUser || anonymousEditorIdentity(request);
  const [ssrEditDenied, stars] = await Promise.all([
    found ? checkPageEditPermission(env, ssrEditUser, actualTitle, actualTitle, protection) : null,
    found || deleted ? starSummary(env.DB, actualTitle, ssrUser) : {starCount: 0, starred: false}
  ]);
  const state = {
    title: actualTitle,
    ...stars,
    updatedAt: found ? page.updated_at : "",
    content: found ? String(page.content || "") : "",
    metadata: found ? mergeNamuRenderMetadata(rendered.metadata, sourceText, fileDetails) : { categories: [], backlinks: [] },
    protection: { level: protection?.level || "none", reason: protection?.reason || "" },
    official: Boolean(official),
    canEdit: found ? !ssrEditDenied : false,
    canMove: actualTitle !== LICENSE_PAGE && !!ssrUser && !ssrEditDenied && (!env.acl || env.acl.allowed(actualTitle, "move")),
    canDelete: actualTitle !== LICENSE_PAGE && !!ssrUser && !ssrEditDenied && (!env.acl || env.acl.allowed(actualTitle, "delete")),
    canRequest: !env.acl || env.acl.allowed(actualTitle, "edit_request"),
    exists: found,
    ...(image ? {image, virtualImage:!storedPage, canMove:false} : {}),
    deleted,
    clientRenderPending
  };
  const indexable = found && (!env.acl || (env.acl.publicRead(title) && env.acl.publicRead(actualTitle)));
  const pictureUrl = image ? new URL("/media/" + encodeURIComponent(image.key), request.url).href : "";
  const filePreview = image ? '<a class="media-full-image" href="' + escapeHtml(pictureUrl) +
    '"><img src="' + escapeHtml(pictureUrl) + '" alt="' + escapeHtml(actualTitle) + '" style="max-width:100%"></a>' +
    fileLicenseNotice(fileInfo.license) +
    '<p class="media-source">출처: ' + escapeHtml(fileAttribution(fileInfo.source, fileInfo.license)) + '</p>' : "";
  const pageSeoTags = [
    ...(pictureUrl ? ['<meta property="og:image" content="' + escapeHtml(pictureUrl) + '">'] : []),
    '<meta name="description" content="' + escapeHtml(description) + '">',
    '<meta name="robots" content="' + (indexable ? "index,follow,max-snippet:-1,max-image-preview:large" : "noindex,follow") + '">',
    '<meta property="og:type" content="article">',
    '<meta property="og:site_name" content="AonWiki">',
    '<meta property="og:locale" content="ko_KR">',
    '<meta property="og:title" content="' + escapeHtml(titleText + " - AonWiki") + '">',
    '<meta property="og:description" content="' + escapeHtml(description) + '">',
    '<meta property="og:url" content="' + escapeHtml(canonicalUrl) + '">',
    '<meta name="twitter:card" content="summary">',
    '<meta name="twitter:title" content="' + escapeHtml(titleText + " - AonWiki") + '">',
    '<meta name="twitter:description" content="' + escapeHtml(description) + '">',
    '<link rel="canonical" href="' + escapeHtml(canonicalUrl) + '">',
    '<script type="application/ld+json" id="aonwiki-page-jsonld">' + safeJsonForHtml(pageStructuredData) + '</script>'
  ].join("\n");
  let html = shell
    .replace(/<title>[\s\S]*?<\/title>/i, () => "<title>" + escapeHtml(titleText) + " - AonWiki</title>")
    .replace(/<meta name="description"[^>]*>\s*/gi, "")
    .replace(/<meta name="robots"[^>]*>\s*/gi, "")
    .replace(/<meta property="og:[^"]+"[^>]*>\s*/gi, "")
    .replace(/<meta name="twitter:[^"]+"[^>]*>\s*/gi, "")
    .replace(/<link rel="canonical"[^>]*>\s*/gi, "")
    .replace(/<script[^>]*id="aonwiki-(?:website|page)-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, "");
  const themeColorPattern = /<meta name="theme-color"[^>]*>/i;
  if (themeColorPattern.test(html)) {
    html = html.replace(themeColorPattern, match => match + "\n" + pageSeoTags);
  } else {
    html = html.replace(/<\/head>/i, () => pageSeoTags + "\n</head>");
  }
  // Choose the same reader skin before first paint as loadPage does on navigation.
  html = html.replace('<html lang="ko">', '<html lang="ko" data-reader>');
  html = html
    .replace("<body>", '<body data-ssr-page="true">')
    .replace('<span id="save-page-count">0</span>', '<span id="save-page-count">' + state.starCount + '</span>')
    .replace(/<button id="save-page"[^>]*>/, button => state.starred
      ? button.replace('aria-pressed="false"', 'aria-pressed="true"').replaceAll("내 문서함에 추가", "내 문서함에서 제거")
      : button)
    .replace('<section id="document-view" class="document-view" hidden>', '<section id="document-view" class="document-view">')
    .replace('<h1 id="title"></h1>', () => '<h1 id="title">' + escapeHtml(titleText) + '</h1>')
    .replace('<span id="crumb"></span>', () => '<span id="crumb">' + escapeHtml(actualTitle) + '</span>')
    .replace('<span id="template-status" class="template-status" hidden>공식 틀 문서</span>', state.official && /^(?:틀|template):/i.test(actualTitle) ? '<span id="template-status" class="template-status">공식 틀 문서</span>' : '<span id="template-status" class="template-status" hidden>공식 틀 문서</span>')
    .replace('<span id="official-status" class="official-status" hidden>공식 문서</span>', state.official ? '<span id="official-status" class="official-status">공식 문서</span>' : '<span id="official-status" class="official-status" hidden>공식 문서</span>')
    .replace('<div id="message" class="notice" role="status"></div>', '<div id="message" class="notice" role="status">' + (found ? "" : missingMessage) + '</div>')
    .replace(articleSlot, () => '<article id="article" class="namumark-wasm-content"' + (clientRenderPending ? ' data-client-render-pending="true"' : '') + '>' + filePreview + (rendered.html || textFallbackHtml) + '</article>')
    .replace('id="edit" class="title-button" type="button" hidden>편집', () =>
      'id="edit" class="title-button" type="button"><span class="aon-ui-icon" aria-hidden="true" data-aon-icon="' +
      (!found ? "plus" : state.canEdit ? "doc-edit" : "doc-request") + '"></span><span class="aon-icon-label">' +
      (!found ? "문서 만들기" : state.canEdit ? "편집" : "편집 요청") + '</span>')
    .replace('id="discussion-tab" type="button" hidden', 'id="discussion-tab" type="button"' + (found ? "" : ' hidden'))
    .replace('id="backlinks-tab" type="button" hidden', 'id="backlinks-tab" type="button"' + (found ? "" : ' hidden'));
  const appScriptPattern = /<script\b(?=[^>]*\bsrc=["'](?:\/aon)?\/?(?:app\.bundle\.js|app\.js)(?:\?[^"']*)?["'])[^>]*>\s*<\/script>/i;
  const appScriptMatch = html.match(appScriptPattern);
  if (!appScriptMatch) throw new Error("프런트엔드 app.bundle.js/app.js 스크립트 위치를 찾을 수 없습니다.");
  const ssrStateScript = '<script id="aonwiki-ssr-state" type="application/json">' + safeJsonForHtml(state) + '</script>';
  html = html.replace(appScriptPattern, () => ssrStateScript + "\n" + appScriptMatch[0]);
  return new Response(request.method === "HEAD" ? null : html, {
    status: found ? 200 : 404,
    headers: { ...getSecurityHeaders(), "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-AonWiki-Render": clientRenderPending ? "text-fallback" : "full-document" }
  });
}

const PASSWORD_HASH_ITERATIONS = 600000;
let userSchemaReady = false;
async function ensureUserSchema(env) {
  if (!userSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL, password_iterations INTEGER NOT NULL DEFAULT 100000)").run();
    const columns = await env.DB.prepare("PRAGMA table_info(users)").all();
    if (!(columns.results || []).some(column => column.name === "password_iterations")) {
      await env.DB.prepare("ALTER TABLE users ADD COLUMN password_iterations INTEGER NOT NULL DEFAULT 100000").run();
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, absolute_expires_at TEXT NOT NULL DEFAULT '')").run();
    const sessionColumns = await env.DB.prepare("PRAGMA table_info(sessions)").all();
    if (!(sessionColumns.results || []).some(column => column.name === "absolute_expires_at")) {
      await env.DB.prepare("ALTER TABLE sessions ADD COLUMN absolute_expires_at TEXT NOT NULL DEFAULT ''").run();
    }
    await env.DB.prepare("UPDATE sessions SET absolute_expires_at = expires_at WHERE absolute_expires_at IS NULL OR absolute_expires_at = ''").run();
    if (!(sessionColumns.results || []).some(column => column.name === "switch_group")) {
      try { await env.DB.prepare("ALTER TABLE sessions ADD COLUMN switch_group TEXT").run(); }
      catch (error) { if (!/duplicate column name/i.test(error.message)) throw error; }
    }
    await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS sessions_group_member ON sessions(switch_group, user_id) WHERE switch_group IS NOT NULL").run();
    userSchemaReady = true;
  }
}
const MAX_PBKDF2_ITERATIONS_PER_CALL = 100000;
async function passwordHash(password, salt, iterations = PASSWORD_HASH_ITERATIONS) {
  const rounds = Math.max(100000, Math.min(1000000, Number(iterations) || PASSWORD_HASH_ITERATIONS));
  const encoder = new TextEncoder();

  // Preserve hashes created by the original single-pass 100,000-round scheme.
  if (rounds <= MAX_PBKDF2_ITERATIONS_PER_CALL) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2", salt: encoder.encode(salt),
      iterations: rounds, hash: "SHA-256"
    }, material, 256);
    return [...new Uint8Array(bits)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }

  // Workers Web Crypto rejects a single PBKDF2 call above 100,000 rounds.
  // Chain bounded PBKDF2 stages so the configured work factor remains usable.
  let value = encoder.encode(password);
  let remaining = rounds;
  let stage = 0;
  while (remaining > 0) {
    const stageRounds = Math.min(MAX_PBKDF2_ITERATIONS_PER_CALL, remaining);
    const material = await crypto.subtle.importKey("raw", value, "PBKDF2", false, ["deriveBits"]);
    const stageSalt = encoder.encode("AonWiki-PBKDF2-SHA256-chain-v1:" + String(salt) + ":" + stage);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2", salt: stageSalt,
      iterations: stageRounds, hash: "SHA-256"
    }, material, 256);
    value = new Uint8Array(bits);
    remaining -= stageRounds;
    stage += 1;
  }
  return [...value].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
// Aggregate APIs must apply visibility before sorting, limits and counts.
async function aclTitles(env, denied) {
  if (denied) {
    if (!denied.size) return [];
    await ensurePageAliasSchema(env);
    const {results} = await env.DB.prepare(
      "SELECT title, alias FROM page_aliases WHERE title IN (SELECT value FROM json_each(?))"
    ).bind(JSON.stringify([...denied])).all();
    return results;
  }
  await Promise.all([ensureRevisionSchema(env), ensurePageAliasSchema(env), ensureDiscussionSchema(env), ensureEditRequestSchema(env), ensureImageSchema(env)]);
  const rows = await env.DB.prepare(`SELECT title, NULL AS alias FROM pages
    UNION SELECT '파일:' || filename, NULL FROM images
    UNION SELECT title, NULL FROM revisions
    UNION SELECT page_title, NULL FROM discussions WHERE page_title <> ''
    UNION SELECT page_title, NULL FROM edit_requests
    UNION SELECT title, alias FROM page_aliases`).all();
  return rows.results;
}

const indexedPages = new WeakSet();
async function ensurePagePollIndex(db) {
  if (indexedPages.has(db)) return;
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_pages_created_at ON pages(created_at DESC, title, updated_at)").run();
  indexedPages.add(db);
}

const accountActions = new Set(["profile", "rename", "delete", "otp/start", "otp/confirm",
  "otp/disable", "token/issue", "token/revoke"].map(action => "/api/account/" + action));

function requireOtp(cors) {
  return response({error:"인증 앱 코드 또는 복구 코드를 입력해 주세요.", otpRequired:true}, 401, cors);
}

async function privateProfile(env, user) {
  const [profile, security] = await Promise.all([readProfile(env.DB, user.id), securityStatus(env, user.id)]);
  return {username:user.username, ...profile, ...security};
}

const contributionPaths = new Set([
  "/api/register", "/api/page", "/api/revision/restore",
  "/api/discussions", "/api/discussion", "/api/discussion/reply", "/api/discussion/post",
  "/api/edit-request", "/api/upload", "/api/file"
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = getCors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (isStateChangingMethod(request.method) && url.pathname.startsWith("/api/") && !isTrustedStateChangingRequest(request, env)) return response({ error: "보안상 허용되지 않은 요청입니다." }, 403, cors);
    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 2 * 1024 * 1024) return response({ error: "요청 본문은 2MB 이하만 허용됩니다." }, 413, cors);
    if (isStateChangingMethod(request.method) && !request.headers.get("Content-Length")) {
      const probe = await request.clone().arrayBuffer();
      if (probe.byteLength > 2 * 1024 * 1024) return response({ error: "요청 본문은 2MB 이하만 허용됩니다." }, 413, cors);
    }
    try {
      const passivePagePoll = url.pathname === "/api/pages" && url.searchParams.has("created_after");
      const passiveLiveRead = request.method === "GET" ? (
        (url.pathname === "/api/discussion" && (url.searchParams.has("watch") || url.searchParams.get("live") === "1")) ||
        ((url.pathname === "/api/discussions" || url.pathname === "/api/recent") && url.searchParams.get("rail") === "1")
      ) : request.method === "POST" && url.pathname === "/api/render" && url.searchParams.get("live") === "1";
      if (!passivePagePoll && !passiveLiveRead && url.pathname !== "/api/account/token/me" && (url.pathname.startsWith("/api/") || url.pathname === "/" || url.pathname.startsWith("/w/"))) {
        await refreshSessionIdleTimeout(request, env);
      }
      if (url.pathname === "/api/account/rename" || url.pathname.startsWith("/w/") || url.pathname === "/offline-index" || url.pathname === "/sitemap.xml" ||
          /^\/api\/(?:acl|page|pages|page-index|home|render|file|stars?|history|revision|recent|backlinks|categories|category|special-pages|discussions?|discussion-requests|edit-requests?)(?:\/|$)/.test(url.pathname)) {
        const acl = await loadAcl(env, request, pageNamespace, () => currentUser(request, env),
          denied => aclTitles(env, denied));
        env = {...env, acl};
      }
      if (url.pathname === "/offline-index" && ["GET","HEAD"].includes(request.method)) {
        return Response.redirect(new URL("/Search", url.origin), 302);
      }
      if (url.pathname === "/api/stars" && request.method === "GET") {
        const viewer = await currentUser(request, env);
        if (!viewer?.id) return response({ error: "내 문서함을 보려면 회원 계정으로 로그인하세요." }, 401, cors);
        await ensureRevisionSchema(env);
        await ensureImageSchema(env);
        return response({ items: await listStars(env, viewer) }, 200, cors);
      }
      if (url.pathname === "/api/star" && ["GET", "PUT"].includes(request.method)) {
        const viewer = await currentUser(request, env);
        const writing = request.method === "PUT";
        if (writing && !viewer?.id) return response({ error: "별표를 변경하려면 회원 계정으로 로그인하세요." }, 401, cors);
        const body = writing ? await readJsonBody(request, 2048) : null;
        const supplied = writing ? body.title : url.searchParams.get("title");
        const title = cleanTitle(supplied);
        if (!title || title !== supplied) return response({ error: "문서명을 확인하세요." }, 400, cors);
        if (writing && typeof body.starred !== "boolean") return response({ error: "별표 상태를 확인하세요." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors);
        const resolved = await starTitle(env, title);
        if (!canReadPage(env, resolved)) return readDenied(cors);
        if (pageNamespace(resolved) === "파일") await ensureImageSchema(env);
        const target = await imageTitle(env.DB, resolved);
        if (!canReadPage(env, target)) return readDenied(cors);
        if (writing) await setStar(env.DB, target, viewer, body.starred);
        const { starCount, starred } = await starSummary(env.DB, target, viewer);
        if (body?.starred && !starred) return response({ error: "별표를 추가할 문서를 찾을 수 없습니다." }, 404, cors);
        return response({ title: target, count: starCount, starred }, 200, cors);
      }
      if (url.pathname === "/api/acl" && ["GET", "PUT"].includes(request.method)) {
        const change = request.method === "PUT" ? await readJsonBody(request) : null;
        if (request.method === "PUT" && !change) return response({error:"규칙을 입력하세요."}, 400, cors);
        const values = change || Object.fromEntries(url.searchParams);
        const title = cleanTitle(values.title);
        if (!title || values.title !== title) return response({error:"문서명을 확인하세요."}, 400, cors);
        const scope = values.scope ?? "document";
        const permission = values.permission ?? (scope === "document" ? "edit" : "read");
        await ensurePageProtectionSchema(env);
        const protection = title === LICENSE_PAGE ? LICENSE_PROTECTION :
          await env.DB.prepare("SELECT level, reason FROM page_protections WHERE title = ?").bind(title).first();
        const before = !change && values.before != null ? Number(values.before) : undefined;
        if (before != null && (!Number.isSafeInteger(before) || before < 1)) return response({error:"내역 번호를 확인하세요."}, 400, cors);
        if (change) await ensureRevisionSchema(env);
        const data = await env.acl.describe(title, scope, permission, protection, change, before);
        if (change) {
          invalidateNamuServerIndexes();
          if (permission === "read") await clearPersistentNamuRenderCache(env);
        }
        return response(data, 200, cors);
      }
      // Check before any write, using the same identity as the operation below.
      // Reading, previewing, signing in/out and account recovery remain available.
      let contributor;
      if (isStateChangingMethod(request.method) && contributionPaths.has(url.pathname)) {
        contributor = await currentUser(request, env);
        const block = await activeBlock(request, env, contributor);
        if (block) return response({
          error: "차단된 계정 또는 IP에서는 기여하거나 새 계정을 만들 수 없습니다.",
          code: "BLOCKED", expiresAt: block.expires_at
        }, 403, cors);
      }
      if (url.pathname === "/api/blocks" && (request.method === "POST" || request.method === "DELETE")) {
        const admin = await currentUser(request, env);
        if (!admin?.isAdmin) return response({ error: "관리자 권한이 필요합니다." }, 403, cors);
        const body = await readJsonBody(request, 8192);
        if (request.method === "POST" && body.targetType === "user") {
          await ensureUserSchema(env);
          await ensureWikiAdminSchema(env);
        }
        return response(await changeBlock(request, env, admin, body), 200, cors);
      }
      if (["GET", "HEAD"].includes(request.method) && url.pathname === "/favicon.ico") {
        const headers = new Headers(getSecurityHeaders());
        headers.set("Location", new URL("/aonwiki-mark.svg?v=20261229-book-v2", url.origin).toString());
        headers.set("Cache-Control", "public, max-age=86400");
        return new Response(null, { status: 302, headers });
      }
      if (request.method === "GET" && url.pathname === "/robots.txt") {
        const origin = publicSiteOrigin(request, env);
        return new Response("User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n", { status: 200, headers: { ...getSecurityHeaders(), "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
      }
      if (request.method === "GET" && url.pathname === "/sitemap.xml") {
        const xml = await renderSitemapXml(request, env);
        return new Response(xml, { status: 200, headers: { ...getSecurityHeaders(), "Content-Type": "application/xml; charset=utf-8", "Cache-Control": env.acl?.restricted ? "no-store" : "public, max-age=300" } });
      }
      const staticFiles = new Set(["style.css", "design-system.css", "icons.css", "app.bundle.js", "theme.js", "namumark-aon.css", "namumark-interactions-aon.css", "editor-monaco/monaco.js", "editor-monaco/monaco.worker.js", "editor-monaco/monaco.css", "aonwiki-mark.svg", "favicon.png"]);
      const assetPath = url.pathname.startsWith("/aon/") ? url.pathname.slice("/aon/".length) : url.pathname.slice(1);
      const assetName = staticFiles.has(assetPath) ? assetPath : "";
      if (request.method === "GET" && staticFiles.has(assetName)) {
        if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
          try {
            const localAssetUrl = new URL("/" + assetName, request.url);
            localAssetUrl.search = url.search;
            const localAsset = await env.ASSETS.fetch(new Request(localAssetUrl.toString(), { method: "GET", headers: request.headers }));
            if (localAsset.ok) {
              const headers = new Headers(localAsset.headers);
              headers.set("Cache-Control", isCacheableStaticAsset(assetName) ? LONG_LIVED_STATIC_CACHE_CONTROL : (localAsset.headers.get("Cache-Control") || "public, max-age=0, must-revalidate"));
              headers.set("X-AonWiki-Asset-Proxy", "1");
              headers.set("X-AonWiki-Asset-Cache", "WORKER-ASSETS");
              return new Response(localAsset.body, { status: localAsset.status, headers });
            }
            if (localAsset.status !== 404) return localAsset;
          } catch (error) {
            console.warn("AonWiki local asset fetch failed; trying Pages compatibility origin:", assetName, error?.message || error);
          }
        }
        const origin = String(env.FRONTEND_ORIGIN || "https://hiakdhs323-cmd.github.io/aon").replace(/\/$/, "");
        const assetCacheVersion = assetName === "style.css" ? "20261115-editor-workbench-v5" : assetName.startsWith("editor-monaco/") ? "20261114-monaco-0570" : "20261115-editor-workbench-v5";
        const assetQuery = url.search ? url.search + "&" : "?";
        const assetUrl = origin + "/" + assetName + assetQuery + "aonwiki_asset=" + assetCacheVersion;
        try {
          const result = await loadFrontendAsset(assetUrl, request.headers.get("Accept") || "*/*");
          if (result.entry) return makeFrontendAssetResponse(result.entry, result.cacheState);
          const status = Number(result.status) || 502;
          const message = status >= 500
            ? "정적 리소스 서버가 일시적으로 응답하지 않습니다."
            : "정적 리소스를 찾을 수 없습니다.";
          const headers = new Headers(getSecurityHeaders());
          headers.set("Content-Type", "text/plain; charset=utf-8");
          headers.set("Cache-Control", "no-store");
          headers.set("Retry-After", "2");
          headers.set("X-AonWiki-Asset-Proxy", "1");
          return new Response(message, { status, headers });
        } catch (error) {
          console.error("AonWiki static asset proxy failed:", assetName, error?.message || error);
          const headers = new Headers(getSecurityHeaders());
          headers.set("Content-Type", "text/plain; charset=utf-8");
          headers.set("Cache-Control", "no-store");
          headers.set("Retry-After", "2");
          headers.set("X-AonWiki-Asset-Proxy", "1");
          return new Response("정적 리소스 서버에 일시적으로 연결할 수 없습니다.", { status: 503, headers });
        }
      }
      if (["GET", "HEAD"].includes(request.method) && ["/", "/index.html"].includes(url.pathname)) {
        return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE) + url.search, url.origin), 302);
      }
      if (["GET", "HEAD"].includes(request.method) && (
        /^\/(?:acl|history|diff|raw|blame|revert)\//.test(url.pathname) ||
        (url.pathname.startsWith("/w/") && url.searchParams.has("uuid"))
      )) {
        const {shell} = await loadFrontendShell(env);
        return new Response(request.method === "HEAD" ? null : shell, {headers: {
          ...getSecurityHeaders(), "Content-Type":"text/html; charset=utf-8", "Cache-Control":"no-store", "X-Robots-Tag":"noindex"
        }});
      }
      if (["GET", "HEAD"].includes(request.method) && url.pathname.startsWith("/w/")) {
        let title = "";
        try { title = decodeURIComponent(url.pathname.slice(3)); }
        catch { return new Response("잘못된 문서 주소입니다.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
        title = cleanTitle(title);
        if (!title) return new Response("잘못된 문서 주소입니다.", { status: 400 });
        if (wikiShortcuts.has(title)) return Response.redirect(new URL(wikiShortcuts.get(title), url.origin), 302);
        if (title === "대문") return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE), url.origin), 302);
        if (await authRateLimited(request, env, "document-ssr", 180, 60 * 1000)) {
          return new Response("문서 요청이 많습니다. 잠시 후 다시 시도하세요.", {
            status: 429,
            headers: { ...getSecurityHeaders(), "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" }
          });
        }
        try {
          return await renderFullWikiDocument(request, env, title);
        } catch (error) {
          if (isReadLimitError(error)) throw error;
          // A page must remain navigable even if the optional server-side HTML
          // assembly fails. The regular client route loads the same document
          // through /api/render and keeps the wiki usable instead of returning 500.
          console.error("AonWiki document SSR failed; serving client-side route fallback", {
            title,
            message: String(error?.message || error || "unknown")
          });
          try {
            const { shell } = await loadFrontendShell(env);
            const headers = new Headers(getSecurityHeaders());
            headers.set("Content-Type", "text/html; charset=utf-8");
            headers.set("Cache-Control", "no-store");
            headers.set("X-AonWiki-Render", "client-fallback");
            headers.set("X-AonWiki-SSR-Fallback", "1");
            headers.set("Retry-After", "2");
            return new Response(request.method === "HEAD" ? null : shell, { status: 503, headers });
          } catch (fallbackError) {
            console.error("AonWiki client-side document fallback failed", {
              title,
              message: String(fallbackError?.message || fallbackError || "unknown")
            });
            const headers = new Headers(getSecurityHeaders());
            headers.set("Content-Type", "text/plain; charset=utf-8");
            headers.set("Cache-Control", "no-store");
            headers.set("Retry-After", "2");
            return new Response("문서를 불러오지 못했습니다. 잠시 후 다시 시도하세요.", { status: 503, headers });
          }
        }
      }
      if (request.method === "GET" && url.pathname.toLowerCase() === "/blockhistory") {
        return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE) + "#/special/blocked" + url.search, url.origin), 302);
      }
      if (request.method === "GET" && url.pathname.toLowerCase() === "/search") {
        const { shell } = await loadFrontendShell(env);
        return new Response(shell, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-AonWiki-Render": "search-shell"
          }
        });
      }
      if ((url.pathname === "/api/account/switch" || url.pathname === "/api/account/forget") && request.method === "POST") {
        return await selectBrowserAccount(request, env, await readJsonBody(request, 2048),
          url.pathname === "/api/account/forget", cors);
      }
      if (url.pathname === "/api/logout" && request.method === "POST") {
        const token = readCookie(request, SESSION_COOKIE_NAME);
        if (/^[a-f0-9]{64}$/i.test(token)) {
          const hash = await sha256(token);
          await env.DB.prepare(`DELETE FROM sessions WHERE token_hash IN (
            SELECT other.token_hash FROM sessions active JOIN sessions other ON other.switch_group = active.switch_group
            WHERE active.token_hash = ? UNION SELECT ?
          )`).bind(hash, hash).run();
        }
        return response({ ok: true }, 200, { ...cors, "Set-Cookie": clearSessionCookie() });
      }
      if (url.pathname === "/api/me" && request.method === "GET") {
        const user = await currentUser(request, env);
        const anonymous = user ? null : anonymousEditorIdentity(request);
        return response({
          authenticated: Boolean(user),
          switchAccounts: user?.id ? await browserAccounts(request, env) : [],
          hasAccount: Boolean(user?.hasAccount),
          canManageAdmins: Boolean(user?.canManageAdmins),
          username: user?.username || null,
          role: user?.role || "anonymous",
          isAdmin: Boolean(user?.isAdmin),
          blocked: Boolean(user && await activeBlock(request, env, user)),
          avatar: (await readProfile(env.DB, user?.id)).avatar,
          ip: anonymous?.ip || null
        }, 200, cors);
      }
      if (url.pathname === "/api/admin/roles" && ["GET", "POST"].includes(request.method)) {
        const actor = await currentUser(request, env);
        if (!actor?.canManageAdmins) return response({error:"사이트 소유자만 관리자 권한을 관리할 수 있습니다."}, 403, cors);
        const change = request.method === "POST" ? await readJsonBody(request, 2048) : null;
        await ensureUserSchema(env);
        await ensureWikiAdminSchema(env);
        return response(await adminRoles(env, actor, change), 200, cors);
      }
      if (url.pathname === "/api/admin/bootstrap-account" && request.method === "POST") {
        if (!env.ADMIN_BOOTSTRAP_SECRET || env.ADMIN_BOOTSTRAP_SECRET.length < 32) return response({ error: "관리자 초기 설정이 서버에서 활성화되지 않았습니다." }, 503, cors);
        if (await authRateLimited(request, env, "admin-bootstrap", 5, 60 * 60 * 1000)) return response({ error: "요청이 너무 많습니다. 나중에 다시 시도하세요." }, 429, cors);
        const supplied = request.headers.get("X-Admin-Bootstrap-Secret") || "";
        if (!constantTimeEqual(supplied, env.ADMIN_BOOTSTRAP_SECRET)) return response({ error: "인증에 실패했습니다." }, 403, cors);
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS wiki_admins (user_id TEXT PRIMARY KEY NOT NULL, granted_at TEXT NOT NULL, granted_by TEXT NOT NULL)").run();
        const alreadyGranted = await env.DB.prepare("SELECT user_id FROM wiki_admins LIMIT 1").first();
        if (alreadyGranted) return response({ error: "최초 관리자 등록은 이미 완료되었습니다." }, 409, cors);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim();
        if (username.toLocaleLowerCase() !== "아온") return response({ error: "최초 관리자 등록 대상은 아온 계정으로 제한됩니다." }, 403, cors);
        const target = await env.DB.prepare("SELECT id, username FROM users WHERE username = ? COLLATE NOCASE").bind("아온").first();
        if (!target) return response({ error: "해당 계정이 없습니다. 먼저 계정을 만든 뒤 다시 시도하세요." }, 404, cors);
        const now = new Date().toISOString();
        const result = await env.DB.prepare("INSERT INTO wiki_admins (user_id, granted_at, granted_by) SELECT ?, ?, 'one-time-bootstrap' WHERE NOT EXISTS (SELECT 1 FROM wiki_admins)").bind(target.id, now).run();
        if (!result.success || Number(result.meta?.changes || 0) !== 1) return response({ error: "최초 관리자 등록에 실패했습니다. 이미 등록되었을 수 있습니다." }, 409, cors);
        return response({ ok: true, username: target.username, role: "admin", message: "최초 관리자 권한이 등록되었습니다. 초기 설정 비밀값은 즉시 폐기하세요." }, 200, cors);
      }
      if (url.pathname === "/api/admin/token/rotate" && request.method === "POST") {
        const adminUser = await currentUser(request, env);
        if (!adminUser?.canManageAdmins) return response({ error: "사이트 소유자만 관리자 토큰을 교체할 수 있습니다." }, 403, cors);
        const token = makeAdminToken();
        await ensureAdminTokenTable(env);
        await env.DB.prepare("INSERT INTO admin_tokens (id, token_hash, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET token_hash = excluded.token_hash, updated_at = excluded.updated_at")
          .bind(await sha256(token), new Date().toISOString()).run();
        return response({ ok: true, token, message: "새 관리자 토큰이 발급되었습니다. 이 값은 다시 표시되지 않습니다." }, 200, cors);
      }
      // Older clients may still ask for the former homepage settings. Serve
      // the same document and never accept edits into a second content store.
      if (url.pathname === "/api/home" && request.method === "GET") {
        if (!canReadPage(env, FRONT_PAGE)) return readDenied(cors);
        const page = await findWikiPage(env, FRONT_PAGE);
        return response({ settings: { title: "AonWiki", content: page.content } }, 200, cors);
      }
      if (url.pathname === "/api/home" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "대문을 수정하려면 위키 관리자 권한이 필요합니다." }, 403, cors);
        return response({ error: "대문이 일반 문서로 전환되었습니다. 새로고침한 뒤 아온위키:대문 문서에서 편집해 주세요." }, 409, cors);
      }
      if (url.pathname === "/api/page/protection" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "편집 보호를 설정하려면 위키 관리자 권한이 필요합니다." }, 403, cors);
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title);
        const level = String(body.level || "none");
        const reason = String(body.reason || "").trim().slice(0, 300);
        if (title === LICENSE_PAGE) return response({ error: "라이선스 문서의 관리자 편집 보호는 변경할 수 없습니다." }, 400, cors);
        if (!title || title === "대문" || title === FRONT_PAGE) return response({ error: "보호할 수 없는 문서입니다." }, 400, cors);
        if (!["none", "registered", "admin"].includes(level)) return response({ error: "올바른 보호 수준을 선택하세요." }, 400, cors);
        await ensurePageProtectionSchema(env);
        await ensureRevisionSchema(env);
        const protection = await setPageProtection(env.DB, title, level, reason, user.username);
        invalidateNamuServerIndexes();
        return response({ok:true, title, protection}, 200, cors);
      }
      if (url.pathname === "/api/page/official" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "공식 문서를 지정하거나 해제하려면 위키 관리자 권한이 필요합니다." }, 403, cors);
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title);
        const official = Boolean(body.official);
        if (!title || title === "대문" || title === FRONT_PAGE) return response({ error: "공식 문서로 지정할 수 없는 문서입니다." }, 400, cors);
        const page = await env.DB.prepare("SELECT title FROM pages WHERE title = ?").bind(title).first();
        if (!page) return response({ error: "문서를 찾을 수 없습니다." }, 404, cors);
        await ensureOfficialDocumentSchema(env);
        const now = new Date().toISOString();
        if (!official) {
          await env.DB.prepare("DELETE FROM official_documents WHERE title = ?").bind(title).run();
          return response({ ok: true, title, official: false, officialMarkedBy: user.username, officialUpdatedAt: now }, 200, cors);
        }
        await env.DB.prepare("INSERT INTO official_documents (title, marked_by, updated_at) VALUES (?, ?, ?) ON CONFLICT(title) DO UPDATE SET marked_by = excluded.marked_by, updated_at = excluded.updated_at")
          .bind(title, user.username, now).run();
        return response({ ok: true, title, official: true, officialMarkedBy: user.username, officialUpdatedAt: now }, 200, cors);
      }
      if (url.pathname === "/api/page" && request.method === "DELETE") {
        const user = contributor;
        if (!user) return response({ error: "문서를 삭제하려면 로그인하세요." }, 403, cors);
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title || title === "대문" || title === FRONT_PAGE || title === LICENSE_PAGE) return response({ error: "삭제할 수 없는 문서입니다." }, 400, cors);
        env.acl?.requirePermission(title, "delete");
        const denied = await checkPageEditPermission(env, user, title);
        if (denied) return response({ error: "이 문서를 삭제하려면 편집 권한이 필요합니다." }, denied.status, cors);
        const body = request.body && request.headers.get("Content-Length") !== "0" ? await readJsonBody(request) : {};
        if (body.reason != null && typeof body.reason !== "string") {
          return response({ error: "삭제 사유를 문자열로 입력하세요." }, 400, cors);
        }
        const summary = body.reason?.trim() || "문서 삭제";
        if (summary.length > 200) return response({ error: "삭제 사유는 200자 이하로 작성해 주세요." }, 400, cors);
        await ensureRevisionSchema(env);
        await ensurePageLinkColorsSchema(env);
        await ensureOfficialDocumentSchema(env);
        // Keep title protections and every historical revision. A real deletion
        // marker cannot be forged by writing the same summary on a blank edit.
        const db = env.DB;
        const [, marker] = await db.batch([
          preserveLiveRevision(db, title, "삭제 직전 자동 보존"),
          db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary, is_deleted)
            SELECT title, '', ?, ?, ?, 1 FROM pages WHERE title = ?`)
            .bind(user.username, new Date().toISOString(), summary, title),
          db.prepare("DELETE FROM page_link_colors WHERE title IN (SELECT title FROM pages WHERE title = ?)").bind(title),
          db.prepare("DELETE FROM official_documents WHERE title IN (SELECT title FROM pages WHERE title = ?)").bind(title),
          db.prepare("DELETE FROM pages WHERE title = ?").bind(title)
        ]);
        if (!marker.meta.changes) return response({ error: "삭제할 문서를 찾을 수 없습니다." }, 404, cors);
        invalidateNamuServerIndexes();
        // A document's [[links]] can change from red to blue when any other
        // page is created, renamed, edited, or deleted. Invalidate every
        // rendered document, not only the document being changed.
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, title }, 200, cors);
      }
      if (url.pathname === "/api/health" && request.method === "GET") {
        return response({ ok: true, service: "AonWiki API" }, 200, cors);
      }
      if (url.pathname === "/api/account/token/me" && request.method === "GET") {
        await ensureUserSchema(env);
        const result = await handleSecurity(request, env, null, {});
        return response(result.data, result.status ?? 200, cors);
      }
      if (url.pathname === "/api/account/profile" && request.method === "GET") {
        const user = await getSessionUser(request, env);
        if (!user) return response({error:"회원 계정으로 로그인하세요."}, 401, cors);
        return response(await privateProfile(env, user), 200, cors);
      }
      if (request.method === "POST" && accountActions.has(url.pathname)) {
        const user = await getSessionUser(request, env, true);
        if (!user) return response({error:"회원 계정으로 로그인하세요."}, 401, cors);
        const action = url.pathname.slice("/api/account/".length);
        const body = await readJsonBody(request, action === "profile" ? 140000 : 4096);
        if (body.username !== user.username) return response({error:"로그인한 계정이 변경되었습니다. 다시 확인하세요."}, 409, cors);
        const avatarOnly = action === "profile" && Object.hasOwn(body, "avatar") && !Object.hasOwn(body, "email");
        if (await authRateLimited(request, env, avatarOnly ? "account-avatar" : "account-sensitive", 20, 15 * 60 * 1000) ||
            (action === "otp/confirm" && await authRateLimited(request, env, "otp-confirm", 5, 15 * 60 * 1000))) {
          return response({error:"요청이 너무 많습니다. 15분 뒤 다시 시도하세요."}, 429, cors);
        }
        let rename;
        if (!avatarOnly) {
          const password = typeof body.password === "string" ? body.password : "";
          if (!password || password.length > 200 || !constantTimeEqual(
            await passwordHash(password, user.salt, user.password_iterations || 100000), user.password_hash
          )) return response({error:"현재 비밀번호가 올바르지 않습니다."}, 403, cors);
          // Invalid inputs must not burn a recovery code or a TOTP time step.
          if (action === "profile") validateProfileChange(body);
          if (action === "delete") validateDeletion(user, body.confirmUsername);
          if (action === "rename") {
            if (env.acl.user?.id !== user.id) return response({error:"로그인 정보를 확인하세요."}, 401, cors);
            await Promise.all([ensurePageProtectionSchema(env), ensurePageAliasSchema(env), ensurePageLinkColorsSchema(env),
              ensureOfficialDocumentSchema(env), ensureDiscussionSchema(env), ensureEditRequestSchema(env),
              ensureImageSchema(env), ensureRevisionSchema(env), ensureStars(env.DB), ensureBlocks(env)]);
            rename = await validateRename(env, user, body.newUsername);
          }
          // Disable consumes its factor atomically with revoking other sessions.
          if (action !== "otp/disable" && !await checkOtp(env, user.id, body.otp)) return requireOtp(cors);
          const current = await getSessionUser(request, env);
          if (!current || current.id !== user.id || current.username !== user.username) {
            return response({error:"로그인 정보가 변경되었습니다. 다시 로그인하세요."}, 401, cors);
          }
        }
        if (action === "profile") {
          await saveProfile(env.DB, user, body);
          return response({ok:true, ...await privateProfile(env, user)}, 200, cors);
        }
        if (action === "rename") {
          const username = await renameAccount(env, user, rename);
          invalidateNamuServerIndexes();
          await clearPersistentNamuRenderCache(env);
          const session = await createUserSession(env, user.id, username, user.password_hash);
          return response({ok:true, username}, 200, {...cors, "Set-Cookie":makeSessionCookie(session.token, request)});
        }
        if (action === "delete") {
          await Promise.all([ensureWikiAdminSchema(env), ensureStars(env.DB)]);
          await deleteAccount(env.DB, user, await clearSecurity(env, user.id));
          return response({ok:true}, 200, {...cors, "Set-Cookie":clearSessionCookie()});
        }
        const result = await handleSecurity(request, env,
          {id:user.id, username:user.username, tokenHash:user.tokenHash}, body);
        return response(result.data, result.status ?? 200, cors);
      }
      if (url.pathname === "/api/account/password" && request.method === "POST") {
        if (await authRateLimited(request, env, "password-change", 5, 15 * 60 * 1000)) return response({ error: "비밀번호 변경 요청이 너무 많습니다. 15분 뒤 다시 시도하세요." }, 429, cors);
        const user = await getSessionUser(request, env, true);
        if (!user) return response({ error: "일반 계정으로 로그인한 뒤 비밀번호를 변경하세요." }, 401, cors);

        const body = await readJsonBody(request);
        if (body.username !== undefined && body.username !== user.username) {
          return response({error:"로그인한 계정이 변경되었습니다."}, 409, cors);
        }
        const currentPassword = String(body.currentPassword || "");
        const newPassword = String(body.newPassword || "");
        if (newPassword.length < 8 || newPassword.length > 200) {
          return response({ error: "새 비밀번호는 8~200자로 설정하세요." }, 400, cors);
        }
        const currentHash = await passwordHash(currentPassword, user.salt, user.password_iterations || 100000);
        if (!constantTimeEqual(currentHash, user.password_hash)) {
          return response({ error: "현재 비밀번호가 올바르지 않습니다." }, 403, cors);
        }
        if (constantTimeEqual(await passwordHash(newPassword, user.salt), user.password_hash)) {
          return response({ error: "현재와 다른 비밀번호를 입력하세요." }, 400, cors);
        }

        if (!await checkOtp(env, user.id, body.otp)) return requireOtp(cors);
        const newSalt = crypto.randomUUID();
        const newHash = await passwordHash(newPassword, newSalt);
        const [updated] = await env.DB.batch([
          env.DB.prepare(`UPDATE users SET salt = ?, password_hash = ?, password_iterations = ?
            WHERE id = ? AND password_hash = ? AND EXISTS (
              SELECT 1 FROM sessions WHERE token_hash = ? AND user_id = users.id
            )`).bind(newSalt, newHash, PASSWORD_HASH_ITERATIONS, user.id, user.password_hash, user.tokenHash),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND changes() = 1").bind(user.id)
        ]);
        if (!updated.meta.changes) return response({error:"로그인 정보가 변경되었습니다. 다시 로그인하세요."},409,cors);

        const session = await createUserSession(env, user.id, user.username, newHash);
        return response({
          ok: true, username: user.username, idle_timeout_seconds: SESSION_IDLE_TIMEOUT_MS / 1000,
          absolute_timeout_seconds: SESSION_ABSOLUTE_TIMEOUT_MS / 1000,
          message: "비밀번호가 변경되었습니다. 다른 기기의 로그인은 모두 해제되었습니다."
        }, 200, { ...cors, "Set-Cookie": makeSessionCookie(session.token, request) });
      }
      if (url.pathname === "/api/register" && request.method === "POST") {
        if (await authRateLimited(request, env, "register", 5, 60 * 60 * 1000)) return response({ error: "가입 요청이 너무 많습니다. 한 시간 뒤 다시 시도하세요." }, 429, cors);
        await ensureUserSchema(env);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim();
        const password = String(body.password || "");
        if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(username)) return response({error:"아이디는 한글/영문/숫자/_/- 2~20자로 입력하세요."},400,cors);
        if (password.length < 8 || password.length > 200) return response({error:"비밀번호는 8~200자로 설정하세요."},400,cors);
        await ensureAccountSchema(env.DB);
        const exists = await env.DB.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE UNION ALL SELECT 1 FROM retired_usernames WHERE username = ? LIMIT 1")
          .bind(username, username).first();
        if (exists) return response({error:"이미 사용 중인 아이디입니다."},409,cors);
        const id = crypto.randomUUID(), salt = crypto.randomUUID(), now = new Date().toISOString();
        const hash = await passwordHash(password, salt);
        const registered = await env.DB.prepare(`INSERT OR IGNORE INTO users (id,username,salt,password_hash,created_at,password_iterations)
          SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM retired_usernames WHERE username = ?)`)
          .bind(id,username,salt,hash,now,PASSWORD_HASH_ITERATIONS,username).run();
        if (!registered.meta.changes) return response({error:"이미 사용 중인 아이디입니다."},409,cors);
        return response({ok:true,message:"가입 완료! 로그인해 주세요."},201,cors);
      }
      if (url.pathname === "/api/login" && request.method === "POST") {
        if (await authRateLimited(request, env, "login", 20, 15 * 60 * 1000)) return response({ error: "로그인 시도가 너무 많습니다. 15분 뒤 다시 시도하세요." }, 429, cors);
        await ensureUserSchema(env);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim().slice(0, 40);
        const password = String(body.password || "");
        const current = body.addAccount === true ? await requireBrowserSession(request, env, body) : null;
        if (current) {
          const others = await browserAccounts(request, env);
          if ([current.username, ...others].some(name => name.toLowerCase() === username.toLowerCase())) {
            return response({error:"이미 추가한 계정입니다. 프로필 메뉴에서 전환하세요."},409,cors);
          }
          if (others.length >= MAX_BROWSER_ACCOUNTS - 1) {
            return response({error:"이 브라우저에서 최대 8개 계정을 사용할 수 있습니다. 사용하지 않는 계정에서 로그아웃해 주세요."},409,cors);
          }
        }
        const key = username.toLocaleLowerCase("ko-KR");
        const user = await env.DB.prepare("SELECT id,username,salt,password_hash,password_iterations FROM users WHERE username = ? COLLATE NOCASE").bind(username).first();
        const storedIterations = user
          ? Math.max(100000, Math.min(1000000, Number(user.password_iterations) || 100000))
          : 100000;
        const passwordValid = Boolean(user && constantTimeEqual(
          await passwordHash(password, user.salt, storedIterations),
          user.password_hash
        ));
        if (!passwordValid) return response({error:"아이디 또는 비밀번호가 올바르지 않습니다."},401,cors);
        if (!await checkOtp(env, user.id, body.otp)) return requireOtp(cors);
        if (storedIterations < PASSWORD_HASH_ITERATIONS) {
          const upgradedSalt = crypto.randomUUID();
          const upgradedHash = await passwordHash(password, upgradedSalt, PASSWORD_HASH_ITERATIONS);
          await env.DB.prepare("UPDATE users SET salt = ?, password_hash = ?, password_iterations = ? WHERE id = ? AND password_hash = ?")
            .bind(upgradedSalt, upgradedHash, PASSWORD_HASH_ITERATIONS, user.id, user.password_hash).run();
          user.password_hash = upgradedHash;
        }
        const session = current ? await addBrowserSession(env, current, user)
          : await createUserSession(env, user.id, user.username, user.password_hash);
        return response({
          ok: true, username: user.username, idle_timeout_seconds: SESSION_IDLE_TIMEOUT_MS / 1000,
          absolute_timeout_seconds: SESSION_ABSOLUTE_TIMEOUT_MS / 1000
        }, 200, { ...cors, "Set-Cookie": makeSessionCookie(session.token, request) });
      }
      
      if (url.pathname === "/api/discussions" && request.method === "GET") {
        await ensureDiscussionReadSchema(env);
        const pageTitle = cleanTitle(url.searchParams.get("title"));
        const access = await relatedPageAccess(env, pageTitle);
        if (!access.canRead) return readDenied(cors);
        const preview = pageTitle && url.searchParams.get("preview") === "1";
        const author = (url.searchParams.get("author") || "").trim();
        const query = String(url.searchParams.get("q") || "").normalize("NFC").trim().slice(0, 80);
        const requestedStatus = String(url.searchParams.get("status") || "all");
        const status = ["open", "closed", "paused"].includes(requestedStatus) ? requestedStatus : "all";
        const {limit, offset} = discussionPaging(url.searchParams);
        const visibility = await readableTitles(env, "page_title");
        const conditions = ["deleted_at = ''", visibility.sql];
        const values = [...visibility.values];
        if (pageTitle) { conditions.push("page_title = ?"); values.push(pageTitle); }
        if (author) {
          conditions.push(`(discussions.author = ? OR EXISTS (
            SELECT 1 FROM discussion_posts p
            WHERE p.discussion_id = discussions.id AND p.is_deleted = 0 AND p.is_hidden = 0 AND p.author = ?
          ))`);
          values.push(author, author);
        }
        if (status === "paused") conditions.push("is_paused = 1");
        else if (status !== "all") { conditions.push("is_paused = 0 AND status = ?"); values.push(status); }
        if (query) {
          const terms = [...new Set(query.split(/\s+/u).filter(Boolean))].slice(0, 6);
          for (const term of terms) {
            const pattern = "%" + term.replace(/[\\%_]/g, "\\$&") + "%";
            conditions.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')");
            values.push(pattern, pattern);
          }
        }
        const where = conditions.join(" AND ");
        const order = url.searchParams.get("sort") === "oldest"
          ? "last_post_at ASC, id ASC" : "last_post_at DESC, id DESC";
        if (url.searchParams.get("rail") === "1") {
          const {results} = await env.DB.prepare(`SELECT id, title, created_at, updated_at, last_post_at
            FROM discussions WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
            .bind(...values, Math.min(6, limit), offset).all();
          return response({discussions:results}, 200, cors);
        }
        const [items, count] = await Promise.all([
          env.DB.prepare(`SELECT d.*, ${adminAuthorSql("d.author")} AS is_admin,
              ${adminAuthorSql("d.last_author")} AS last_is_admin
            FROM (
              SELECT id, page_title, title, author, created_at, updated_at, last_post_at, reply_count,
                CASE WHEN is_paused = 1 THEN 'paused' ELSE status END AS status,
                COALESCE((SELECT p.author FROM discussion_posts p
                  WHERE p.discussion_id = discussions.id AND p.is_deleted = 0 AND p.is_hidden = 0
                  ORDER BY p.id DESC LIMIT 1), author) AS last_author
                ${preview ? ", body" : ""}
              FROM discussions WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?
            ) d ORDER BY ${order}`).bind(...values, limit, offset).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM discussions WHERE " + where).bind(...values).first()
        ]);
        const discussions = items.results.map(row => ({...withAuthorRole(row), last_is_admin: Boolean(row.last_is_admin)}));
        if (preview) await addDiscussionPreviews(env, discussions);
        const canCreate = access.allowed("create_thread");
        return response({ discussions, total: Number(count?.total || 0), limit, offset, pageTitle, query, status, canCreate }, 200, cors);
      }
      if (url.pathname === "/api/discussion" && request.method === "GET") {
        await ensureDiscussionReadSchema(env);
        const id = Number(url.searchParams.get("id"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "올바른 토론 번호가 아닙니다." }, 400, cors);
        const offset = Number(url.searchParams.get("offset") || 0);
        if (!Number.isSafeInteger(offset) || offset < 0) return response({ error: "올바른 게시물 위치가 아닙니다." }, 400, cors);
        const watch = url.searchParams.get("watch");
        // Take the version before the first detail read. A change racing this
        // response (including pagination) then invalidates the first page.
        const liveVersion = watch === null ? discussionVersion(env.DB, id) : null;
        const discussion = await env.DB.prepare(watch !== null
          ? "SELECT page_title FROM discussions WHERE id = ? AND deleted_at = ''"
          : `
          SELECT id, page_title, title, body, author, created_at, updated_at, last_post_at, reply_count,
                 CASE WHEN is_paused = 1 THEN 'paused' ELSE status END AS status,
                 ${adminAuthorSql("d.author")} AS is_admin
          FROM discussions d WHERE id = ? AND deleted_at = ''`).bind(id).first();
        if (!discussion) return response({ error: "토론을 찾을 수 없습니다." }, 404, cors);
        const access = await relatedPageAccess(env, discussion.page_title);
        if (!access.canRead) return readDenied(cors);
        if (watch !== null) {
          const changed = await watchDiscussion(env.DB, id, watch, request.signal);
          if (changed === null) return response({error:"잠시 후 다시 시도하세요."}, 503, {...cors, "Retry-After":"5"});
          return response({changed}, 200, cors);
        }
        // Keep deleted slots in the numbering. Fetch one extra row so a
        // status event or reply beyond #501 remains reachable by its ID.
        const pageSize = 500;
        const viewer = await currentUser(request, env);
        const visible = viewer?.isAdmin ? "1" : "p.is_hidden = 0";
        const posts = await env.DB.prepare(`
          SELECT id, discussion_id, CASE WHEN is_deleted = 0 AND ${visible} THEN body ELSE '' END AS body,
                 CASE WHEN ${visible} THEN author ELSE '' END AS author,
                 created_at, edited_at, is_deleted, status_event, event_type, is_hidden, is_pinned,
                 (${visible} AND ${adminAuthorSql("p.author")}) AS is_admin,
                 1 + ROW_NUMBER() OVER (ORDER BY p.id) AS number
          FROM discussion_posts p WHERE discussion_id = ? ORDER BY id ASC LIMIT ? OFFSET ?`)
          .bind(id, pageSize + 1, offset).all();
        const nextOffset = posts.results.length > pageSize ? offset + pageSize : null;
        const canReply = access.allowed("write_thread_comment");
        const canManageThread = access.allowed("create_thread") &&
          Boolean(viewer?.isAdmin || (viewer?.username === discussion.author && discussion.status !== "paused"));
        return response({ liveVersion, discussion: {...withAuthorRole(discussion), canReply, canManageThread},
          posts: posts.results.slice(0, pageSize).map(post => discussionPost(post, discussion.page_title)), nextOffset }, 200, cors);
      }
      if (url.pathname === "/api/discussion-requests" && request.method === "GET") {
        const params = url.searchParams;
        const pageTitle = cleanTitle(params.get("title"));
        if (!await canReadRelatedPage(env, pageTitle)) return readDenied(cors);
        const requested = params.get("status");
        const status = ["pending", "accepted", "rejected"].includes(requested) ? requested : "all";
        const {limit, offset} = discussionPaging(params);
        const conditions = [], values = [];
        if (params.has("id")) {
          const id = Number(params.get("id"));
          if (!Number.isSafeInteger(id) || id < 1) return response({ error: "올바른 편집 요청 번호가 아닙니다." }, 400, cors);
          conditions.push("id = ?");
          values.push(id);
        }
        if (pageTitle) { conditions.push("page_title = ?"); values.push(pageTitle); }
        if (status !== "all") { conditions.push("status = ?"); values.push(status); }
        const detail = params.has("id");
        if (!detail) {
          const visibility = await readableTitles(env, "page_title");
          conditions.push(visibility.sql);
          values.push(...visibility.values);
        }
        const where = " WHERE " + conditions.join(" AND ");
        const order = params.get("sort") === "oldest" ? "created_at ASC, id ASC"
          : "COALESCE(NULLIF(reviewed_at,''), NULLIF(edited_at,''), created_at) DESC, id DESC";
        const user = await currentUser(request, env);
        await ensureEditRequestSchema(env);
        let canRequest = true;
        if (detail && env.acl) {
          const target = await env.DB.prepare("SELECT page_title FROM edit_requests WHERE id = ?").bind(Number(params.get("id"))).first();
          const access = await relatedPageAccess(env, target?.page_title);
          if (!access.canRead) return readDenied(cors);
          canRequest = access.allowed("edit_request");
        }
        const fields = "id, page_title, created_at, reviewed_at, status, published, edited_at, delta, requester" +
          (detail ? ", proposed_content, summary, base_updated_at, base_content, owner_hash, reviewed_by, close_reason, version" : "");
        const [items, count] = await Promise.all([
          env.DB.prepare(`SELECT ${fields} FROM edit_requests${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
            .bind(...values, limit, offset).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM edit_requests" + where).bind(...values).first()
        ]);
        if (items.results.some(row => !canReadPage(env, row.page_title))) return readDenied(cors);
        const requests = await Promise.all(items.results.map(row => describeEditRequest(env, request, user, row, detail, canRequest)));
        return response({requests, total: count.total, limit, offset, pageTitle, status, isAdmin: Boolean(user?.isAdmin)}, 200, cors);
      }
      if (url.pathname === "/api/discussions" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-create", 5, 10 * 60 * 1000)) return response({ error: "비로그인 토론 생성 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        if (await authRateLimited(request, env, "discussion-create", 5, 10 * 60 * 1000)) return response({ error: "토론 생성 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const title = String(body.title || "").trim().replace(/[\x00-\x1f\x7f]/g, "").slice(0, 120);
        const content = String(body.body || "").trim().slice(0, 10000);
        const requested = cleanTitle(body.pageTitle || "");
        const denied = await checkRelatedWrite(env, requested, "create_thread", cors);
        if (denied) return denied;
        if (pageNamespace(requested) === "파일") await ensureImageSchema(env);
        const pageTitle = await imageTitle(env.DB, requested);
        if (pageTitle !== requested) {
          const blocked = await checkRelatedWrite(env, pageTitle, "create_thread", cors);
          if (blocked) return blocked;
        }
        if (title.length < 2) return response({ error: "토론 제목은 2자 이상 입력하세요." }, 400, cors);
        if (!content) return response({ error: "토론 내용을 입력하세요." }, 400, cors);
        const source = pageTitle ? documentSource(pageTitle) : {sql:"SELECT '' AS title", args:[]};
        const now = new Date().toISOString();
        const result = await env.DB.prepare(`INSERT INTO discussions
          (page_title, title, body, author, created_at, updated_at, last_post_at, reply_count, status)
          SELECT title, ?, ?, ?, ?, ?, ?, 0, 'open' FROM (${source.sql})`)
          .bind(title, content, user.username, now, now, now, ...source.args).run();
        if (!result.meta.changes) return response({ error: "연결할 문서를 찾을 수 없습니다." }, 404, cors);
        return response({ ok: true, id: Number(result.meta?.last_row_id || 0), created_at: now }, 201, cors);
      }
      if (url.pathname === "/api/discussion/reply" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-reply", 15, 5 * 60 * 1000)) return response({ error: "비로그인 답글 작성 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        if (await authRateLimited(request, env, "discussion-reply", 15, 5 * 60 * 1000)) return response({ error: "답글 작성 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const content = String(body.body || "").trim().slice(0, 6000);
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "올바른 토론 번호가 아닙니다." }, 400, cors);
        if (!content) return response({ error: "답글 내용을 입력하세요." }, 400, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, status, is_paused FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "토론을 찾을 수 없습니다." }, 404, cors);
        const denied = await checkRelatedWrite(env, discussion.page_title, "write_thread_comment", cors);
        if (denied) return denied;
        if (discussion.is_paused) return response({ error: "중지된 토론에는 답글을 작성할 수 없습니다." }, 409, cors);
        if (discussion.status !== "open") return response({ error: "종료된 토론에는 답글을 작성할 수 없습니다." }, 409, cors);
        const now = new Date().toISOString();
        // Recheck state inside the write. A pause between the read and the
        // insert must not leave a new reply or increment the visible count.
        const [result] = await env.DB.batch([
          env.DB.prepare(`INSERT INTO discussion_posts (discussion_id, body, author, created_at)
            SELECT id, ?, ?, ? FROM discussions
            WHERE id = ? AND page_title = ? AND status = 'open' AND is_paused = 0 AND deleted_at = ''`)
            .bind(content, user.username, now, id, discussion.page_title),
          env.DB.prepare(`UPDATE discussions SET reply_count = reply_count + 1, updated_at = ?, last_post_at = ?
            WHERE id = ? AND changes() = 1`).bind(now, now, id)
        ]);
        if (!result.meta.changes) return response({ error: "진행 중인 토론에만 답글을 작성할 수 있습니다." }, 409, cors);
        discussionChanged(env.DB, id);
        return response({ ok: true, id: Number(result.meta?.last_row_id || 0), created_at: now }, 201, cors);
      }
      if (url.pathname === "/api/discussion" && request.method === "PATCH") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "비로그인 토론은 수정할 수 없습니다. 로그인 후 다시 시도하세요." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-edit", 10, 10 * 60 * 1000)) return response({ error: "비로그인 토론 변경 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const action = body.action;
        if (!Number.isSafeInteger(id) || id < 1 || !["close", "reopen", "pause", "edit", "rename", "move"].includes(action)) return response({ error: "올바른 토론 변경 요청이 아닙니다." }, 400, cors);
        if (action === "move" && !user.isAdmin) return response({error:"토론 이동은 위키 관리자만 할 수 있습니다."}, 403, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, title, author, status, is_paused, updated_at FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "토론을 찾을 수 없습니다." }, 404, cors);
        const sourceAccess = await relatedPageAccess(env, discussion.page_title);
        if (!sourceAccess.canRead) return readDenied(cors);
        sourceAccess.requirePermission("create_thread");
        if (!user.isAdmin && (action === "pause" || discussion.is_paused)) return response({ error: "토론 중지와 중지된 토론의 변경은 위키 관리자만 할 수 있습니다." }, 403, cors);
        if (!user.isAdmin && discussion.author !== user.username) return response({ error: "토론 작성자 또는 위키 관리자만 변경할 수 있습니다." }, 403, cors);
        const now = new Date().toISOString();
        const conflict = () => response({ error: "토론 상태가 변경되었습니다. 새로고침해 주세요." }, 409, cors);
        if (action === "move") {
          let pageTitle = typeof body.pageTitle === "string" ? body.pageTitle.trim() : "";
          if (!pageTitle || pageTitle !== cleanTitle(pageTitle) || /[\u2028-\u202e\u2066-\u2069]/.test(pageTitle)) {
            return response({error:"이동할 문서명을 확인하세요."}, 400, cors);
          }
          const target = await relatedPageAccess(env, pageTitle);
          // Admins can read private documents. Their personal access must
          // never be enough to publish a private thread in a new location.
          if (!sourceAccess.publicRead || !target.publicRead || !target.canRead) {
            return response({error:"공개 문서 간에만 토론을 이동할 수 있습니다."}, 403, cors);
          }
          target.requirePermission("create_thread");
          if (pageNamespace(pageTitle) === "파일") {
            await ensureImageSchema(env);
            pageTitle = await imageTitle(env.DB, pageTitle);
            const resolved = await relatedPageAccess(env, pageTitle);
            if (!resolved.publicRead || !resolved.canRead) return readDenied(cors);
            resolved.requirePermission("create_thread");
          }
          const destination = documentSource(pageTitle);
          if (!await env.DB.prepare(destination.sql).bind(...destination.args).first()) {
            return response({error:"이동할 문서를 찾을 수 없습니다."}, 404, cors);
          }
          if (pageTitle === discussion.page_title) return response({ok:true, id, pageTitle, eventId:null}, 200, cors);
          const eventId = await changeThread(env.DB, discussion, user.username, now,
            "page_title = ?", [pageTitle], discussionMoveText(pageTitle), "move");
          if (!eventId) return conflict();
          return response({ok:true, id, pageTitle, updated_at:now, eventId}, 200, cors);
        }
        if (action === "edit" || action === "rename") {
          if (!user.isAdmin && discussion.status !== "open") return response({ error: "종료된 토론은 관리자만 수정할 수 있습니다." }, 403, cors);
          const title = typeof body.title === "string" ? body.title.trim() : "";
          if (title.length < 2 || title !== cleanTitle(title) || /[\u2028-\u202e\u2066-\u2069]/.test(title)) {
            return response({error:"토론 제목은 한 줄로 2~120자 입력하세요."}, 400, cors);
          }
          const content = typeof body.body === "string" ? body.body.trim().slice(0, 10000) : "";
          if (action === "edit" && !content) return response({ error: "토론 내용을 입력하세요." }, 400, cors);
          if (title !== discussion.title) {
            const end = title.charCodeAt(title.length - 1);
            const consonant = end >= 0xac00 && end <= 0xd7a3 && ![0, 8].includes((end - 0xac00) % 28);
            const message = "스레드 주제를 " + title + (consonant ? "으로 변경" : "로 변경");
            const eventId = await changeThread(env.DB, discussion, user.username, now,
              action === "edit" ? "title = ?, body = ?" : "title = ?",
              action === "edit" ? [title, content] : [title], message, "title");
            if (!eventId) return conflict();
            return response({ok:true, id, title, updated_at:now, eventId}, 200, cors);
          }
          if (action === "rename") return response({ok:true, id, title, eventId:null}, 200, cors);
          const edited = await env.DB.prepare(`UPDATE discussions SET body = ?, updated_at = ?
            WHERE id = ? AND deleted_at = '' AND page_title = ? AND title = ? AND author = ?
              AND updated_at = ? AND (? = 1 OR (is_paused = 0 AND status = 'open'))`)
            .bind(content, now, id, discussion.page_title, title, discussion.author, discussion.updated_at, Number(user.isAdmin)).run();
          if (!edited.meta.changes) return conflict();
          discussionChanged(env.DB, id);
          return response({ ok: true, id, title, updated_at: now, eventId:null }, 200, cors);
        }
        const status = action === "pause" ? "paused" : action === "close" ? "closed" : "open";
        const stored = status === "open" ? "open" : "closed";
        const paused = Number(status === "paused");
        const unchanged = () => response({ok:true, id, status, eventId:null}, 200, cors);
        if (discussion.status === stored && discussion.is_paused === paused) return unchanged();
        const event = action === "reopen" ? "open" : action;
        const message = "스레드 상태를 " + event + (event === "open" ? "으로 변경" : "로 변경");
        const eventId = await changeThread(env.DB, discussion, user.username, now,
          "status = ?, is_paused = ?", [stored, paused], message, "", event);
        if (!eventId) {
          const duplicate = await env.DB.prepare(`SELECT id FROM discussions
            WHERE id = ? AND deleted_at = '' AND page_title = ? AND author = ? AND status = ? AND is_paused = ?`)
            .bind(id, discussion.page_title, discussion.author, stored, paused).first();
          if (duplicate) return unchanged();
          return conflict();
        }
        return response({ ok: true, id, status, eventId }, 200, cors);
      }
      if (url.pathname === "/api/discussion/post" && ["PATCH", "DELETE"].includes(request.method)) {
        const deleting = request.method === "DELETE";
        const authenticatedUser = contributor?.isAnonymous ? null : contributor;
        if (deleting) {
          if (!authenticatedUser) return response({ error: "비로그인 답글은 삭제할 수 없습니다. 로그인 후 다시 시도하세요." }, 401, cors);
        } else if (!authenticatedUser) return response({ error: "비로그인 답글은 수정할 수 없습니다. 로그인 후 다시 시도하세요." }, 401, cors);
        const user = authenticatedUser;
        await ensureDiscussionSchema(env);
        const body = deleting ? null : await readJsonBody(request);
        const id = Number(deleting ? url.searchParams.get("id") : body.id);
        const action = deleting ? "delete" : body.action ?? "edit";
        const moderation = ["hide", "restore", "pin", "unpin"].includes(action);
        if (!Number.isSafeInteger(id) || id < 1 || (!deleting && !moderation && action !== "edit")) {
          return response({error:"올바른 답글 변경 요청이 아닙니다."}, 400, cors);
        }
        if (moderation && !user.isAdmin) return response({error:"댓글 관리는 위키 관리자만 할 수 있습니다."}, 403, cors);
        const post = await env.DB.prepare(`SELECT p.discussion_id, p.author, p.created_at, p.is_hidden,
            p.status_event, p.event_type, d.page_title
          FROM discussion_posts p JOIN discussions d ON d.id = p.discussion_id
          WHERE p.id = ? AND p.is_deleted = 0 AND d.deleted_at = ''`).bind(id).first();
        if (!post) return response({error:"답글을 찾을 수 없습니다."}, 404, cors);
        const denied = await checkRelatedWrite(env, post.page_title, "write_thread_comment", cors);
        if (denied) return denied;
        if (post.status_event || post.event_type) return response({error:"토론 변경 기록은 수정하거나 삭제할 수 없습니다."}, 403, cors);
        const now = new Date().toISOString();
        if (moderation) {
          const result = await moderatePost(env.DB, id, user, action, now, post.page_title);
          if (result.eventId) discussionChanged(env.DB, post.discussion_id);
          return response(result, 200, cors);
        }
        if (post.is_hidden) return response({error:"숨긴 댓글은 먼저 복구하세요."}, 403, cors);
        if (!user.isAdmin && post.author !== user.username) return response({error:"본인이 작성한 답글만 변경할 수 있습니다."}, 403, cors);
        // Do not allow a simultaneous hide, delete or move to undo moderation
        // or decrement reply_count twice.
        const eligible = `id = ? AND is_deleted = 0 AND is_hidden = 0 AND status_event = '' AND event_type = ''
          AND author = ? AND discussion_id = ? AND EXISTS (
            SELECT 1 FROM discussions WHERE id = ? AND deleted_at = '' AND page_title = ?)`;
        const args = [id, post.author, post.discussion_id, post.discussion_id, post.page_title];
        const conflict = () => response({error:"토론이나 댓글이 변경되었습니다. 새로고침해 주세요."}, 409, cors);
        if (deleting) {
          const [removed] = await env.DB.batch([
            env.DB.prepare(`UPDATE discussion_posts SET body = '', is_deleted = 1, is_pinned = 0, edited_at = ?
              WHERE ${eligible}`).bind(now, ...args),
            env.DB.prepare(`UPDATE discussions SET reply_count = MAX(0, reply_count - 1), updated_at = ?,
                last_post_at = COALESCE((SELECT created_at FROM discussion_posts
                  WHERE discussion_id = ? AND is_deleted = 0 AND is_hidden = 0 ORDER BY id DESC LIMIT 1), created_at)
              WHERE id = ? AND changes() = 1`).bind(now, post.discussion_id, post.discussion_id)
          ]);
          if (!removed.meta.changes) return conflict();
          discussionChanged(env.DB, post.discussion_id);
          return response({ok:true, id}, 200, cors);
        }
        const content = typeof body.body === "string" ? body.body.trim().slice(0, 6000) : "";
        if (!content) return response({error:"답글 내용을 입력하세요."}, 400, cors);
        const age = Date.now() - Date.parse(post.created_at);
        if (!user.isAdmin && (age < 0 || age > 30 * 60 * 1000)) return response({ error: "일반 회원은 작성 후 30분 이내의 답글만 수정할 수 있습니다." }, 403, cors);
        const [edited] = await env.DB.batch([
          env.DB.prepare(`UPDATE discussion_posts SET body = ?, edited_at = ? WHERE ${eligible}`).bind(content, now, ...args),
          env.DB.prepare("UPDATE discussions SET updated_at = ? WHERE id = ? AND changes() = 1").bind(now, post.discussion_id)
        ]);
        if (!edited.meta.changes) return conflict();
        discussionChanged(env.DB, post.discussion_id);
        return response({ok:true, id, edited_at:now}, 200, cors);
      }
      if (url.pathname === "/api/discussions" && request.method === "DELETE") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "비로그인 토론은 삭제할 수 없습니다. 로그인 후 다시 시도하세요." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-delete", 5, 10 * 60 * 1000)) return response({ error: "비로그인 토론 삭제 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        await ensureDiscussionSchema(env);
        const id = Number(url.searchParams.get("id"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "올바른 토론 번호가 아닙니다." }, 400, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, author, reply_count, is_paused FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "토론을 찾을 수 없습니다." }, 404, cors);
        const denied = await checkRelatedWrite(env, discussion.page_title, "create_thread", cors);
        if (denied) return denied;
        if (!user.isAdmin && discussion.is_paused) return response({ error: "중지된 토론은 위키 관리자만 삭제할 수 있습니다." }, 403, cors);
        if (!user.isAdmin && discussion.author !== user.username) return response({ error: "토론 작성자 또는 위키 관리자만 삭제할 수 있습니다." }, 403, cors);
        if (!user.isAdmin && Number(discussion.reply_count) > 0) return response({ error: "답글이 있는 토론은 관리자만 삭제할 수 있습니다. 토론을 종료해 주세요." }, 403, cors);
        const now = new Date().toISOString();
        const removed = await env.DB.prepare(`UPDATE discussions SET deleted_at = ?, deleted_by = ?, status = 'closed', is_paused = 0, updated_at = ?
          WHERE id = ? AND deleted_at = '' AND (? = 1 OR (is_paused = 0 AND reply_count = 0))`)
          .bind(now, user.username, now, id, Number(user.isAdmin)).run();
        if (!removed.meta.changes) return response({ error: "토론 상태가 변경되었습니다. 새로고침해 주세요." }, 409, cors);
        discussionChanged(env.DB, id);
        return response({ ok: true, id }, 200, cors);
      }

      if (url.pathname === "/api/special-pages" && request.method === "GET") {
        return await specialPages(request, env, url.searchParams, cors);
      }
      if (url.pathname === "/api/page-index" && request.method === "GET") {
        const visibility = await readableTitles(env);
        const result = await env.DB.prepare("SELECT title FROM pages WHERE " + visibility.sql + " ORDER BY title COLLATE NOCASE LIMIT 10000").bind(...visibility.values).all();
        return response({ pages: result.results || [] }, 200, cors);
      }
      if (url.pathname === "/api/pages" && request.method === "GET") {
        const visibility = await readableTitles(env);
        const query = String(url.searchParams.get("q") || "").normalize("NFC").trim().slice(0, 100);
        const requestedScope = url.searchParams.get("scope") || url.searchParams.get("target");
        const namespaces = wikiNamespaces;
        const ns = url.searchParams.get("namespace");
        const quoted = /^"(.+)"$/.exec(query)?.[1]?.trim();
        const filePrefix = /^(?:파일|file):\s*(.*)$/i.exec(quoted || query);
        const fileSearch = requestedScope === "files" || ns === "파일" || /^file$/i.test(ns || "") ||
          (!ns && filePrefix && !["content", "raw"].includes(requestedScope));
        const namespace = fileSearch ? "파일" : ns === "문서" || namespaces.has(ns) ? ns : "";
        const term = fileSearch && filePrefix ? filePrefix[1] : quoted || query;
        const phrase = quoted ? term : /^"(.+)"$/.exec(term)?.[1]?.trim();
        const q = phrase || term;
        const scope = ["title", "content", "raw"].includes(requestedScope) ? requestedScope : "all";
        const createdAfter = String(url.searchParams.get("created_after") || "").slice(0, 40);
        const limit = Math.min(50, Math.max(5, Number.parseInt(url.searchParams.get("limit") || "25", 10) || 25));
        // Numbered results form one list. Existing API clients may still page each collection independently.
        const numbered = url.searchParams.has("page");
        const pageNumber = Math.min(5000, Math.max(1, Number.parseInt(url.searchParams.get("page"), 10) || 1));
        const pageOffset = numbered ? (pageNumber - 1) * limit :
          Math.min(100000, Math.max(0, Number.parseInt(url.searchParams.get("page_offset") || "0", 10) || 0));
        let fileOffset = Math.min(100000, Math.max(0, Number.parseInt(url.searchParams.get("file_offset") || "0", 10) || 0));
        let result;
        if (q || fileSearch) {
          const terms = phrase ? [phrase] : [...new Set(q.split(/\s+/).filter(Boolean))].slice(0, 6);
          const makeSnippet = (source, titleMatch) => {
            if (!source) return "";
            // A short lead is enough for title hits. For a body hit, keep the matching context.
            const firstMatch = text => {
              const lower = text.toLocaleLowerCase("ko-KR");
              const positions = terms.map(term => lower.indexOf(term.toLocaleLowerCase("ko-KR"))).filter(index => index >= 0);
              return positions.length ? Math.min(...positions) : 0;
            };
            const offset = titleMatch ? 0 : Math.max(0, firstMatch(source) - 750);
            if (scope === "raw") {
              const start = Math.max(0, firstMatch(source) - 78);
              const end = start + 230;
              return (start ? "…" : "") + source.slice(start, end) + (end < source.length ? "…" : "");
            }
            const excerpt = source.slice(offset, offset + 2048)
              .replace(/^\s*(?:={1,6}.+?={1,6}|-{4,}|##.*)$/gm, " ")
              .replace(/\[br\]/gi, " ")
              .replace(/\[\[(?:파일|file):[^[\]\r\n]+\]\]/gi, " ")
              // Single-bracket labels only. A nested [[URL|[[파일:...]]]]
              // must not consume a second image or text on the following line.
              .replace(/(?<!\[)\[https?:\/\/[^\s[\]]+[ \t]+([^[\]\r\n]+)\]/gi, "$1");
            const plain = namuSourceToPreviewText(excerpt);
            if (!plain) return "";
            const start = titleMatch ? 0 : Math.max(0, firstMatch(plain) - 78);
            const end = Math.min(plain.length, start + 230);
            return (start > 0 || offset ? "…" : "") + plain.slice(start, end) + (end < plain.length || offset + 2048 < source.length ? "…" : "");
          };
          const snippets = url.searchParams.get("snippets") === "1";
          await ensureImageSchema(env);
          const search = await searchWiki(env.DB, {
            q, terms, phrase, scope, namespace, namespaces, visibility, snippets,
            numbered, pageOffset, fileOffset, limit
          });
          const {rows, pageTotal, fileTotal} = search;
          fileOffset = search.fileOffset;
          const pages = [], files = [], sources = [];
          let directFile = null;
          for (const row of rows) {
            const position = numbered ? {search_position:row.pos - pageOffset - 1} : {};
            const titleMatch = row.score < 5;
            const snippet = makeSnippet(row.content, titleMatch);
            if (row.id != null) {
              const {id, filename, content_type, source, license, category, summary, aliases} = row;
              const description = row.title ? {document_title:row.title, updated_at:row.updated_at, snippet} : {};
              files.push({id, filename, content_type, created_at:row.uploaded, source, license, category,
                summary, aliases, ...description, ...position});
              if (!directFile && row.score <= 1) directFile = filename;
            } else {
              sources.push(row);
              pages.push({title:row.title, created_at:row.created_at, updated_at:row.updated_at,
                match_type:titleMatch ? "title" : "content", snippet, ...position});
            }
          }
          if (snippets && pages.length && url.searchParams.get("thumbnails") !== "0") await addPageThumbnails(env, sources, pages);
          const total = pageTotal + fileTotal;
          let directTitle = null;
          const resolve = url.searchParams.get("resolve") === "1";
          if (q && resolve) {
            const prefixes = namespaces.get(namespace);
            const wanted = prefixes && !prefixes.some(prefix => q.toLowerCase().startsWith(prefix.toLowerCase() + ":"))
              ? namespace + ":" + q : q;
            const key = value => value.toLocaleLowerCase("ko-KR").replace(/\s/g, "");
            directTitle = pages.find(page => page.title === wanted)?.title;
            if (!directTitle) {
              await ensurePageAliasSchema(env);
              const match = await env.DB.prepare(
                "SELECT title FROM pages WHERE title = ? UNION ALL " +
                "SELECT p.title FROM page_aliases a JOIN pages p ON p.title = a.title WHERE a.alias = ? COLLATE NOCASE LIMIT 1"
              ).bind(wanted, wanted).first();
              directTitle = match?.title || pages.find(page => key(page.title) === key(wanted))?.title || null;
              if (!canReadPage(env, wanted) || !canReadPage(env, directTitle)) directTitle = null;
            }
          }
          const priorPages = numbered ? pageOffset - fileOffset : pageOffset;
          const pagesHasMore = pageTotal > priorPages + pages.length;
          const filesHasMore = fileTotal > fileOffset + files.length;
          return response({
            pages, files, total, page_total: pageTotal, file_total: fileTotal, scope, direct_title: directTitle,
            direct_file:resolve ? directFile : null,
            limit, page_offset: pageOffset, file_offset: fileOffset,
            pages_has_more: pagesHasMore, files_has_more: filesHasMore,
            has_more: pagesHasMore || filesHasMore
          }, 200, cors);
        } else if (createdAfter && !Number.isNaN(Date.parse(createdAfter))) {
          await ensurePagePollIndex(env.DB);
          result = await env.DB.prepare("SELECT title, created_at, updated_at FROM pages WHERE created_at > ? AND " + visibility.sql + " ORDER BY created_at DESC LIMIT 100").bind(createdAfter, ...visibility.values).all();
        } else {
          result = await env.DB.prepare("SELECT title, created_at, updated_at FROM pages WHERE " + visibility.sql + " ORDER BY updated_at DESC LIMIT 100").bind(...visibility.values).all();
        }
        return response({ pages: result.results || [] }, 200, cors);
      }
      if (url.pathname === "/api/recent" && request.method === "GET") {
        await ensureRevisionSchema(env);
        const visibility = await readableTitles(env);
        const detailed = url.searchParams.get("details") === "1";
        if (!detailed && url.searchParams.get("rail") === "1") {
          // Match the first 15 distinct titles in the latest 200 visible revisions.
          // Keep the ordinary 200-row feed intact. Only read older batches if
          // repeated edits to the same pages leave the rail short of titles.
          const changes = [];
          const seen = new Set();
          let before;
          for (const size of [24, 48, 128]) {
            const cursor = before == null ? "" : " AND id < ?";
            const values = before == null ? visibility.values : [...visibility.values, before];
            const {results} = await env.DB.prepare(
              "SELECT id, title, created_at FROM revisions WHERE " + visibility.sql + cursor +
              " ORDER BY id DESC LIMIT ?"
            ).bind(...values, size).all();
            for (const row of results) {
              if (!row.title || seen.has(row.title)) continue;
              seen.add(row.title);
              changes.push(row);
              if (changes.length === 15) break;
            }
            if (changes.length === 15 || results.length < size) break;
            before = results[results.length - 1].id;
          }
          return response({changes}, 200, cors);
        }
        if (detailed) {
          await ensurePageAliasSchema(env);
          await ensureImageSchema(env);
          const requested = url.searchParams.get("type");
          const type = ["new", "move", "restore", "edit", "delete", "acl"].includes(requested) ? requested : "all";
          const editor = (url.searchParams.get("editor") || "").trim().slice(0, 120);
          const filters = [visibility.sql];
          const args = [...visibility.values];
          if (editor) {
            filters.push("r.editor = ?");
            args.push(editor);
          }
          if (type === "acl") filters.push("r.acl_change IS NOT NULL");
          else if (type !== "all") {
            filters.push("r.acl_change IS NULL");
            if (type !== "move") filters.push(type === "delete" ? "r.is_deleted = 1" : "r.is_deleted <> 1");
            if (type === "restore") filters.push("r.summary GLOB '이전 버전 #* 복원'");
          }
          // Calculate the predecessor across all contributors. Resolve it once
          // per result, reusing the delta join to classify the unfiltered feed.
          const classify = previousDeleted => `CASE
            WHEN m.acl_change IS NOT NULL THEN 'acl'
            WHEN m.moved_from IS NOT NULL THEN 'move'
            WHEN m.is_deleted = 1 THEN 'delete'
            WHEN m.previous_id IS NULL THEN 'new'
            WHEN m.summary = '이전 버전 #' || CAST(substr(m.summary, 8) AS INTEGER) || ' 복원' THEN 'restore'
            WHEN ${previousDeleted} = 1 THEN 'new'
            ELSE 'edit' END`;
          let kindFilter = "";
          if (type === "move") kindFilter = "WHERE m.moved_from IS NOT NULL";
          if (type === "delete") kindFilter = "WHERE m.moved_from IS NULL";
          if (type === "edit" || type === "new" || type === "restore") {
            kindFilter = "WHERE " + classify("(SELECT is_deleted FROM revisions WHERE id = m.previous_id)") + " = ?";
            args.push(type);
          }
          if (type !== "all") args.push(type);
          const result = await env.DB.prepare(`
            WITH metadata AS (
              SELECT r.id, r.title, r.editor, r.created_at, r.summary, r.is_deleted, r.acl_change,
                     COALESCE((SELECT p.id FROM revisions p WHERE p.title = r.title AND p.id < r.id
                       ORDER BY p.id DESC LIMIT 1), CASE WHEN r.title LIKE '파일:%' AND
                       EXISTS (SELECT 1 FROM images WHERE filename = substr(r.title, 4)) THEN -1 END) AS previous_id,
                     ${movementSql}
                FROM revisions r
               WHERE ${filters.join(" AND ")}
            ), matches AS MATERIALIZED (
              SELECT m.* FROM metadata m ${kindFilter} ORDER BY m.id DESC LIMIT 200
            )
            SELECT m.*, ${type === "all" ? classify("prev.is_deleted") : "?"} AS change_type,
                   CASE WHEN m.moved_to IS NOT NULL THEN 0 ELSE length(r.content) - coalesce(length(prev.content), 0) END AS delta
              FROM matches m
              JOIN revisions r ON r.id = m.id
              LEFT JOIN revisions prev ON prev.id = m.previous_id
             ORDER BY m.id DESC
          `).bind(...args).all();
          return response({ changes: (result.results || []).map(withAclChange) }, 200, cors);
        }
        const result = await env.DB.prepare("SELECT id, title, editor, created_at, summary, is_deleted FROM revisions WHERE " + visibility.sql + " ORDER BY id DESC LIMIT 200").bind(...visibility.values).all();
        return response({ changes: result.results || [] }, 200, cors);
      }
      if (url.pathname === "/api/backlinks" && request.method === "GET") {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "문서 제목을 입력하세요." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        const visibility = await readableTitles(env);
        const image = await documentImage(env, title, true);
        if (image) {
          const {results:aliases} = await env.DB.prepare("SELECT alias FROM image_aliases WHERE image_id = ?").bind(image.key).all();
          const names = new Set([image.filename.toLowerCase(), image.key.toLowerCase()]);
          for (const {alias} of aliases) if (canReadPage(env, "파일:" + alias)) names.add(alias.toLowerCase());
          const rows = await env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE " + visibility.sql +
            " AND (instr(content, '[[파일:') OR instr(lower(content), '[[file:')) ORDER BY updated_at DESC")
            .bind(...visibility.values).all();
          const backlinks = [];
          for (const row of rows.results) {
            if (row.title === title) continue;
            const count = imageReferences(row.content).filter(name => typeof name === "string" && names.has(name.toLowerCase())).length;
            if (count) backlinks.push({title:row.title, updated_at:row.updated_at, count});
          }
          return response({title, backlinks}, 200, cors);
        }
        const candidate = await env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE content LIKE ? AND " + visibility.sql + " ORDER BY updated_at DESC LIMIT 1000")
          .bind("%[[" + title + "%", ...visibility.values).all();
        const backlinks = [];
        for (const page of (candidate.results || [])) {
          if (page.title === title) continue;
          let count = 0;
          const links = String(page.content || "").matchAll(/\[\[([^\]]+)\]\]/g);
          for (const link of links) {
            const target = String(link[1] || "").split("|")[0].split("#")[0].trim();
            if (target.toLocaleLowerCase() === title.toLocaleLowerCase()) count++;
          }
          if (count) backlinks.push({ title: page.title, updated_at: page.updated_at, count });
        }
        return response({ title, backlinks }, 200, cors);
      }
      if (url.pathname === "/api/categories" && request.method === "GET") {
        const visibility = await readableTitles(env);
        const canReadCategory = await categoryReader(env);
        const result = await env.DB.prepare("SELECT title, content FROM pages WHERE " + visibility.sql + " ORDER BY title COLLATE NOCASE LIMIT 10000").bind(...visibility.values).all();
        await addUploadCategories(env, result.results);
        const categories = new Map();
        for (const page of (result.results || [])) {
          const isCategoryPage = pageNamespace(page.title) === "분류";
          const seen = new Set();
          const names = extractNamuCategoryNames(page.content);
          if (page.uploadCategory) names.push(page.uploadCategory);
          for (const name of names) {
            const key = name.toLocaleLowerCase();
            if (seen.has(key) || !canReadCategory(name)) continue;
            seen.add(key);
            const item = categories.get(key) || { name, count: 0, subcategoryCount: 0 };
            if (isCategoryPage) item.subcategoryCount++;
            else if (page.title !== "대문") item.count++;
            categories.set(key, item);
          }
        }
        const values = [...categories.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
        return response({ categories: values, total: values.length }, 200, cors);
      }
      if (url.pathname === "/api/category" && request.method === "GET") {
        const name = String(url.searchParams.get("name") || "").trim().replace(/^(?:분류|category):/i, "").slice(0, 120);
        if (!name) return response({ error: "분류 이름을 입력하세요." }, 400, cors);
        const canReadCategory = await categoryReader(env);
        if (!canReadCategory(name)) return readDenied(cors);
        const visibility = await readableTitles(env);
        const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "100", 10) || 100));
        const offset = Math.min(1000000, Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0));
        // Substring matching narrows the candidates, but literal examples and
        // malformed markup must not affect membership, totals or pagination.
        const [categoryPage, candidates] = await Promise.all([
          env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE title = ? COLLATE NOCASE OR title = ? COLLATE NOCASE LIMIT 1")
            .bind("분류:" + name, "category:" + name).first(),
          env.DB.prepare("SELECT title, updated_at, content FROM pages WHERE title <> '대문' AND " + visibility.sql +
            " AND instr(lower(content), lower(?)) > 0 ORDER BY title COLLATE NOCASE ASC")
            .bind(...visibility.values, name).all()
        ]);
        if (!canReadPage(env, categoryPage?.title)) return readDenied(cors);
        const source = String(categoryPage?.content || "");
        const parentCategories = extractNamuCategoryNames(source).filter(canReadCategory);
        const description = source.replace(/^\s*\[\[(?:분류|category):[^\]]+\]\]\s*$/gim, "").trim();
        const childItems = [], pages = [];
        const key = name.toLocaleLowerCase();
        let total = 0;
        await addUploadCategories(env, candidates.results, name);
        for (const {title, updated_at, content, uploadCategory} of candidates.results || []) {
          if (!uploadCategory && !extractNamuCategoryNames(content).some(category => category.toLocaleLowerCase() === key)) continue;
          if (pageNamespace(title) === "분류") {
            if (childItems.length < 1000) childItems.push({title, name:title.slice(title.indexOf(":") + 1), updated_at});
          } else if (total++ >= offset && pages.length < limit) pages.push({title, updated_at});
        }
        return response({
          name,
          description,
          categoryUpdatedAt: categoryPage?.updated_at || "",
          parentCategories,
          subcategories: childItems,
          pages,
          total,
          limit,
          offset
        }, 200, cors);
      }
      if (url.pathname === "/api/render" && ["GET", "HEAD"].includes(request.method)) {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "문서 제목을 입력하세요." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors, request.method);
        const cached = !env.acl?.restricted && namuPageResponseCache.get(title);
        const hit = cached && cached.expiresAt > Date.now();
        let value = hit ? cached.value : null;
        if (!hit) {
          if (await authRateLimited(request, env, "document-render", 180, 60 * 1000)) {
            return response({ error: "문서 렌더링 요청이 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
          }
          const generation = namuPageGeneration;
          const page = await findWikiPage(env, title);
          if (!canReadPage(env, page?.title)) return readDenied(cors, request.method);
          if (!page) {
            value = { page: null, deleted: await wasPageDeleted(env, title), html: "", engine: "namumark-worker" };
          } else {
            const linkColors = await getPageLinkColors(env, page.title);
            const content = String(page.content || "");
            value = {
              page: { ...page, content: content.length > 6000 ? "" : content, contentLength: content.length },
              deleted: false,
              ...await renderApiDocument(env, page.title, content, linkColors)
            };
          }
          // A deletion or other mutation during rendering invalidates the in-flight result.
          if (!env.acl?.restricted && generation === namuPageGeneration) {
            namuPageResponseCache.set(title, { value, expiresAt: Date.now() + 60 * 1000 });
            if (namuPageResponseCache.size > 200) namuPageResponseCache.delete(namuPageResponseCache.keys().next().value);
          }
        }
        if (!canReadPage(env, value.page?.title)) return readDenied(cors, request.method);
        if (request.method === "HEAD") return new Response(null, {headers: {...cors, "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8"}});
        value = await viewerDocument(request, env, title, value);
        return response(value, 200, { ...cors, "X-AonWiki-Render": value.engine, "X-AonWiki-Cache": hit ? "HIT" : "MISS" });
      }
      if (url.pathname === "/api/render" && request.method === "POST") {
        if (await authRateLimited(request, env, "namumark-preview", 240, 60 * 1000)) {
          return response({ error: "미리보기 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        }
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title || "미리보기") || "미리보기";
        if (!canReadPage(env, title)) return readDenied(cors);
        const content = String(body.content || "");
        if (content.length > 200000) return response({ error: "미리보기 문서는 200,000자 이하만 지원합니다." }, 413, cors);
        const previewUser = await currentUser(request, env);
        let linkColors = {};
        if (previewUser?.isAdmin) {
          const extractedColors = extractAdminLinkColors(content);
          if (extractedColors.errors.length) return response({ error: extractedColors.errors[0] }, 400, cors);
          linkColors = extractedColors.colors;
        } else {
          const existingPage = await findWikiPage(env, title);
          if (!canReadPage(env, existingPage?.title)) return readDenied(cors);
          if (existingPage) linkColors = await getPageLinkColors(env, existingPage.title);
        }
        const rendered = await renderApiDocument(env, title, content, linkColors);
        return response({ ...rendered, title }, 200, { ...cors, "X-AonWiki-Render": rendered.engine });
      }
      if (url.pathname === "/api/page" && request.method === "GET") {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "문서 제목을 입력하세요." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors);
        const page = await findWikiPage(env, title);
        if (!canReadPage(env, page?.title)) return readDenied(cors);
        if (page && url.searchParams.get("revision") === "1") {
          await ensureRevisionSchema(env);
          const latest = await env.DB.prepare(`SELECT id, created_at,
            (SELECT COUNT(*) FROM revisions WHERE title = ?1) AS rev_no,
            acl_change IS NOT NULL AND is_deleted = 0 AND
            content = (SELECT content FROM pages WHERE title = ?1 AND updated_at = ?2) AS same_acl_text
            FROM revisions WHERE title = ?1 ORDER BY id DESC LIMIT 1`).bind(page.title, page.updated_at).first();
          if (latest && (latest.created_at === page.updated_at || latest.same_acl_text)) {
            page.revisionId = latest.id;
            page.revisionNumber = latest.rev_no;
          }
        }
        const deleted = !page && await wasPageDeleted(env, title);
        const data = await viewerDocument(request, env, title, {page, deleted});
        if (data.image && url.searchParams.get("revision") === "1") {
          // This is a viewer-specific hint, never part of shared /render caches.
          // The actual rename rechecks the owner and both titles in PATCH /file.
          const user = await currentUser(request, env);
          const sourceTitle = "파일:" + data.image.filename;
          data.canRenameImage = Boolean(user && (user.isAdmin ||
            await env.DB.prepare("SELECT 1 FROM images WHERE id = ? AND owner = ? COLLATE BINARY")
              .bind(data.image.key, user.username).first()) &&
            await canMoveFileTitle(env, user, sourceTitle) && !await activeBlock(request, env, user));
          if (data.page?.revisionNumber) data.page.revisionNumber++;
          else if (!page) {
            // Moves can precede the very first description edit.
            const latest = await env.DB.prepare(`SELECT COALESCE(MAX(id), -1) AS revisionId,
              COUNT(*) + 1 AS revisionNumber FROM revisions WHERE title = ?`)
              .bind("파일:" + data.image.filename).first();
            Object.assign(data, latest);
          }
        }
        return response(data, 200, cors);
      }
      if (url.pathname === "/api/history" && request.method === "GET") {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "문서 제목을 입력하세요." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        await ensureRevisionReadSchema(env);
        await ensurePageAliasSchema(env);
        const params = url.searchParams;
        const number = (key, fallback = 0) => {
          const value = Number(params.get(key));
          return Number.isSafeInteger(value) && value > 0 ? value : fallback;
        };
        const withSource = params.get("include") === "content";
        let limit = Math.min(withSource ? 10 : 50, number("limit", 50));
        const image = await documentImage(env, title, true);
        const linking = params.has("uuid") || params.has("olduuid");
        const target = linking ? await resolveHistoryLink(env.DB, title, image, params) : null;
        if (linking && !target) return response({error:"해당 문서의 리비전을 찾을 수 없습니다."}, 404, cors);
        const rev = target?.id ?? (image && params.get("rev") === "-1" ? -1 : number("rev"));
        const byNumber = !rev && params.has("number");
        const anchor = byNumber ? number("number") : rev;
        const anchorColumn = byNumber ? "rev_no" : "id";
        // Blame walks backwards with before = id - 1. An edit at global
        // ID 1 must be followed by the upload, not restart at the latest edit.
        const cursor = params.get("before");
        const before = image && /^-?\d+$/.test(cursor) && Number.isSafeInteger(Number(cursor))
          ? Number(cursor) : number("before", Number.MAX_SAFE_INTEGER);
        // Ascending row numbers stay stable when 'before' excludes newer IDs.
        // Filter title changes and paginate only after numbering the full prefix.
        const historySql = `
          WITH events AS (
            SELECT id, title, acl_change, created_at FROM revisions WHERE title = ? AND id <= ?
            ${image ? "UNION ALL SELECT -1, ?1, NULL, NULL WHERE ?2 >= -1" : ""}
          ), sequence AS (
            SELECT r.id, r.acl_change IS NOT NULL AS is_acl, ROW_NUMBER() OVER (ORDER BY r.id) AS rev_no,
                   LAG(r.id) OVER (ORDER BY r.id) AS previous_id,
                   ${movementSql}
            FROM events r
          ), filtered AS (
            SELECT * FROM sequence WHERE ?3 = 0 OR (?3 = 1 AND (previous_id IS NULL OR moved_from IS NOT NULL)) OR (?3 = 2 AND is_acl)
          )`;
        const args = [title, before, params.get("type") === "title" ? 1 : params.get("type") === "acl" ? 2 : 0];
        const counts = await env.DB.prepare(historySql + `
          SELECT count(*) AS total, count(CASE WHEN ${anchorColumn} > ? THEN 1 END) AS newer,
                 count(CASE WHEN ${anchorColumn} = ? THEN 1 END) AS found FROM filtered
        `).bind(...args, anchor, anchor).first();
        const total = counts.total;
        const revMissing = Boolean((rev || byNumber) && !counts.found);
        // Legacy rev links select a whole page. A document number starts at
        // that exact row and can be followed by any explicit offset.
        let requested = number("offset");
        if (revMissing) requested = 0;
        else if (byNumber && params.get("until") === "1") {
          limit = Math.min(limit, counts.newer + 1);
          requested = counts.newer + 1 - limit;
        } else if (byNumber) requested = counts.newer;
        else if (rev) requested = Math.floor(counts.newer / limit) * limit;
        const offset = requested < total ? requested : Math.max(0, Math.ceil(total / limit) - 1) * limit;
        const result = await env.DB.prepare(historySql + `
          SELECT f.id, r.title, r.editor, r.created_at, r.summary, r.is_deleted, f.previous_id, f.moved_from, f.moved_to,
                 f.rev_no, ${revisionMetadataSql},
                 CASE WHEN f.moved_to IS NOT NULL THEN 0 ELSE length(r.content) - coalesce(length(prev.content), 0) END AS delta
                 ${withSource ? ", r.content" : ""}
          FROM (SELECT * FROM filtered ORDER BY id DESC LIMIT ? OFFSET ?) f
          LEFT JOIN revisions r ON r.id = f.id
          LEFT JOIN revisions prev ON prev.id = f.previous_id ORDER BY f.id DESC
        `).bind(...args, limit, offset).all();
        const viewer = await currentUser(request, env);
        const canEdit = !(await checkPageEditPermission(env, viewer || anonymousEditorIdentity(request), title));
        const canRestore = Boolean(viewer) && canEdit && !(await activeBlock(request, env, viewer));
        const deleted = await wasPageDeleted(env, title);
        const upload = image ? {created_at:image.created_at, summary:image.summary, key:image.key} : null;
        const revisions = [];
        for (const row of result.results || []) {
          if (image && row.id === -1) revisions.push(await uploadRevision(env, title, image, withSource));
          else revisions.push(withAuthorRole(image ? fileRevisionNumbers(row) : row));
        }
        await Promise.all(revisions.map(async item => {
          item.uuid = await revisionUuid(item.id, image);
          item.previous_uuid = await revisionUuid(item.previous_id, image);
        }));
        const selection = {};
        if (target) {
          const item = revisions.find(row => row.id === target.id);
          if (!item) return response({error:"해당 문서의 리비전을 찾을 수 없습니다."}, 404, cors);
          selection.selected = {id:item.id, uuid:item.uuid, previous_id:item.previous_id, previous_uuid:item.previous_uuid};
          selection.older = target.older;
        }
        return response({ revisions, ...selection, ...(upload ? {upload} : {}),
          deleted, canEdit, canRestore, total, offset, revMissing }, 200, cors);
      }
      if (url.pathname === "/api/revision" && request.method === "GET") {
        const id = Number(url.searchParams.get("id"));
        const title = cleanTitle(url.searchParams.get("title"));
        if (!Number.isSafeInteger(id) || (id < 1 && id !== -1)) return response({ error: "올바른 버전 ID가 아닙니다." }, 400, cors);
        if (!title) return response({ error: "문서 제목을 지정해야 합니다." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        await ensureRevisionReadSchema(env);
        const image = await documentImage(env, title, true);
        if (id === -1) {
          if (!image) return response({ error:"해당 문서에 속한 업로드 기록을 찾을 수 없습니다." }, 404, cors);
          return response({revision:{...await uploadRevision(env, title, image, true), uuid:image.key, image}}, 200, cors);
        }
        await ensurePageAliasSchema(env);
        const revision = await env.DB.prepare(`
          SELECT r.id, r.title, r.content, r.editor, r.created_at, r.summary, r.is_deleted,
                 (SELECT count(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no,
                 ${movementSql}, ${revisionMetadataSql}
          FROM revisions r WHERE r.id = ? AND r.title = ?
        `).bind(id, title).first();
        if (!revision) return response({ error: "해당 문서에 속한 버전을 찾을 수 없습니다." }, 404, cors);
        const value = withAuthorRole(revision);
        value.uuid = await revisionUuid(id);
        if (image) {
          value.rev_no++;
          value.image = image;
        }
        return response({revision:image ? fileRevisionNumbers(value) : value}, 200, cors);
      }
      if (url.pathname === "/api/revision/restore" && request.method === "POST") {
        const user = contributor;
        if (!user) return response({ error: "버전을 복원하려면 로그인하세요." }, 401, cors);
        if (await authRateLimited(request, env, "revision-restore", 20, 60 * 1000)) return response({ error: "복원 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        const body = await readJsonBody(request), id = Number(body.id), title = cleanTitle(body.title);
        if (!title || !Number.isSafeInteger(id) || (id < 1 && id !== -1)) return response({ error: "문서 제목 또는 버전 번호가 올바르지 않습니다." }, 400, cors);
        await ensureRevisionSchema(env);
        const db = env.DB;
        if (id === -1) {
          if (title !== body.title) return response({error:"파일 문서 이름을 확인하세요."}, 400, cors);
          if (!await canReadRelatedPage(env, title)) return readDenied(cors);
          const denied = await checkPageEditPermission(env, user, title);
          if (denied) return response({error:denied.error}, denied.status, cors);
          const image = await documentImage(env, title, true);
          if (!image) return response({error:"해당 문서에 속한 업로드 기록을 찾을 수 없습니다."}, 404, cors);
          const now = new Date().toISOString();
          // Verify the same image still has this name within the transaction.
          // An upload restore only resets the editable description, never the file.
          const [, restored] = await db.batch([
            preserveLiveRevision(db, title, "버전 복원 직전 자동 보존", image),
            db.prepare(`UPDATE pages SET content = '', updated_at = ?
              WHERE title = ? AND content <> ''
                AND EXISTS (SELECT 1 FROM images WHERE id = ? AND '파일:' || filename = pages.title)`)
              .bind(now, title, image.key),
            recordPageChange(db, title, now, user.username, "이전 버전 #-1 복원")
          ]);
          if (!restored.meta.changes) return response({error:"이미 파일을 올렸을 때와 같이 설명이 비어 있거나 파일이 이동되었습니다."}, 409, cors);
          invalidateNamuServerIndexes();
          await clearPersistentNamuRenderCache(env);
          return response({ok:true, title, restored_revision:id, updated_at:now}, 200, cors);
        }
        const revision = await db.prepare("SELECT is_deleted FROM revisions WHERE id = ? AND title = ?").bind(id, title).first();
        if (!revision) return response({ error: "해당 문서에 속한 버전을 찾을 수 없습니다." }, 404, cors);
        if (revision.is_deleted) return response({ error: "삭제 기록은 복원할 수 없습니다. 삭제 전 버전을 선택하세요." }, 400, cors);
        const editPermission = await checkPageEditPermission(env, user, title);
        if (editPermission) return response({ error: editPermission.error }, editPermission.status, cors);
        const now = new Date().toISOString();
        // Re-read the source in the transaction. A concurrently renamed page
        // must not be recreated under its old title from an outdated response.
        const [, restored] = await db.batch([
          preserveLiveRevision(db, title, "버전 복원 직전 자동 보존"),
          db.prepare(`INSERT INTO pages (title, content, created_at, updated_at)
            SELECT title, content, ?, ? FROM revisions WHERE id = ? AND title = ? AND is_deleted = 0
            ON CONFLICT(title) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`)
            .bind(now, now, id, title),
          db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
            SELECT title, content, ?, ?, ? FROM revisions WHERE id = ? AND title = ? AND is_deleted = 0`)
            .bind(user.username, now, "이전 버전 #" + id + " 복원", id, title)
        ]);
        if (!restored.meta.changes) return response({ error: "문서가 이동되었습니다. 새로고침 후 다시 시도하세요." }, 409, cors);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, title, restored_revision: id, updated_at: now }, 200, cors);
      }
      if (url.pathname === "/api/page" && request.method === "PUT") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-page-edit", 20, 10 * 60 * 1000)) {
          return response({ error: "비로그인 편집 요청이 너무 많습니다. 10분 뒤 다시 시도하세요." }, 429, cors);
        }
        const body = await readJsonBody(request);
        if (body.consent !== true) return response({ error: "문서 공개 및 편집 기록에 관한 동의가 필요합니다." }, 400, cors);
        const title = cleanTitle(body.title);
        const originalTitle = body.createOnly ? "" : cleanTitle(body.originalTitle || "");
        const content = String(body.content || "");
        if (!title) return response({ error: "문서 제목을 입력하세요." }, 400, cors);
        if (originalTitle && originalTitle !== title &&
            (await documentImage(env, originalTitle, true) || await documentImage(env, title))) {
          return response({ error: "파일 문서의 이름은 파일 관리에서 변경하세요." }, 409, cors);
        }
        if (/^(?:파일|file):/i.test(title)) {
          const image = await documentImage(env, title);
          if (image && title !== "파일:" + image.filename && !await env.DB.prepare("SELECT 1 FROM pages WHERE title = ?").bind(title).first()) {
            return response({error:"파일 이름이 바뀌었습니다. 현재 파일 문서를 다시 열어 주세요."}, 409, cors);
          }
        }
        if (user.isAnonymous && originalTitle && originalTitle !== title) {
          return response({ error: "비로그인 편집에서는 문서 제목을 변경할 수 없습니다." }, 403, cors);
        }
        if (originalTitle && originalTitle !== title && (originalTitle === FRONT_PAGE || title === FRONT_PAGE)) {
          return response({ error: "대문은 이동할 수 없습니다." }, 400, cors);
        }
        if (originalTitle && originalTitle !== title && (originalTitle === LICENSE_PAGE || title === LICENSE_PAGE)) {
          return response({ error: "라이선스 문서는 이동할 수 없습니다." }, 400, cors);
        }
        // A create request must always honor the destination's title protection,
        // including after deletion, regardless of the supplied originalTitle.
        const editPermission = await checkPageEditPermission(env, user, title, originalTitle || title);
        if (editPermission) return response({ error: editPermission.error }, editPermission.status, cors);
        if (content.length > 200000) return response({ error: "문서는 200,000자 이하로 작성해 주세요." }, 413, cors);
        const now = new Date().toISOString();
        const summary = String(body.summary || "").trim().slice(0, 200);
        const extractedLinkColors = extractAdminLinkColors(content);
        if (user.isAdmin && extractedLinkColors.errors.length) return response({ error: extractedLinkColors.errors[0] }, 400, cors);
        await ensureRevisionSchema(env);

        const db = env.DB;
        const writes = [];
        if (body.createOnly) {
          writes.push(db.prepare("INSERT OR IGNORE INTO pages (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)")
            .bind(title, content, now, now));
        } else if (originalTitle && originalTitle !== title) {
          await ensurePageAliasSchema(env);
          await ensurePageLinkColorsSchema(env);
          await ensureOfficialDocumentSchema(env);
          if (env.acl?.restricted && !user.isAdmin && !env.acl.publicRead(originalTitle) &&
              pageNamespace(originalTitle) !== pageNamespace(title)) {
            return response({error:"읽기 제한 문서를 다른 이름공간으로 이동하려면 관리자 권한이 필요합니다."}, 403, cors);
          }
          env.acl?.requirePermission(originalTitle, "move");
          env.acl?.requirePermission(title, "move");
          const targetPermission = await checkPageEditPermission(env, user, title);
          if (targetPermission) return response({ error: targetPermission.error }, targetPermission.status, cors);
          const occupied = await env.DB.prepare("SELECT title FROM pages WHERE title = ? COLLATE NOCASE").bind(title).first();
          if (occupied) return response({ error: "변경할 제목이 이미 사용 중입니다." }, 409, cors);
          await ensureStars(db);
          const history = await env.DB.prepare(`SELECT 1 FROM revisions WHERE title = ?
            UNION ALL SELECT 1 FROM page_stars WHERE title = ? LIMIT 1`).bind(title, title).first();
          if (history) return response({ error: "삭제된 문서의 역사가 남아 있는 제목으로 이동할 수 없습니다." }, 409, cors);
          const targetAcl = await db.prepare(`SELECT 1 FROM wiki_acl, json_each(wiki_acl.rules) AS rule
            WHERE scope = 'document' AND target = ? AND coalesce(json_extract(rule.value, '$.expiresAt'), '9999') > ? LIMIT 1`)
            .bind(title, now).first();
          if (targetAcl) return response({error:"이동할 제목에 별도 문서 ACL이 설정되어 있습니다."}, 409, cors);
          await Promise.all([ensureDiscussionSchema(env), ensureEditRequestSchema(env)]);
          const aliasCollision = await env.DB.prepare("SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE").bind(title).first();
          if (aliasCollision && aliasCollision.title !== originalTitle) {
            return response({ error: "변경할 제목이 다른 문서의 이전 제목으로 사용 중입니다." }, 409, cors);
          }

          // Do not merge stars from distinct deleted and live documents. Move
          // subscriptions only when the preceding page update actually ran.
          writes.push(db.prepare(`UPDATE pages SET title = ?, content = ?, updated_at = ?
            WHERE title = ? AND NOT EXISTS (SELECT 1 FROM revisions WHERE title = ?)
              AND NOT EXISTS (SELECT 1 FROM page_stars WHERE title = ?)`)
            .bind(title, content, now, originalTitle, title, title));
          writes.push(db.prepare("UPDATE page_stars SET title = ? WHERE title = ? AND changes() = 1")
            .bind(title, originalTitle));
          for (const table of ["revisions", "page_aliases", "page_link_colors", "page_protections", "official_documents"]) {
            writes.push(db.prepare(`UPDATE ${table} SET title = ? WHERE title = ?
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`)
              .bind(title, originalTitle, title, now));
          }
          writes.push(
            db.prepare(`DELETE FROM wiki_acl WHERE scope = 'document' AND target = ?
              AND NOT EXISTS (SELECT 1 FROM json_each(wiki_acl.rules) AS rule WHERE coalesce(json_extract(rule.value, '$.expiresAt'), '9999') > ?)
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`).bind(title, now, title, now),
            db.prepare("UPDATE wiki_acl_events SET target = ? WHERE scope = 'document' AND target = ? AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)").bind(title, originalTitle, title, now),
            db.prepare("UPDATE wiki_acl SET target = ? WHERE scope = 'document' AND target = ? AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)").bind(title, originalTitle, title, now)
          );
          for (const table of ["discussions", "edit_requests"]) {
            writes.push(db.prepare(`UPDATE ${table} SET page_title = ? WHERE page_title = ?
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`).bind(title, originalTitle, title, now));
          }
          writes.push(db.prepare(`INSERT INTO page_aliases (alias, title, created_at)
            SELECT ?, title, updated_at FROM pages WHERE title = ? AND updated_at = ?
            ON CONFLICT(alias) DO UPDATE SET title = excluded.title, created_at = excluded.created_at`)
            .bind(originalTitle, title, now));
        } else {
          writes.push(db.prepare("UPDATE pages SET content = ?, updated_at = ? WHERE title = ?")
            .bind(content, now, title));
        }

        const humanIndex = writes.length;
        writes.push(recordPageChange(db, title, now, user.username, summary));
        const { saved, updated_at, spellingBot } = await saveWithSpelling(
          db, writes, humanIndex, title, content, now, body.createOnly ? null : originalTitle || title
        );
        if (!saved) {
          if (body.createOnly) return response({ error: "같은 제목의 문서가 이미 있습니다." }, 409, cors);
          return response({ error: "수정할 문서를 찾을 수 없습니다. 새로고침 후 다시 시도하세요." }, 404, cors);
        }
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        if (user.isAdmin) await savePageLinkColors(env, title, extractedLinkColors, user.username);
        return response({ ok: true, title, previous_title: originalTitle && originalTitle !== title ? originalTitle : null, updated_at, spellingBot }, 200, cors);
      }
      if (url.pathname === "/api/edit-request" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-edit-request", 8, 10 * 60 * 1000)) {
          return response({ error: "비로그인 편집 요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, cors);
        }
        const body = await readJsonBody(request);
        if (body.consent !== true) return response({ error: "편집 요청 및 기록에 관한 동의가 필요합니다." }, 400, cors);
        const title = cleanTitle(body.title);
        const content = String(body.content || "");
        const summary = String(body.summary || "").trim().slice(0, 200);
        if (!title) return response({ error: "편집 요청 대상 문서를 지정하세요." }, 400, cors);
        const denied = await checkRelatedWrite(env, title, "edit_request", cors);
        if (denied) return denied;
        if (content.length > 200000) return response({ error: "제안 문서는 200,000자 이하로 작성해 주세요." }, 413, cors);
        if (!content.trim()) return response({ error: "제안할 문서 내용을 입력하세요." }, 400, cors);
        const page = await env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE title = ?").bind(title).first();
        if (!page) return response({ error: "편집 요청 대상 문서를 찾을 수 없습니다." }, 404, cors);
        // A request is also allowed on an editable document. Publishing it still requires review.
        if (body.baseUpdatedAt && body.baseUpdatedAt !== page.updated_at) {
          return response({ error: "작성하는 동안 문서가 변경되었습니다. 최신 판을 확인해 주세요." }, 409, cors);
        }
        if (page.content === content) return response({error: "변경된 내용이 없습니다."}, 400, cors);
        await ensureEditRequestSchema(env);
        const now = new Date().toISOString();
        // A shared IP address is not proof of ownership. Send a per-request secret only once.
        const key = user.isAnonymous ? crypto.randomUUID() : null;
        const ownerHash = key ? await sha256(key) : "account";
        const result = await env.DB.prepare(`INSERT INTO edit_requests
          (page_title, requester, proposed_content, summary, base_updated_at, status, created_at,
           base_content, delta, owner_hash, published)
          SELECT title, ?, ?, ?, updated_at, 'pending', ?, content, ?, ?, ? FROM pages
          WHERE title = ? AND updated_at = ?`)
          .bind(user.username, content, summary, now, content.length - page.content.length, ownerHash,
            Number(body.publish === true), title, page.updated_at).run();
        if (!result.meta.changes) return response({error: "문서가 변경되었습니다. 최신 판을 확인해 주세요."}, 409, cors);
        return response({ok: true, id: Number(result.meta.last_row_id), title, created_at: now, key}, 201, cors);
      }
      if (url.pathname === "/api/edit-requests" && request.method === "GET") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "편집 요청을 확인하려면 위키 관리자 권한이 필요합니다." }, 403, cors);
        await ensureEditRequestSchema(env);
        const title = cleanTitle(url.searchParams.get("title"));
        const rows = await env.DB.prepare(
          "SELECT id, page_title, requester, proposed_content, summary, base_updated_at, created_at FROM edit_requests WHERE status = 'pending' AND (? = '' OR page_title = ?) ORDER BY created_at ASC, id ASC LIMIT 100"
        ).bind(title, title).all();
        return response({ requests: rows.results || [] }, 200, cors);
      }
      if (url.pathname === "/api/edit-request" && request.method === "PATCH") {
        const user = contributor;
        await ensureEditRequestSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const action = String(body.action || "");
        if (!Number.isSafeInteger(id) || id < 1 || !["accept", "reject", "reopen", "edit"].includes(action)) {
          return response({ error: "올바른 편집 요청 처리 값이 아닙니다." }, 400, cors);
        }
        const editRequest = await env.DB.prepare("SELECT * FROM edit_requests WHERE id = ?").bind(id).first();
        if (editRequest) {
          const denied = await checkRelatedWrite(env, editRequest.page_title, action === "accept" ? "edit" : "edit_request", cors);
          if (denied) return denied;
        }
        const owner = editRequest && await ownsEditRequest(request, user, editRequest);
        if ((!user?.isAdmin && !owner) || (action === "accept" && !user?.isAdmin) ||
            (action === "edit" && !owner) ||
            (action === "reopen" && !user?.isAdmin && editRequest.reviewed_by !== editRequest.requester)) {
          return response({error: "이 편집 요청을 처리할 권한이 없습니다."}, 403, cors);
        }
        if (!editRequest || editRequest.status !== (action === "reopen" ? "rejected" : "pending")) {
          return response({ error: "처리할 수 있는 편집 요청을 찾을 수 없습니다." }, 404, cors);
        }
        const now = new Date().toISOString();
        const conflict = () => response({error: "편집 요청이 변경되었습니다. 새로고침한 뒤 다시 확인해 주세요."}, 409, cors);
        const version = editRequest.version;
        if (body.version != null && body.version !== version) return conflict();
        if (action === "reject") {
          const reason = String(body.reason || "").trim().slice(0, 500);
          const rejected = await env.DB.prepare(`UPDATE edit_requests SET status = 'rejected', reviewed_by = ?,
            reviewed_at = ?, close_reason = ?, version = version + 1 WHERE id = ? AND status = 'pending' AND version = ?`)
            .bind(user?.isAdmin ? user.username : editRequest.requester, now, reason, id, version).run();
          if (!rejected.meta.changes) return conflict();
          return response({ ok: true, id, status: "rejected" }, 200, cors);
        }
        if (action === "reopen") {
          const reopened = await env.DB.prepare(`UPDATE edit_requests SET status = 'pending', reviewed_by = '',
            reviewed_at = '', close_reason = '', version = version + 1 WHERE id = ? AND status = 'rejected' AND version = ?`)
            .bind(id, version).run();
          if (!reopened.meta.changes) return conflict();
          return response({ok: true, id, status: "pending"}, 200, cors);
        }
        if (action === "edit") {
          if (body.consent !== true) return response({error: "기여 조건에 동의해 주세요."}, 400, cors);
          const content = String(body.content || "");
          const summary = String(body.summary || "").trim().slice(0, 200);
          if (!content.trim() || content.length > 200000) {
            return response({error: "기준 판과 다른 내용을 1~200,000자로 입력해 주세요."}, 400, cors);
          }
          const page = await env.DB.prepare("SELECT content, updated_at FROM pages WHERE title = ?").bind(editRequest.page_title).first();
          if (!page || page.updated_at !== (body.baseUpdatedAt || editRequest.base_updated_at)) return conflict();
          if (content === page.content) return response({error: "변경된 내용이 없습니다."}, 400, cors);
          const updated = await env.DB.prepare(`UPDATE edit_requests SET proposed_content = ?, summary = ?,
            edited_at = ?, delta = ?, base_content = ?, base_updated_at = ?, version = version + 1
            WHERE id = ? AND status = 'pending' AND version = ?
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`)
            .bind(content, summary, now, content.length - page.content.length, page.content, page.updated_at, id,
              version, editRequest.page_title, page.updated_at).run();
          if (!updated.meta.changes) return conflict();
          return response({ok: true, id, status: "pending"}, 200, cors);
        }
        const page = await env.DB.prepare("SELECT title, updated_at FROM pages WHERE title = ?").bind(editRequest.page_title).first();
        if (!page) return response({ error: "요청 대상 문서가 삭제되어 승인할 수 없습니다." }, 404, cors);
        if (String(page.updated_at || "") !== String(editRequest.base_updated_at || "")) {
          return response({ error: "요청을 제출한 뒤 문서가 변경되었습니다. 최신 문서 기준으로 편집 요청을 다시 제출해야 합니다." }, 409, cors);
        }
        await ensureRevisionSchema(env);
        const { saved, updated_at, spellingBot } = await saveWithSpelling(env.DB, [
          env.DB.prepare(`UPDATE pages SET content = ?, updated_at = ? WHERE title = ? AND updated_at = ?
            AND EXISTS (SELECT 1 FROM edit_requests WHERE id = ? AND status = 'pending' AND version = ?)`)
            .bind(editRequest.proposed_content, now, page.title, page.updated_at, id, version),
          recordPageChange(env.DB, page.title, now, user.username, "편집 요청 #" + id + " 승인: " + String(editRequest.summary || "").slice(0, 150)),
          env.DB.prepare(`UPDATE edit_requests SET status = 'accepted', reviewed_by = ?, reviewed_at = ?, version = version + 1 WHERE id = ?
            AND status = 'pending' AND changes() = 1 AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`)
            .bind(user.username, now, id, page.title, now)
        ], 1, page.title, editRequest.proposed_content, now, page.title);
        if (!saved) return response({ error: "승인 중 문서가 변경되었습니다." }, 409, cors);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, id, title: editRequest.page_title, status: "accepted", updated_at, spellingBot }, 200, cors);
      }
      if (url.pathname === "/api/upload" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        const uploadLimit = user.isAnonymous ? 5 : 20;
        if (await authRateLimited(request, env, "image-upload", uploadLimit, 10 * 60 * 1000)) {
          return response({ error: user.isAnonymous
            ? "비로그인 이미지 업로드는 10분에 5회까지 가능합니다."
            : "이미지 업로드 요청이 많습니다. 10분 뒤 다시 시도하세요." }, 429, cors);
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!file || typeof file.arrayBuffer !== "function") return response({ error: "이미지 파일을 선택하세요." }, 400, cors);
        const allowedTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
        if (!allowedTypes.includes(file.type)) return response({ error: "PNG, JPG, GIF, WebP, SVG 파일만 지원합니다." }, 415, cors);
        if (file.size < 1 || file.size > 1 * 1024 * 1024) return response({ error: "이미지 파일은 1MB 이하만 지원합니다." }, 413, cors);
        const metadata = uploadMetadata(form);
        await ensureImageSchema(env);
        let bytes;
        if (file.type === "image/svg+xml") {
          try {
            const svg = validateSvgUpload(await file.text());
            bytes = new TextEncoder().encode(svg);
          } catch (error) {
            return response({ error: error.message || "SVG 파일을 확인할 수 없습니다." }, 400, cors);
          }
        } else {
          bytes = new Uint8Array(await file.arrayBuffer());
          if (bytes.byteLength !== file.size || !hasValidRasterImageSignature(bytes, file.type)) {
            return response({ error: "파일 내용과 이미지 형식이 일치하지 않습니다." }, 415, cors);
          }
        }
        let binary = "";
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        const encoded = btoa(binary);
        const usage = await env.DB.prepare(
          "SELECT COALESCE(SUM(length(data_base64)), 0) AS bytes FROM images WHERE owner = ?"
        ).bind(user.username).first();
        const ownerLimit = user.isAnonymous ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
        if (Number(usage?.bytes || 0) + encoded.length > ownerLimit) {
          return response({ error: user.isAnonymous
            ? "비로그인 업로드 누적 용량은 5MB까지 가능합니다."
            : "계정별 이미지 저장 용량은 50MB까지 가능합니다." }, 413, cors);
        }
        const key = crypto.randomUUID();
        const requestedName = cleanImageName(form.get("filename") || file.name || "image", file.type);
        const dot = requestedName.lastIndexOf(".");
        const base = requestedName.slice(0, dot), extension = requestedName.slice(dot);
        await ensurePageAliasSchema(env);
        let storedFilename = requestedName;
        let suffix = 2;
        while (await env.DB.prepare(`SELECT 1 FROM images WHERE filename = ?1 COLLATE NOCASE
          UNION ALL SELECT 1 FROM image_aliases WHERE alias = ?1 COLLATE NOCASE
          UNION ALL SELECT 1 FROM page_aliases WHERE alias = ?2 COLLATE NOCASE
          UNION ALL SELECT 1 FROM pages WHERE title = ?2 COLLATE NOCASE LIMIT 1`)
          .bind(storedFilename, "파일:" + storedFilename).first()) {
          storedFilename = base + " (" + suffix++ + ")" + extension;
        }
        const now = new Date().toISOString();
        await env.DB.batch([
          env.DB.prepare("INSERT INTO images (id, content_type, data_base64, filename, created_at, owner) VALUES (?, ?, ?, ?, ?, ?)")
            .bind(key, file.type, encoded, storedFilename, now, user.username),
          env.DB.prepare("INSERT INTO image_metadata (image_id, source, license, category, summary) VALUES (?, ?, ?, ?, ?)")
            .bind(key, metadata.source, metadata.license, metadata.category, metadata.summary)
        ]);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, key, filename: storedFilename, url: new URL("/media/" + key, url.origin).href }, 201, cors);
      }
      if (url.pathname === "/api/file" && request.method === "GET") {
        await ensureImageSchema(env);
        const name = String(url.searchParams.get("name") || "").normalize("NFC").trim()
          .replace(/^(?:파일|file):\s*/i, "").slice(0, 160);
        if (!name) return response({ error: "파일 이름을 입력하세요." }, 400, cors);
        const image = await lookupImage(env.DB, name);
        if (!image) return response({ error: "파일을 찾을 수 없습니다." }, 404, cors);
        if (!canReadPage(env, "파일:" + image.filename) || !canReadPage(env, "파일:" + name)) return readDenied(cors);
        return response({ image: { ...image, url: new URL("/media/" + image.key, url.origin).href } }, 200, cors);
      }
      if (url.pathname === "/api/file" && request.method === "PATCH") {
        const user = contributor;
        if (!user) return response({ error: "파일 이름을 변경하려면 로그인하세요." }, 401, cors);
        await ensureImageSchema(env);
        const body = await readJsonBody(request);
        const id = String(body.id || "");
        if (!/^[a-f0-9-]{36}$/i.test(id)) return response({ error: "잘못된 파일 식별자입니다." }, 400, cors);
        const image = await env.DB.prepare("SELECT id, filename, content_type, owner FROM images WHERE id = ?").bind(id).first();
        if (!image) return response({ error: "파일을 찾을 수 없습니다." }, 404, cors);
        if (!user.isAdmin && image.owner !== user.username) return response({ error: "본인이 올린 파일만 이름을 변경할 수 있습니다." }, 403, cors);
        if (!String(body.filename || "").trim()) return response({ error: "새 파일 이름을 입력하세요." }, 400, cors);
        const newFilename = cleanImageName(body.filename, image.content_type);
        const collision = await env.DB.prepare("SELECT id FROM images WHERE filename = ? COLLATE NOCASE AND id <> ?").bind(newFilename, id).first();
        const previousAliasCollision = await env.DB.prepare("SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE AND image_id <> ?").bind(image.filename, id).first();
        if (previousAliasCollision) return response({ error: "이전 이름이 다른 파일에서 사용 중이어서 안전하게 변경할 수 없습니다." }, 409, cors);
        const aliasCollision = await env.DB.prepare("SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE AND image_id <> ?").bind(newFilename, id).first();
        if (collision || aliasCollision) return response({ error: "이미 사용 중이거나 이전 이름으로 예약된 파일 이름입니다." }, 409, cors);
        if (newFilename !== image.filename) {
          // A file rename is also a document move, including for a file
          // with only subscriptions or a discussion and no description yet.
          for (const title of ["파일:" + image.filename, "파일:" + newFilename]) {
            if (title !== cleanTitle(title)) return response({error:"파일 문서 이름을 확인하세요."}, 400, cors);
            if (!await canMoveFileTitle(env, user, title)) {
              return response({error:"파일 문서를 편집하고 이동할 권한이 있어야 파일 이름을 변경할 수 있습니다."}, 403, cors);
            }
          }
          await Promise.all([ensureStars(env.DB), ensurePageAliasSchema(env), ensureRevisionSchema(env),
            ensurePageLinkColorsSchema(env), ensureOfficialDocumentSchema(env),
            ensureDiscussionSchema(env), ensureEditRequestSchema(env)]);
          if (!await moveImageDocument(env.DB, image, newFilename, user.username)) {
            return response({error:"다른 파일 문서나 기록, 권한 설정과 충돌합니다. 새로고침 후 다른 이름을 선택하세요."}, 409, cors);
          }
          invalidateNamuServerIndexes();
          await clearPersistentNamuRenderCache(env);
        }
        return response({ ok: true, id, filename: newFilename, previous_filename: image.filename }, 200, cors);
      }
      if (url.pathname === "/api/files" && request.method === "GET") {
        await ensureImageSchema(env);
        const manage = url.searchParams.get("manage") === "1";
        if (manage) {
          const user = await currentUser(request, env);
          if (!user) return response({ error: "파일 관리에는 로그인이 필요합니다." }, 401, cors);
          const result = user.isAdmin
            ? await env.DB.prepare("SELECT id, filename, content_type, created_at, owner FROM images ORDER BY created_at DESC LIMIT 500").all()
            : await env.DB.prepare("SELECT id, filename, content_type, created_at, owner FROM images WHERE owner = ? ORDER BY created_at DESC LIMIT 500").bind(user.username).all();
          return response({ files: result.results || [], isAdmin: Boolean(user.isAdmin) }, 200, cors);
        }
        const result = await env.DB.prepare("SELECT id, filename, content_type, created_at FROM images ORDER BY created_at DESC LIMIT 500").all();
        const aliases = await env.DB.prepare("SELECT alias FROM image_aliases ORDER BY created_at DESC LIMIT 1000").all();
        return response({ files: result.results || [], aliases: aliases.results || [] }, 200, cors);
      }
      if (url.pathname.startsWith("/image/") && request.method === "GET") {
        await ensureImageSchema(env);
        const match = url.pathname.match(/^\/image\/([a-f0-9]{56})\.([a-z0-9]+)\.cache_v[0-9]+$/i);
        if (!match) return new Response("Not found", { status: 404 });
        const candidates = await env.DB.prepare("SELECT id, filename FROM images").all();
        let imageId = (candidates.results || []).find(item => imageNameMatches(item.filename, match[1], match[2]))?.id;
        if (!imageId) {
          const aliases = await env.DB.prepare("SELECT alias, image_id FROM image_aliases").all();
          imageId = (aliases.results || []).find(item => imageNameMatches(item.alias, match[1], match[2]))?.image_id;
        }
        if (!imageId) return new Response("Not found", { status: 404 });
        const image = await env.DB.prepare("SELECT content_type, data_base64 FROM images WHERE id = ?").bind(imageId).first();
        if (!image) return new Response("Not found", { status: 404 });
        const binary = atob(image.data_base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const headers = new Headers(cors);
        headers.set("Content-Type", image.content_type);
        headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
        headers.set("Pragma", "no-cache");
        headers.set("Expires", "0");
        const etag = '"'+match[1]+"."+match[2]+'"';
        headers.set("ETag", etag);
        if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
        headers.set("X-Content-Type-Options", "nosniff");
        if (image.content_type === "image/svg+xml") headers.set("Content-Security-Policy", "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
        return new Response(bytes, { headers });
      }
      if (url.pathname.startsWith("/files/") && request.method === "GET") {
        await ensureImageSchema(env);
        let filename = url.pathname.slice("/files/".length);
        try {
          for (let pass = 0; pass < 2; pass++) {
            const decoded = decodeURIComponent(filename);
            if (decoded === filename) break;
            filename = decoded;
          }
        } catch {}
        filename = filename.replace(/\+/g, " ");
        filename = filename.trim().slice(0, 160);
        if (!filename || filename.includes("/")) return new Response("Not found", { status: 404 });
        let image = await env.DB.prepare("SELECT id, content_type, data_base64 FROM images WHERE filename = ? COLLATE NOCASE LIMIT 1").bind(filename).first();
        if (!image) {
          image = await env.DB.prepare("SELECT images.id, images.content_type, images.data_base64 FROM image_aliases JOIN images ON images.id = image_aliases.image_id WHERE image_aliases.alias = ? COLLATE NOCASE LIMIT 1").bind(filename).first();
        }
        if (!image) return new Response("Not found", { status: 404 });
        const binary = atob(image.data_base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const headers = new Headers(cors);
        headers.set("Content-Type", image.content_type);
        headers.set("Content-Length", String(bytes.byteLength));
        headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
        headers.set("Pragma", "no-cache");
        headers.set("Expires", "0");
        headers.set("ETag", '"' + image.id + '"');
        headers.set("X-Content-Type-Options", "nosniff");
        if (request.headers.get("If-None-Match") === '"' + image.id + '"') return new Response(null, { status: 304, headers });
        if (image.content_type === "image/svg+xml") headers.set("Content-Security-Policy", "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
        return new Response(bytes, { headers });
      }
      if (url.pathname.startsWith("/media/") && request.method === "GET") {
        const key = url.pathname.slice("/media/".length);
        if (!/^[a-f0-9-]{36}$/i.test(key)) return new Response("Not found", { status: 404 });
        const image = await env.DB.prepare("SELECT content_type, data_base64 FROM images WHERE id = ?").bind(key).first();
        if (!image) return new Response("Not found", { status: 404 });
        const binary = atob(image.data_base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const headers = new Headers(cors);
        headers.set("Content-Type", image.content_type);
        headers.set("Content-Length", String(bytes.byteLength));
        headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
        headers.set("Pragma", "no-cache");
        headers.set("Expires", "0");
        headers.set("ETag", '"' + key + '"');
        headers.set("X-Content-Type-Options", "nosniff");
        if (request.headers.get("If-None-Match") === '"' + key + '"') return new Response(null, { status: 304, headers });
        if (image.content_type === "image/svg+xml") headers.set("Content-Security-Policy", "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
        return new Response(bytes, { headers });
      }
      return response({ error: "요청한 경로를 찾을 수 없습니다." }, 404, cors);
    } catch (error) {
      if (isReadLimitError(error)) return readLimitResponse(request, env, cors);
      const status = Number(error?.status);
      console.error("AonWiki request failed", {
        method: request.method,
        path: url.pathname,
        status: status || 500,
        message: String(error?.message || error || "unknown")
      });
      if (status >= 400 && status < 500) return response({ error: String(error?.message || "잘못된 요청입니다.") }, status, cors);
      if (status >= 500) return response({ error: "프런트엔드 리소스를 일시적으로 불러오지 못했습니다. 잠시 후 다시 시도하세요." }, 503, cors);
      return response({ error: "서버 내부 오류" }, 500, cors);
    }
  }
};
