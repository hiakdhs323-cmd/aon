import { FRONT_PAGE } from "./front-page.js";
import { activeAclGroups, canonicalIP, publicReason } from "./blocks.js";
import { aclGroupLabels, aclPermissions as permissions, defaultRules, permanent } from "./acl-defaults.js";
import { aclLog, describeAclChange, ensureAclEvents, recordAclChange } from "./acl-history.js";

const conditions = ["everyone", "member", "anonymous", "admin", "user", "ip", "geoip", "self", "member15", ...Object.keys(aclGroupLabels)];
const initialized = new WeakSet();
function fail(status, message) {
  throw Object.assign(new Error(message), {status});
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

// The selector owns only the first rule. With custom rules we reject viewers
// below the protection level first, then let the existing rules decide access.
function withProtection(level, custom) {
  if (level !== "admin" && level !== "registered") return custom;
  const condition = level === "admin" ? "admin" : "member";
  return custom.length
    ? [{...permanent(condition, "deny"), negated:true}, ...custom]
    : [permanent(condition, "namespace")];
}

function activeRules(raw, now) {
  const rules = JSON.parse(raw).filter(rule => !rule.expiresAt || Date.parse(rule.expiresAt) > now);
  // Once the last custom rule expires, eligible users follow the namespace again.
  if (rules.length === 1 && rules[0].fixed && rules[0].negated) {
    return [permanent(rules[0].condition, "namespace")];
  }
  return rules;
}

function writeAcl(db, scope, target, permission, rules, version, requirePage = false) {
  return db.prepare(`INSERT INTO wiki_acl (scope, target, permission, rules, version, log)
    SELECT ?1, ?2, ?3, ?4, ?5 + 1, '[]'
    WHERE (?6 = 0 OR EXISTS (SELECT 1 FROM pages WHERE title = ?2))
      AND (?5 = 0 OR EXISTS (
        SELECT 1 FROM wiki_acl WHERE scope = ?1 AND target = ?2 AND permission = ?3 AND version = ?5))
    ON CONFLICT(scope, target, permission) DO UPDATE SET
      rules = excluded.rules, version = excluded.version WHERE wiki_acl.version = ?5`)
    .bind(scope, target, permission, JSON.stringify(rules), version, requirePage ? 1 : 0);
}

export async function setPageProtection(db, title, level, reason, user) {
  await ensureAclSchema(db);
  const prior = await db.prepare(`SELECT p.level, p.reason, a.rules, coalesce(a.version, 0) AS version
    FROM pages w LEFT JOIN page_protections p ON p.title = w.title
    LEFT JOIN wiki_acl a ON a.scope = 'document' AND a.target = w.title AND a.permission = 'edit'
    WHERE w.title = ?`).bind(title).first();
  if (!prior) fail(404, "문서를 찾을 수 없습니다.");
  const now = Date.now();
  const stored = activeRules(prior.rules || "[]", now);
  // Applying an older protection for the first time also persists its ACL rule.
  if ((prior.level || "none") === level && (level === "none" || (stored[0]?.fixed && prior.reason === reason))) {
    return {level, reason:prior.reason || ""};
  }
  const custom = stored.filter(rule => !rule.fixed);
  const before = withProtection(prior.level, custom);
  const after = withProtection(level, custom);
  const at = new Date(now).toISOString();
  const label = {none:"보호 해제", registered:"로그인된 사용자", admin:"관리자"}[level];
  const event = {user, at, count:after.length, version:prior.version + 1, before, after,
    summary:"편집 보호 · " + label, description:"편집 ACL 변경 · " + label, reason:publicReason(reason)};
  // Both entry points use the same ACL version. A stale write skips the
  // protection metadata, audit event and history revision in this transaction.
  const write = writeAcl(db, "document", title, "edit", after, prior.version, true);
  const metadata = level === "none"
    ? db.prepare("DELETE FROM page_protections WHERE title = ? AND changes() = 1").bind(title)
    : db.prepare(`INSERT INTO page_protections (title, level, reason, protected_by, updated_at)
        SELECT ?, ?, ?, ?, ? WHERE changes() = 1
        ON CONFLICT(title) DO UPDATE SET level = excluded.level, reason = excluded.reason,
          protected_by = excluded.protected_by, updated_at = excluded.updated_at`)
      .bind(title, level, reason, user, at);
  const [saved] = await db.batch([write, metadata, ...recordAclChange(db, "document", title, "edit", event)]);
  if (!saved.meta.changes) fail(409, "문서나 ACL이 변경되었습니다. 새로고침 후 다시 확인하세요.");
  return {level, reason:level === "none" ? "" : reason, protectedBy:user, updatedAt:at};
}

function normalizeRule(input, scope, ns, now) {
  const {condition, action} = input || {};
  if (!conditions.includes(condition)) fail(400, "지원하지 않는 ACL 조건입니다.");
  const delegate = scope === "document" ? action === "namespace" : ns !== "문서" && action === "document";
  if (!["allow", "deny"].includes(action) && !delegate) {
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
    default: return viewer.groups.has(rule.condition);
  }
}
function key(scope, target, permission) {
  return JSON.stringify([scope, target, permission]);
}

// This object is local to a single request. Never retain viewer identity or rules
// in a Worker-global cache: another isolate may have just changed a rule.
export async function loadAcl(env, request, namespace, getUser, getTitles) {
  const db = env.DB;
  await ensureAclSchema(db);
  const {results} = await db.prepare("SELECT scope, target, permission, rules FROM wiki_acl WHERE rules <> '[]'").all();
  const now = Date.now();
  const entries = new Map();
  const readDocuments = new Set();
  const readNamespaces = new Set(["문서"]);
  let restricted = false;
  for (const row of results) {
    const list = activeRules(row.rules, now);
    if (list.length && row.permission === "read") {
      restricted = true;
      if (row.scope === "document") readDocuments.add(row.target);
      else readNamespaces.add(row.target);
    }
    if (list.length) entries.set(key(row.scope, row.target, row.permission), list);
  }
  const user = await getUser();
  const viewer = {username:user?.username, admin:user?.isAdmin, member15:Date.parse(user?.joinedAt) <= now - 15 * 86400000,
    ip:canonicalIP(request.headers.get("CF-Connecting-IP")),
    country:request.cf?.country || "", groups:await activeAclGroups(request, env, user)};
  const namespaceRules = (ns, permission) =>
    entries.get(key("namespace", ns, permission)) || defaultRules(ns, permission);

  function allowed(title, permission) {
    if (viewer.admin) return true;
    if (permission === "acl") return false;
    if (permission !== "read" && viewer.groups.has("blocked")) return false;
    if ((permission === "move" || permission === "delete") && !viewer.username) return false;
    // At most three levels: page, its namespace, then the basic document namespace.
    // Falling off the end of a non-empty list is a denial.
    const first = rules => rules.find(rule => matches(rule, viewer, title))?.action;
    const local = entries.get(key("document", title, permission));
    if (local) {
      const action = first(local);
      if (action !== "namespace") return action === "allow";
    }
    const ns = namespace(title);
    const action = first(namespaceRules(ns, permission));
    return action === "document" && ns !== "문서"
      ? first(namespaceRules("문서", permission)) === "allow"
      : action === "allow";
  }
  const canRead = title => !restricted || allowed(title, "read");
  // A shared template or sitemap must be safe for every reader, even for a
  // request from an administrator or a country with access to restricted pages.
  const unconditional = rule => rule?.condition === "everyone" && !rule.negated && rule.action;
  function publicNamespaceRead(ns) {
    const action = unconditional(namespaceRules(ns, "read")[0]);
    return action === "document" && ns !== "문서"
      ? unconditional(namespaceRules("문서", "read")[0]) === "allow"
      : action === "allow";
  }
  function publicRead(title) {
    if (!restricted) return true;
    const local = entries.get(key("document", title, "read"));
    if (local) {
      const action = unconditional(local[0]);
      if (action !== "namespace") return action === "allow";
    }
    return publicNamespaceRead(namespace(title));
  }
  async function collectDeniedTitles() {
    const titles = new Set();
    // Unconfigured namespaces inherit 문서. If every namespace is public,
    // only explicit read rules and aliases of hidden targets can exclude rows.
    const documentsOnly = [...readNamespaces].every(publicNamespaceRead);
    if (documentsOnly) {
      for (const title of readDocuments) if (!canRead(title)) titles.add(title);
      if (!titles.size) return titles;
    }
    const rows = documentsOnly ? await getTitles(titles) : await getTitles();
    for (const {title, alias} of rows) {
      const hidden = !canRead(title);
      if (hidden) titles.add(title);
      if (alias && (hidden || !canRead(alias))) titles.add(alias);
    }
    return titles;
  }
  let excluded;
  async function deniedTitles() {
    if (!restricted || viewer.admin) return new Set();
    if (!excluded) excluded = collectDeniedTitles();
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
    const main = title === FRONT_PAGE || title === "대문";
    const level = main ? "admin" : protection?.level;
    const editLevel = scope === "document" && permission === "edit" ? level : null;
    const stored = record ? activeRules(record.rules, now) : [];
    // Older pages have protection metadata only. Show the same rule for them.
    let rules = withProtection(editLevel, stored.filter(rule => !rule.fixed));
    if (change) {
      if (change.version !== version) fail(409, "ACL이 변경되었습니다. 새로고침 후 다시 확인하세요.");
      if (!Array.isArray(change.rules) || change.rules.length > 100) fail(400, "규칙은 최대 100개까지 등록할 수 있습니다.");
      const before = rules;
      if (change.reason != null && (typeof change.reason !== "string" || change.reason.length > 150)) {
        fail(400, "변경 사유는 150자 이하로 입력하세요.");
      }
      rules = change.rules.map(rule => normalizeRule(rule, scope, ns, now));
      const seen = new Set();
      for (const rule of rules) {
        const identity = (rule.negated ? "!" : "") + rule.condition + ":" + rule.value.toLowerCase();
        if (seen.has(identity)) fail(400, "같은 조건의 규칙이 이미 있습니다.");
        seen.add(identity);
      }
      const details = describeAclChange(permission, before.filter(rule => !rule.fixed), rules);
      rules = withProtection(editLevel, rules);
      if (details) {
        const event = {...details, user:user.username, at:new Date(now).toISOString(), count:rules.length,
          reason:publicReason(change.reason?.trim() || ""), version:version + 1, before, after:rules};
        // The event and the document revision both depend on this compare-and-swap.
        const write = writeAcl(db, scope, target, permission, rules, version);
        const [saved] = await db.batch([write, ...recordAclChange(db, scope, target, permission, event)]);
        if (!saved.meta.changes) fail(409, "다른 관리자가 먼저 변경했습니다. 새로고침 후 다시 확인하세요.");
        version++;
        entries.set(key(scope, target, permission), rules.length ? rules : undefined);
        if (permission === "read") restricted = true;
      }
    }
    const history = canManage ? await aclLog(db, scope, target, permission, beforeId, legacy) : {log:[], hasMore:false};
    const effective = !rules.length && scope === "namespace" ? defaultRules(ns, permission) : rules;
    const canEdit = canRead(title) && allowed(title, "edit") && (viewer.admin ||
      (level !== "admin" && (level !== "registered" || !!viewer.username)));
    return {title, namespace:ns, scope, permission, version, canManage, canEdit, canRead:canRead(title), canRequest:canRead(title) && allowed(title, "edit_request"),
      rules:effective.map(rule => rule.condition === "ip" && !viewer.admin ? {...rule, value:"비공개"} : rule),
      fixedProtection:level || "none", protectionReason:protection?.reason || "", main,
      ...history};
  }
  return {restricted, canRead, publicRead, deniedTitles, allowed, requirePermission, describe, user};
}
