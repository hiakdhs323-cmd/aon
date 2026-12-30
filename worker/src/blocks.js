import { aclGroupLabels } from "./acl-defaults.js";

// A block has one immutable creation record and at most one release.
// Expiration is evaluated at read/write time, with no scheduled cleanup.
const initialized = new WeakSet();
const aclGroups = new Set(Object.keys(aclGroupLabels));

export async function ensureBlocks(env) {
  if (initialized.has(env.DB)) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS wiki_blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL CHECK (target_type IN ('user', 'ip')),
    target TEXT NOT NULL COLLATE NOCASE,
    acl_group TEXT NOT NULL DEFAULT 'blocked',
    public_target TEXT NOT NULL,
    reason TEXT NOT NULL,
    public_reason TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    unblocked_by TEXT,
    unblocked_at TEXT,
    unblock_reason TEXT,
    public_unblock_reason TEXT
  )`).run();
  // Preserve all existing restrictions as full blocks, including released history.
  const {results} = await env.DB.prepare("PRAGMA table_info(wiki_blocks)").all();
  if (!results.some(column => column.name === "acl_group")) {
    try {
      await env.DB.prepare("ALTER TABLE wiki_blocks ADD COLUMN acl_group TEXT NOT NULL DEFAULT 'blocked'").run();
    } catch (error) {
      // A concurrent Worker may have completed the migration after the PRAGMA.
      if (!/duplicate column name:\s*acl_group/i.test(error.message)) throw error;
    }
  }
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_wiki_blocks_active
    ON wiki_blocks(target_type, target, expires_at) WHERE unblocked_at IS NULL`).run();
  initialized.add(env.DB);
}

// Use the platform URL parser to normalize IPv6 spellings. IPv4 is explicitly
// dotted decimal so that URL shorthand, octal addresses and ranges are refused.
export function canonicalIP(input) {
  const ip = String(input || "").trim();
  if (!ip.includes(":")) {
    const parts = ip.split(".");
    return parts.length === 4 && parts.every(v => /^(?:0|[1-9]\d{0,2})$/.test(v) && Number(v) <= 255) ? ip : "";
  }
  if (ip.length > 45 || !/^[a-f\d:.]+$/i.test(ip)) return "";
  try {
    const normalized = new URL("https://[" + ip + "]/").hostname.slice(1, -1);
    const mapped = normalized.match(/^::ffff:([a-f\d]+):([a-f\d]+)$/);
    if (mapped) {
      const octets = mapped.slice(1).map(v => parseInt(v, 16));
      return octets.flatMap(v => [v >> 8, v & 255]).join(".");
    }
    return normalized;
  } catch {
    return "";
  }
}

function clientIP(request) {
  return canonicalIP(request.headers.get("CF-Connecting-IP"));
}

function maskIP(ip) {
  if (!ip.includes(":")) return ip.split(".").slice(0, 2).join(".") + ".*.*";
  const prefix = ip.split("::")[0].split(":").slice(0, 2).join(":");
  return (prefix || "IPv6") + ":*:*";
}

export function publicReason(reason) {
  return reason
    .replace(/[^\s@]+@[^\s@]+/g, "[이메일 숨김]")
    .replace(/(?:[a-f\d]*:){2,}[a-f\d:.]*|(?:\d{1,3}\.){3}\d{1,3}/gi, "[IP 숨김]")
    .replace(/0\d{1,2}[- ]?\d{3,4}[- ]?\d{4}/g, "[연락처 숨김]");
}

const active = "unblocked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)";
const activeForViewer = `((target_type = 'user' AND target = ?) OR (target_type = 'ip' AND target = ?))
  AND ${active}`;

async function viewerBindings(request, env, user) {
  if (user?.isAdmin) return null;
  const ip = clientIP(request);
  if (!ip && !user?.username) return null;
  await ensureBlocks(env);
  return [user?.username || "", ip, new Date().toISOString()];
}

// Only full blocks belong in the global contribution gate. All other groups
// participate in the ordered ACL rules for the specific requested operation.
export async function activeBlock(request, env, user) {
  const bindings = await viewerBindings(request, env, user);
  if (!bindings) return null;
  return env.DB.prepare(`SELECT expires_at FROM wiki_blocks
    WHERE acl_group = 'blocked' AND ${activeForViewer}
    ORDER BY expires_at IS NULL DESC, expires_at DESC LIMIT 1`)
    .bind(...bindings).first();
}

export async function activeAclGroups(request, env, user) {
  const bindings = await viewerBindings(request, env, user);
  if (!bindings) return new Set();
  const {results} = await env.DB.prepare(`SELECT acl_group FROM wiki_blocks WHERE ${activeForViewer}`)
    .bind(...bindings).all();
  return new Set(results.map(row => row.acl_group));
}

function reject(status, message) {
  throw Object.assign(new Error(message), {status});
}

