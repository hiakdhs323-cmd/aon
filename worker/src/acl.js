import { FRONT_PAGE } from "./front-page.js";
import { activeBlock, canonicalIP, publicReason } from "./blocks.js";
import { aclLog, describeAclChange, ensureAclEvents, recordAclChange } from "./acl-history.js";

const permissions = ["read", "edit", "move", "delete", "create_thread", "write_thread_comment", "edit_request", "acl"];
const conditions = ["everyone", "member", "anonymous", "admin", "user", "ip", "geoip", "blocked", "self", "member15"];
const initialized = new WeakSet();
function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}
const permanent = (condition, action) => ({condition, value:"", action, expiresAt:null, fixed:true});
function defaults(permission) {
  if (permission === "acl") return [permanent("admin", "allow")];
  if (permission === "read") return [permanent("everyone", "allow")];
  const signedOnly = permission === "move" || permission === "delete";
  return [permanent("blocked", "deny"), permanent(signedOnly ? "member" : "everyone", "allow")];
}

async function ensureAclSchema(db) {
  if (initialized.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_acl (
    scope TEXT NOT NULL, target TEXT NOT NULL, permission TEXT NOT NULL,
    rules TEXT NOT NULL, version INTEGER NOT NULL, log TEXT NOT NULL,
    PRIMARY KEY(scope, target, permission)
  )`).run();
  await ensureAclEvents(db);
  initialized.add(db);
}

function normalizeRule(input, scope, now) {
  const {condition, action} = input || {};
  if (!conditions.includes(condition)) fail(400, "지원하지 않는 ACL 조건입니다.");
  if (!["allow", "deny"].includes(action) && !(scope === "document" && action === "namespace")) {
    fail(400, "올바른 ACL 동작을 선택하세요.");
  }
  let value = String(input.value ?? "").trim();
  if (condition === "user") {
    if (!value || value.length > 64 || /[\s\u0000-\u001f]/.test(value)) fail(400, "계정 이름을 확인해 주세요.");
  } else if (condition === "ip") {
    value = canonicalIP(value);
    if (!value) fail(400, "IPv4 또는 IPv6 주소를 입력하세요.");
  } else if (condition === "geoip") {
    value = value.toUpperCase();
    if (!/^[A-Z]{2}$/.test(value)) fail(400, "두 글자 국가 코드를 입력하세요.");
  } else value = "";
  let expiresAt = null;
  if (input.expiresAt != null && input.expiresAt !== "") {
    const stamp = typeof input.expiresAt === "string" ? Date.parse(input.expiresAt) : NaN;
    if (!Number.isFinite(stamp) || stamp <= now) fail(400, "만료 시각은 현재보다 나중이어야 합니다.");
    expiresAt = new Date(stamp).toISOString();
  }
  if (input.negated != null && typeof input.negated !== "boolean") fail(400, "조건 일치 여부를 확인하세요.");
  return {condition, value, action, expiresAt, ...(input.negated ? {negated:true} : {})};
}

function matches(rule, viewer, title) {
  return matchesCondition(rule, viewer, title) !== Boolean(rule.negated);
}
function matchesCondition(rule, viewer, title) {
  switch (rule.condition) {
    case "everyone": return true;
    case "admin": return !!viewer.admin;
    case "member": return !!viewer.username;
    case "member15": return viewer.member15;
    case "self": return !!viewer.username && /^(사용자|user):/i.test(title) &&
      title.slice(title.indexOf(":") + 1).toLowerCase() === viewer.username.toLowerCase();
    case "anonymous": return !viewer.username;
    case "user": return viewer.username?.toLowerCase() === rule.value.toLowerCase();
    case "ip": return viewer.ip === rule.value;
    case "geoip": return viewer.country === rule.value;
    case "blocked": return !!viewer.blocked;
    default: return false;
  }
}
function key(scope, target, permission) {
  return JSON.stringify([scope, target, permission]);
}

// This object is local to a single request. Never retain viewer identity or rules
// in a Worker-global cache: another isolate may have just changed a rule.
export async function loadAcl(env, request, namespace, getUser, getTitles, managing) {
  const db = env.DB;
  await ensureAclSchema(db);
  const {results} = await db.prepare("SELECT scope, target, permission, rules FROM wiki_acl WHERE rules <> '[]'").all();
  if (!results.length && !managing) return null;
  const now = Date.now();
  const entries = new Map();
  let restricted = false;
  for (const row of results) {
    const list = JSON.parse(row.rules).filter(rule => !rule.expiresAt || Date.parse(rule.expiresAt) > now);
    if (list.length && row.permission === "read") restricted = true;
    if (list.length) entries.set(key(row.scope, row.target, row.permission), list);
  }
  const user = await getUser();
  const viewer = {username:user?.username, admin:user?.isAdmin, member15:Date.parse(user?.joinedAt) <= now - 15 * 86400000,
    ip:canonicalIP(request.headers.get("CF-Connecting-IP")),
    country:request.cf?.country || "", blocked:!!await activeBlock(request, env, user)};
  const rulesFor = (title, permission, scope) =>
    entries.get(key(scope, scope === "document" ? title : namespace(title), permission));
  function allowed(title, permission) {
    if (viewer.admin) return true;
    if (permission === "acl") return false;
    if (permission !== "read" && viewer.blocked) return false;
    if ((permission === "move" || permission === "delete") && !viewer.username) return false;
    const local = rulesFor(title, permission, "document");
    if (local) {
      const rule = local.find(item => matches(item, viewer, title));
      if (!rule || rule.action === "deny") return false;
      if (rule.action === "allow") return true;
    }
    const inherited = rulesFor(title, permission, "namespace") || defaults(permission);
    return inherited.find(item => matches(item, viewer, title))?.action === "allow";
  }
  const canRead = title => !restricted || allowed(title, "read");
  // A shared template or sitemap must be safe for every reader, even for a
  // request from an administrator or a country with access to restricted pages.
  function publicRead(title) {
    if (!restricted) return true;
    const first = rulesFor(title, "read", "document")?.[0];
    if (first && (first.negated || first.condition !== "everyone")) return false;
    if (first && first.action !== "namespace") return first.action === "allow";
    const inherited = rulesFor(title, "read", "namespace")?.[0];
    return !inherited || (!inherited.negated && inherited.condition === "everyone" && inherited.action === "allow");
  }
  let excluded;
  async function deniedTitles() {
    if (!restricted || viewer.admin) return new Set();
    if (!excluded) excluded = getTitles().then(rows => {
      const titles = new Set();
      for (const {title, alias} of rows) {
        if (!canRead(title)) titles.add(title);
        if (alias && (!canRead(title) || !canRead(alias))) titles.add(alias);
      }
      return titles;
    });
    return excluded;
  }
  function requirePermission(title, permission) {
    if (!canRead(title) || !allowed(title, permission)) fail(403, "문서 ACL에 따라 이 작업을 할 수 없습니다.");
  }
  async function describe(title, scope, permission, protection, change, beforeId) {
    if (!title || !["document", "namespace"].includes(scope) || !permissions.includes(permission)) {
      fail(400, "문서명과 ACL 종류를 확인하세요.");
    }
    const ns = namespace(title);
    const target = scope === "document" ? title : ns;
    const canManage = !!viewer.admin && permission !== "acl";
    if (change && !canManage) fail(403, "ACL 변경은 위키 관리자만 할 수 있습니다. 관리자 권한은 고정되어 있습니다.");
    const record = await db.prepare("SELECT version, log, rules FROM wiki_acl WHERE scope = ? AND target = ? AND permission = ?")
      .bind(scope, target, permission).first();
    let version = record?.version ?? 0;
    const legacy = record ? JSON.parse(record.log) : [];
    let rules = record ? JSON.parse(record.rules).filter(rule => !rule.expiresAt || Date.parse(rule.expiresAt) > now) : [];
    if (change) {
      if (change.version !== version) fail(409, "ACL이 변경되었습니다. 새로고침 후 다시 확인하세요.");
      if (!Array.isArray(change.rules) || change.rules.length > 100) fail(400, "규칙은 최대 100개까지 등록할 수 있습니다.");
      const before = rules;
      if (change.reason != null && (typeof change.reason !== "string" || change.reason.length > 150)) {
        fail(400, "변경 사유는 150자 이하로 입력하세요.");
      }
      rules = change.rules.map(rule => normalizeRule(rule, scope, now));
      const seen = new Set();
      for (const rule of rules) {
        const identity = (rule.negated ? "!" : "") + rule.condition + ":" + rule.value.toLowerCase();
        if (seen.has(identity)) fail(400, "같은 조건의 규칙이 이미 있습니다.");
        seen.add(identity);
      }
      const details = describeAclChange(permission, before, rules);
      if (details) {
        const event = {...details, user:user.username, at:new Date(now).toISOString(), count:rules.length,
          reason:publicReason(change.reason?.trim() || ""), version:version + 1, before, after:rules};
        // The event and the document revision both depend on this compare-and-swap.
        const write = db.prepare(`INSERT INTO wiki_acl (scope, target, permission, rules, version, log)
          SELECT ?, ?, ?, ?, ?, '[]' WHERE ? = 0 OR EXISTS (
            SELECT 1 FROM wiki_acl WHERE scope = ? AND target = ? AND permission = ? AND version = ?)
          ON CONFLICT(scope, target, permission) DO UPDATE SET
            rules = excluded.rules, version = excluded.version WHERE wiki_acl.version = ?`)
          .bind(scope, target, permission, JSON.stringify(rules), version + 1, version,
            scope, target, permission, version, version);
        const [saved] = await db.batch([write, ...recordAclChange(db, scope, target, permission, event)]);
        if (!saved.meta.changes) fail(409, "다른 관리자가 먼저 변경했습니다. 새로고침 후 다시 확인하세요.");
        version++;
        entries.set(key(scope, target, permission), rules.length ? rules : undefined);
        if (permission === "read") restricted = true;
      }
    }
    const history = canManage ? await aclLog(db, scope, target, permission, beforeId, legacy) : {log:[], hasMore:false};
    const main = title === FRONT_PAGE || title === "대문";
    const level = main ? "admin" : protection?.level;
    const baseline = permission === "edit" && scope === "document" && level && level !== "none"
      ? [permanent(level === "admin" ? "admin" : "member", "namespace")] : [];
    const fallback = scope === "namespace" ? defaults(permission) : baseline;
    const effective = rules.length ? rules : fallback;
    const canEdit = canRead(title) && allowed(title, "edit") && (viewer.admin ||
      (level !== "admin" && (level !== "registered" || !!viewer.username)));
    return {title, namespace:ns, scope, permission, version, canManage, canEdit, canRead:canRead(title), canRequest:canRead(title) && allowed(title, "edit_request"),
      rules:effective.map(rule => rule.condition === "ip" && !viewer.admin ? {...rule, value:"비공개"} : rule),
      fixedProtection:level || "none", protectionReason:protection?.reason || "", main,
      ...history};
  }
  return {restricted, canRead, publicRead, deniedTitles, allowed, requirePermission, describe, user};
}