export async function changeBlock(request, env, admin, body) {
  if (!admin?.isAdmin) reject(403, "관리자 권한이 필요합니다.");
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!reason || reason.length > 300) reject(400, "사유를 1~300자로 입력하세요.");
  await ensureBlocks(env);
  const now = new Date().toISOString();
  if (request.method === "DELETE") {
    if (!Number.isSafeInteger(body.id) || body.id < 1) reject(400, "차단 번호를 확인하세요.");
    const result = await env.DB.prepare(`UPDATE wiki_blocks
      SET unblocked_at = ?, unblocked_by = ?, unblock_reason = ?, public_unblock_reason = ?
      WHERE id = ? AND ${active}`)
      .bind(now, admin.username, reason, publicReason(reason), body.id, now).run();
    if (result.meta.changes !== 1) reject(409, "이미 종료되었거나 존재하지 않는 차단입니다.");
    return {ok: true};
  }

  const {targetType, durationSeconds, aclGroup = "blocked"} = body;
  if (!aclGroups.has(aclGroup)) reject(400, "지원하지 않는 ACL 그룹입니다.");
  if ((aclGroup === "loginRequired" || aclGroup === "warp") && targetType !== "ip") {
    reject(400, "로그인 허용 차단과 WARP 그룹에는 IP만 추가할 수 있습니다.");
  }
  if (durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds < 60 || durationSeconds > 315360000)) {
    reject(400, "차단 기간은 1분에서 3650일 사이 또는 무기한으로 설정하세요.");
  }
  let target = typeof body.target === "string" ? body.target.trim() : "";
  if (targetType === "user") {
    if (!target || target.length > 20) reject(400, "계정 이름을 확인하세요.");
    const user = await env.DB.prepare(`SELECT u.username, a.user_id AS admin_id FROM users u
      LEFT JOIN wiki_admins a ON a.user_id = u.id WHERE u.username = ? COLLATE NOCASE`).bind(target).first();
    if (!user) reject(404, "존재하지 않는 계정입니다.");
    if (user.admin_id || user.username === admin.username || user.username === "아온") {
      reject(403, "자신이나 관리자 계정은 차단할 수 없습니다.");
    }
    target = user.username;
  } else if (targetType === "ip") {
    target = canonicalIP(target);
    if (!target) reject(400, "단일 IPv4 또는 IPv6 주소를 입력하세요.");
    if (target === clientIP(request)) reject(403, "현재 사용 중인 IP는 차단할 수 없습니다.");
  } else {
    reject(400, "차단 대상은 계정 또는 IP여야 합니다.");
  }

  const expires = durationSeconds === null ? null : new Date(Date.parse(now) + durationSeconds * 1000).toISOString();
  // Keep the duplicate check in the write to handle concurrent administrators.
  const memberGuard = targetType === "user"
    ? "AND NOT EXISTS (SELECT 1 FROM users u JOIN wiki_admins a ON a.user_id = u.id WHERE u.username = ? COLLATE NOCASE)"
    : "";
  const inserted = await env.DB.prepare(`INSERT INTO wiki_blocks
    (target_type, target, acl_group, public_target, reason, public_reason, created_by, created_at, expires_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM wiki_blocks WHERE target_type = ? AND target = ? AND acl_group = ? AND ${active}) ${memberGuard}`)
    .bind(targetType, target, aclGroup, targetType === "ip" ? maskIP(target) : target, reason,
      publicReason(reason), admin.username, now, expires, targetType, target, aclGroup, now, ...(memberGuard ? [target] : [])).run();
  if (inserted.meta.changes !== 1) reject(409, "이미 이 그룹에 속하거나 추가할 수 없는 대상입니다. 새로고침 후 확인하세요.");
  return {ok: true, id: inserted.meta.last_row_id};
}

export async function blockHistory(env, params, isAdmin) {
  await ensureBlocks(env);
  const status = params.get("status") || "all";
  const type = params.get("targetType") || "all";
  const field = params.get("field") || "all";
  const q = (params.get("q") || "").trim().slice(0, 100).toLowerCase();
  const limit = Math.min(100, Math.max(1, parseInt(params.get("limit"), 10) || 50));
  const now = new Date().toISOString();
  // Redact before filtering and counting, so queries cannot probe hidden text.
  const target = isAdmin ? "target" : "public_target";
  const reason = isAdmin ? "reason" : "public_reason";
  const release = isAdmin ? "unblock_reason" : "public_unblock_reason";
  const conditions = [], values = [];
  if (type === "user" || type === "ip") {
    conditions.push("target_type = ?");
    values.push(type);
  }
  if (status === "active" || status === "ended") {
    conditions.push(status === "active" ? active : `NOT (${active})`);
    values.push(now);
  }
  if (q) {
    const fields = {
      target: isAdmin ? [target, "public_target"] : [target],
      actor: ["created_by", "unblocked_by"],
      reason: [reason, release]
    };
    const columns = Object.hasOwn(fields, field) ? fields[field] : Object.values(fields).flat();
    conditions.push("(" + columns.map(name => `instr(lower(${name}), ?) > 0`).join(" OR ") + ")");
    values.push(...columns.map(() => q));
  }
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  const {total} = await env.DB.prepare("SELECT COUNT(*) AS total FROM wiki_blocks" + where).bind(...values).first();
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(pages, Math.max(1, parseInt(params.get("page"), 10) || 1));
  const {results} = await env.DB.prepare(`SELECT id, acl_group AS aclGroup, target_type AS targetType, ${target} AS target,
    ${reason} AS reason, ${release} AS unblockReason, created_by AS createdBy, created_at AS createdAt,
    expires_at AS expiresAt, unblocked_by AS unblockedBy, unblocked_at AS unblockedAt,
    public_target AS publicTarget, public_reason AS publicReason, public_unblock_reason AS publicUnblockReason,
    CASE WHEN unblocked_at IS NOT NULL THEN 'unblocked'
         WHEN expires_at <= ? THEN 'expired' ELSE 'active' END AS status
    FROM wiki_blocks${where} ORDER BY COALESCE(unblocked_at, created_at) DESC, id DESC LIMIT ? OFFSET ?`)
    .bind(now, ...values, limit, (page - 1) * limit).all();
  return {type: "blocked", available: true, isAdmin, items: results, total, page, limit, pages};
}
