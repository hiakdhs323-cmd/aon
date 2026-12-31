// worker/src/front-page.js
var FRONT_PAGE = "\uC544\uC628\uC704\uD0A4:\uB300\uBB38";
var wikiShortcuts = /* @__PURE__ */ new Map([
  ["\uD2B9\uC218:\uAC80\uC0C9", "/Search"],
  ["\uD2B9\uC218:\uBD84\uB958", "/#/categories"],
  ["\uD2B9\uC218:\uCD5C\uADFC \uBCC0\uACBD", "/#/recent"],
  ["\uD2B9\uC218:\uCD5C\uADFC \uD1A0\uB860", "/#/discussions"],
  ["\uD2B9\uC218:\uC784\uC758 \uBB38\uC11C", "/#/random"],
  ["\uD2B9\uC218:\uC0C8 \uBB38\uC11C", "/#/new"],
  ["\uD2B9\uC218:\uC791\uC131\uC5D0 \uD544\uC694\uD55C \uBB38\uC11C", "/#/special/missing"],
  ["\uD2B9\uC218:\uACE0\uB9BD\uB41C \uBB38\uC11C", "/#/special/orphan"]
]);
function initialFrontPage(legacy = {}) {
  const tagline = legacy.home_tagline || "\uD568\uAED8 \uC77D\uACE0, \uAE30\uB85D\uD558\uACE0, \uC5F0\uACB0\uD558\uB294 \uC9C0\uC2DD \uBC31\uACFC\uC0AC\uC804";
  const introduction = legacy.home_content || "\uC544\uC628\uC704\uD0A4\uB294 \uC774\uC6A9\uC790\uAC00 \uC9C1\uC811 \uBB38\uC11C\uB97C \uC4F0\uACE0 \uB2E4\uB4EC\uB294 \uC9C0\uC2DD \uBC31\uACFC\uC0AC\uC804\uC785\uB2C8\uB2E4.";
  const notice = legacy.home_notice ? "\n\n" + legacy.home_notice : "";
  const guide = `[[\uBD84\uB958:\uC544\uC628\uC704\uD0A4]]
----
{{{#!wiki style="text-align: center;"
${tagline}[br]{{{+3 '''[[AonWiki|\uC544\uC628\uC704\uD0A4]]\uC5D0 \uC624\uC2E0 \uAC83\uC744 \uD658\uC601\uD569\uB2C8\uB2E4!'''}}}[br]\uB204\uAD6C\uB098 \uC544\uB294 \uB0B4\uC6A9\uC744 \uBCF4\uD0DC\uACE0, \uB2E4\uB978 \uC0AC\uB78C\uC758 \uAE00\uC744 \uB2E4\uB4EC\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4.[br]\uBB38\uC11C\uB97C \uC77D\uC744 \uB54C\uB294 \uCD9C\uCC98\uC640 \uCD5C\uADFC \uC218\uC815 \uB0B4\uC5ED\uB3C4 \uD568\uAED8 \uD655\uC778\uD574 \uC8FC\uC138\uC694.
}}}
----${notice}

||<tablewidth=100%><tablealign=center><tablebordercolor=#2668bb,#426fa6><tablebgcolor=transparent><colbgcolor=#2668bb,#2b5383><colcolor=#fff><width=88><:>'''{{{#fff \uAE38\uC7A1\uC774}}}'''||'''\uC544\uC628\uC704\uD0A4\uAC00 \uCC98\uC74C\uC774\uB77C\uBA74'''[br][[AonWiki:\uD3B8\uC9D1\uC9C0\uCE68|\uD3B8\uC9D1\uC9C0\uCE68]]\uACFC [[AonWiki:\uBB38\uBC95|\uBB38\uBC95 \uC548\uB0B4]]\uB97C \uC77D\uACE0 [[AonWiki:\uC5F0\uC2B5\uC7A5|\uC5F0\uC2B5\uC7A5]]\uC5D0\uC11C \uBA3C\uC800 \uC368 \uBCF4\uC138\uC694.||
||<:>'''{{{#fff \uB458\uB7EC\uBCF4\uAE30}}}'''||'''\uAD00\uC2EC \uC788\uB294 \uBB38\uC11C\uB97C \uCC3E\uC544\uBCF4\uC138\uC694'''[br][[\uD2B9\uC218:\uAC80\uC0C9|\uBB38\uC11C \uAC80\uC0C9]] \xB7 [[\uD2B9\uC218:\uBD84\uB958|\uC8FC\uC81C\uBCC4 \uBD84\uB958]] \xB7 [[\uD2B9\uC218:\uCD5C\uADFC \uBCC0\uACBD|\uCD5C\uADFC \uBCC0\uACBD]] \xB7 [[\uD2B9\uC218:\uC784\uC758 \uBB38\uC11C|\uC784\uC758 \uBB38\uC11C]]||
||<:>'''{{{#fff \uAE30\uC5EC\uD558\uAE30}}}'''||'''\uD568\uAED8 \uC644\uC131\uD558\uB294 \uBB38\uC11C'''[br][[\uD2B9\uC218:\uC0C8 \uBB38\uC11C|\uC0C8 \uBB38\uC11C \uC791\uC131]] \xB7 [[\uD2B9\uC218:\uC791\uC131\uC5D0 \uD544\uC694\uD55C \uBB38\uC11C|\uC791\uC131\uC5D0 \uD544\uC694\uD55C \uBB38\uC11C]] \xB7 [[\uD2B9\uC218:\uACE0\uB9BD\uB41C \uBB38\uC11C|\uACE0\uB9BD\uB41C \uBB38\uC11C]]||
||<:>'''{{{#fff \uD1A0\uB860}}}'''||'''\uB2E4\uB978 \uD3B8\uC9D1\uC790\uC640 \uC758\uACAC\uC744 \uB098\uB220 \uBCF4\uC138\uC694'''[br][[\uD2B9\uC218:\uCD5C\uADFC \uD1A0\uB860|\uCD5C\uADFC \uD1A0\uB860]]\uC5D0\uC11C \uC9C4\uD589 \uC911\uC778 \uC774\uC57C\uAE30\uB97C \uC0B4\uD3B4\uBCF4\uAC70\uB098 \uAC01 \uBB38\uC11C\uC758 \uD1A0\uB860 \uD0ED\uC5D0\uC11C \uC0C8 \uC8FC\uC81C\uB97C \uC5F4 \uC218 \uC788\uC2B5\uB2C8\uB2E4.||

||<tablewidth=100%><tablebordercolor=#2668bb,#426fa6><tablebgcolor=transparent><bgcolor=#2668bb,#2b5383><:>'''{{{#fff \uC544\uC628\uC704\uD0A4 \uC18C\uAC1C}}}'''||
${introduction}`;
  return guide.length <= 2e5 ? guide : introduction;
}
async function createFrontPageIfMissing(env) {
  const db = env.DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS wiki_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, editor TEXT NOT NULL DEFAULT '')").run();
  const { results } = await db.prepare("SELECT key, value FROM wiki_settings WHERE key IN ('home_tagline','home_content','home_notice')").all();
  const source = initialFrontPage(Object.fromEntries(results.map((row) => [row.key, row.value])));
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO pages (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)").bind(FRONT_PAGE, source, now, now),
    db.prepare(`INSERT INTO revisions (title, content, editor, created_at)
      SELECT title, content, '\uC544\uC628\uC704\uD0A4', created_at FROM pages
      WHERE title = ? AND created_at = ? AND NOT EXISTS (SELECT 1 FROM revisions WHERE title = ?)`).bind(FRONT_PAGE, now, FRONT_PAGE)
  ]);
}

// worker/src/category-source.js
function isNamuRedirect(source) {
  return /^\s*#(?:redirect|넘겨주기|리다이렉트)[ \t]+\S/i.test(source || "");
}
function extractNamuCategoryNames(source) {
  const text = String(source || "");
  const names = /* @__PURE__ */ new Set();
  const tokens = /\\[\s\S]|\{\{\{|\}\}\}|^[ \t]*##|<!--|\[include\(|\)\]|\[\[(?:분류|category):([^[\]|#\r\n]+)(?:#[^[\]|\r\n]*)?(?:\|[^[\]\r\n]*)?\]\]/gim;
  let depth = 0, includes = 0, match;
  while (match = tokens.exec(text)) {
    const token = match[0];
    if (token === "{{{") {
      const header = text.slice(tokens.lastIndex, tokens.lastIndex + 12);
      if (depth || !/^(?:#!(?:wiki|folding|if)(?:\s|$)|#(?!\!)|[+-]\d|@#)/i.test(header)) depth++;
    } else if (depth) {
      if (token === "}}}") depth--;
    } else if (token.toLowerCase() === "[include(") {
      includes++;
    } else if (includes) {
      if (token === ")]") includes--;
    } else if (token === "<!--" || token.endsWith("##")) {
      const close = token === "<!--" ? "-->" : "\n";
      const end = text.indexOf(close, tokens.lastIndex);
      if (end < 0) break;
      tokens.lastIndex = end + close.length;
    } else if (match[1]) {
      const name = match[1].trim().replace(/^(?:(?:분류|category):\s*)+/i, "");
      if (name && !/[\x00-\x1f\x7f]/.test(name)) names.add(name);
    }
  }
  return [...names];
}

// worker/src/d1-limit.js
var day = 864e5;
function isReadLimitError(error) {
  for (let cause = error, depth = 0; cause && depth < 5; cause = cause.cause, depth++) {
    if (/D1.{0,100}daily (?:row )?read limit/i.test(String(cause.message || cause))) return true;
  }
  return false;
}
function statusPage(when) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>\uC774\uC6A9 \uC548\uB0B4 - \uC544\uC628\uC704\uD0A4</title><link rel="icon" href="/aonwiki-mark.svg">
<style>
*{box-sizing:border-box}body{color-scheme:light dark;margin:0;background:#eee;color:#24272d;font:15px/1.65 system-ui,sans-serif;word-break:keep-all}
header{background:#1764d6;color:white}header a{display:flex;max-width:1100px;margin:auto;gap:8px;align-items:center;padding:10px 18px;color:inherit;text-decoration:none;font-size:21px;font-weight:700}
img{width:30px;filter:brightness(0) invert(1)}
main{max-width:560px;margin:clamp(24px,10vh,100px) auto;padding:0 14px}
section{padding:clamp(18px,5vw,32px);background:#fff;border:1px solid #d7dce4;border-radius:8px}
h1{font-size:22px;line-height:1.4;margin:0 0 14px}
p{margin:0 0 12px}strong{display:block;color:#1456b7;margin-top:4px}
nav{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
nav a{border-radius:5px;padding:8px 16px;text-decoration:none;color:inherit;border:1px solid #98a4b1}
nav a:first-child{color:white;background:#1764d6;border-color:#1764d6}
@media(prefers-color-scheme:dark){body{background:#222;color:#eee}header{background:#101010}section{background:#151515;border-color:#555}strong{color:#99bdff}}
</style></head><body><header><a href="/"><img src="/aonwiki-mark.svg" alt="">\uC544\uC628\uC704\uD0A4</a></header>
<main><section><h1>\uC9C0\uAE08\uC740 \uC774 \uD398\uC774\uC9C0\uB97C \uC5F4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4</h1>
<p>\uC624\uB298\uC758 \uB370\uC774\uD130\uBCA0\uC774\uC2A4 \uC77D\uAE30 \uD55C\uB3C4\uB97C \uBAA8\uB450 \uC0AC\uC6A9\uD588\uC2B5\uB2C8\uB2E4. \uC800\uC7A5\uB41C \uBB38\uC11C\uC640 \uD3B8\uC9D1 \uAE30\uB85D\uC740 \uADF8\uB300\uB85C \uC720\uC9C0\uB429\uB2C8\uB2E4.</p>
<p>\uB2E4\uC74C \uD55C\uB3C4 \uCD08\uAE30\uD654 \uC2DC\uAC01<strong>${when}</strong></p>
<nav><a href="">\uB2E4\uC2DC \uC2DC\uB3C4</a><a href="/">\uB300\uBB38\uC73C\uB85C</a></nav>
</section></main></body></html>`;
}
function snapshotKey(url) {
  const path = url.pathname;
  if (path === "/offline-index") {
    const name = url.searchParams.get("title");
    return [".", "..", "\uB300\uBB38"].includes(name) ? "page:" + name : "index";
  }
  if (path === "/" || path === "/index.html") return "page:" + FRONT_PAGE;
  if (!path.startsWith("/w/")) return "";
  try {
    const title = decodeURIComponent(path.slice(3));
    if (!title || title.length > 120) return "";
    return "page:" + (title === "\uB300\uBB38" ? FRONT_PAGE : title);
  } catch {
    return "";
  }
}
async function readLimitResponse(request, env, cors) {
  const now = Date.now();
  const next = (Math.floor(now / day) + 1) * day;
  const reset = new Date(next);
  const when = `${reset.getUTCMonth() + 1}\uC6D4 ${reset.getUTCDate()}\uC77C \uC624\uC804 9\uC2DC (\uD55C\uAD6D \uC2DC\uAC04)`;
  const head = request.method === "HEAD";
  const key2 = head || request.method === "GET" ? snapshotKey(new URL(request.url)) : "";
  const headers = {
    ...cors,
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex",
    "Access-Control-Expose-Headers": "Retry-After",
    "Retry-After": String(Math.ceil((next - now) / 1e3)),
    "Content-Type": key2 ? "text/html; charset=utf-8" : "application/json; charset=utf-8"
  };
  if (!key2) {
    const data = {
      code: "D1_READ_LIMIT",
      retryAt: reset.toISOString(),
      error: `\uC624\uB298\uC758 \uB370\uC774\uD130\uBCA0\uC774\uC2A4 \uC77D\uAE30 \uD55C\uB3C4\uB97C \uBAA8\uB450 \uC0AC\uC6A9\uD588\uC2B5\uB2C8\uB2E4. ${when} \uC774\uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.`
    };
    return new Response(head ? null : JSON.stringify(data), { status: 503, headers });
  }
  headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
  if (env.PUBLIC_SNAPSHOT) {
    try {
      const copy = await env.PUBLIC_SNAPSHOT.get(next + ":" + key2);
      if (copy && Date.now() < next) {
        delete headers["Retry-After"];
        headers["X-AonWiki-Render"] = "read-only";
        if (key2 === "index") {
          headers["Content-Security-Policy"] = headers["Content-Security-Policy"].replace("form-action 'none'", "form-action 'self'");
          const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120);
          if (!head && query) {
            const compact = (text) => text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
            const needle = compact(query);
            let count = 0;
            return new HTMLRewriter().on("input[name=q]", { element(el) {
              el.setAttribute("value", query.replace(/["<>]/g, ""));
            } }).on("li[data-title]", { element(el) {
              if (compact(decodeURIComponent(el.getAttribute("data-title"))).includes(needle)) count++;
              else el.remove();
            } }).on("#results", { element(el) {
              el.setInnerContent(count ? `\uAC80\uC0C9 \uACB0\uACFC ${count}\uAC1C` : "\uC77C\uCE58\uD558\uB294 \uBB38\uC11C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
            } }).transform(new Response(copy, { headers }));
          }
        }
        return new Response(head ? null : copy, { status: 200, headers });
      }
    } catch {
      console.warn("Temporary public page unavailable");
    }
  }
  return new Response(head ? null : statusPage(when), { status: 503, headers });
}

// worker/src/acl-defaults.js
var aclGroupLabels = Object.freeze({
  blocked: "\uCC28\uB2E8\uB41C \uC0AC\uC6A9\uC790",
  warning: "\uACBD\uACE0",
  loginRequired: "\uB85C\uADF8\uC778 \uD5C8\uC6A9 \uCC28\uB2E8",
  warp: "WARP",
  requestBlocked: "\uD3B8\uC9D1 \uC694\uCCAD \uCC28\uB2E8"
});
var permanent = (condition, action, value = "") => ({ condition, value, action, expiresAt: null, fixed: true });
var allow = (condition, value) => permanent(condition, "allow", value);
var deny = (condition) => permanent(condition, "deny");
var inherit = (condition) => permanent(condition, "document");
var contributions = [
  deny("blocked"),
  deny("warning"),
  allow("member"),
  deny("loginRequired"),
  deny("warp"),
  allow("geoip", "KR")
];
var ordinary = {
  read: [allow("everyone")],
  edit: contributions,
  move: [allow("member")],
  delete: [allow("member")],
  create_thread: contributions,
  write_thread_comment: contributions,
  edit_request: [deny("requestBlocked"), deny("warning"), allow("member"), deny("blocked"), allow("everyone")],
  acl: [allow("admin")]
};
var aclPermissions = Object.keys(ordinary);
var inherited = [inherit("everyone")];
var ownPage = [inherit("self"), inherit("admin")];
var established = [inherit("member15")];
function defaultRules(ns, permission) {
  if (ns === "\uBB38\uC11C") return ordinary[permission];
  if (ns === "\uC0AC\uC6A9\uC790" && permission === "edit") return ownPage;
  if (ns === "\uC544\uC628\uC704\uD0A4" && (permission === "move" || permission === "delete")) return established;
  return inherited;
}

// worker/src/blocks.js
var initialized = /* @__PURE__ */ new WeakSet();
var aclGroups = new Set(Object.keys(aclGroupLabels));
async function ensureBlocks(env) {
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
  const { results } = await env.DB.prepare("PRAGMA table_info(wiki_blocks)").all();
  if (!results.some((column) => column.name === "acl_group")) {
    try {
      await env.DB.prepare("ALTER TABLE wiki_blocks ADD COLUMN acl_group TEXT NOT NULL DEFAULT 'blocked'").run();
    } catch (error) {
      if (!/duplicate column name:\s*acl_group/i.test(error.message)) throw error;
    }
  }
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_wiki_blocks_active
    ON wiki_blocks(target_type, target, expires_at) WHERE unblocked_at IS NULL`).run();
  initialized.add(env.DB);
}
function canonicalIP(input) {
  const ip = String(input || "").trim();
  if (!ip.includes(":")) {
    const parts = ip.split(".");
    return parts.length === 4 && parts.every((v) => /^(?:0|[1-9]\d{0,2})$/.test(v) && Number(v) <= 255) ? ip : "";
  }
  if (ip.length > 45 || !/^[a-f\d:.]+$/i.test(ip)) return "";
  try {
    const normalized = new URL("https://[" + ip + "]/").hostname.slice(1, -1);
    const mapped = normalized.match(/^::ffff:([a-f\d]+):([a-f\d]+)$/);
    if (mapped) {
      const octets = mapped.slice(1).map((v) => parseInt(v, 16));
      return octets.flatMap((v) => [v >> 8, v & 255]).join(".");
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
function publicReason(reason) {
  return reason.replace(/[^\s@]+@[^\s@]+/g, "[\uC774\uBA54\uC77C \uC228\uAE40]").replace(/(?:[a-f\d]*:){2,}[a-f\d:.]*|(?:\d{1,3}\.){3}\d{1,3}/gi, "[IP \uC228\uAE40]").replace(/0\d{1,2}[- ]?\d{3,4}[- ]?\d{4}/g, "[\uC5F0\uB77D\uCC98 \uC228\uAE40]");
}
var active = "unblocked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)";
var activeForViewer = `((target_type = 'user' AND target = ?) OR (target_type = 'ip' AND target = ?))
  AND ${active}`;
async function viewerBindings(request, env, user) {
  if (user?.isAdmin) return null;
  const ip = clientIP(request);
  if (!ip && !user?.username) return null;
  await ensureBlocks(env);
  return [user?.username || "", ip, (/* @__PURE__ */ new Date()).toISOString()];
}
async function activeBlock(request, env, user) {
  const bindings = await viewerBindings(request, env, user);
  if (!bindings) return null;
  return env.DB.prepare(`SELECT expires_at FROM wiki_blocks
    WHERE acl_group = 'blocked' AND ${activeForViewer}
    ORDER BY expires_at IS NULL DESC, expires_at DESC LIMIT 1`).bind(...bindings).first();
}
async function activeAclGroups(request, env, user) {
  const bindings = await viewerBindings(request, env, user);
  if (!bindings) return /* @__PURE__ */ new Set();
  const { results } = await env.DB.prepare(`SELECT acl_group FROM wiki_blocks WHERE ${activeForViewer}`).bind(...bindings).all();
  return new Set(results.map((row) => row.acl_group));
}
function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}
async function changeBlock(request, env, admin, body) {
  if (!admin?.isAdmin) reject(403, "\uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.");
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!reason || reason.length > 300) reject(400, "\uC0AC\uC720\uB97C 1~300\uC790\uB85C \uC785\uB825\uD558\uC138\uC694.");
  await ensureBlocks(env);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (request.method === "DELETE") {
    if (!Number.isSafeInteger(body.id) || body.id < 1) reject(400, "\uCC28\uB2E8 \uBC88\uD638\uB97C \uD655\uC778\uD558\uC138\uC694.");
    const result = await env.DB.prepare(`UPDATE wiki_blocks
      SET unblocked_at = ?, unblocked_by = ?, unblock_reason = ?, public_unblock_reason = ?
      WHERE id = ? AND ${active}`).bind(now, admin.username, reason, publicReason(reason), body.id, now).run();
    if (result.meta.changes !== 1) reject(409, "\uC774\uBBF8 \uC885\uB8CC\uB418\uC5C8\uAC70\uB098 \uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uCC28\uB2E8\uC785\uB2C8\uB2E4.");
    return { ok: true };
  }
  const { targetType, durationSeconds, aclGroup = "blocked" } = body;
  if (!aclGroups.has(aclGroup)) reject(400, "\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 ACL \uADF8\uB8F9\uC785\uB2C8\uB2E4.");
  if ((aclGroup === "loginRequired" || aclGroup === "warp") && targetType !== "ip") {
    reject(400, "\uB85C\uADF8\uC778 \uD5C8\uC6A9 \uCC28\uB2E8\uACFC WARP \uADF8\uB8F9\uC5D0\uB294 IP\uB9CC \uCD94\uAC00\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.");
  }
  if (durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds < 60 || durationSeconds > 31536e4)) {
    reject(400, "\uCC28\uB2E8 \uAE30\uAC04\uC740 1\uBD84\uC5D0\uC11C 3650\uC77C \uC0AC\uC774 \uB610\uB294 \uBB34\uAE30\uD55C\uC73C\uB85C \uC124\uC815\uD558\uC138\uC694.");
  }
  let target = typeof body.target === "string" ? body.target.trim() : "";
  if (targetType === "user") {
    if (!target || target.length > 20) reject(400, "\uACC4\uC815 \uC774\uB984\uC744 \uD655\uC778\uD558\uC138\uC694.");
    const user = await env.DB.prepare(`SELECT u.username, a.user_id AS admin_id FROM users u
      LEFT JOIN wiki_admins a ON a.user_id = u.id WHERE u.username = ? COLLATE NOCASE`).bind(target).first();
    if (!user) reject(404, "\uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uACC4\uC815\uC785\uB2C8\uB2E4.");
    if (user.admin_id || user.username === admin.username || user.username === "\uC544\uC628") {
      reject(403, "\uC790\uC2E0\uC774\uB098 \uAD00\uB9AC\uC790 \uACC4\uC815\uC740 \uCC28\uB2E8\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
    }
    target = user.username;
  } else if (targetType === "ip") {
    target = canonicalIP(target);
    if (!target) reject(400, "\uB2E8\uC77C IPv4 \uB610\uB294 IPv6 \uC8FC\uC18C\uB97C \uC785\uB825\uD558\uC138\uC694.");
    if (target === clientIP(request)) reject(403, "\uD604\uC7AC \uC0AC\uC6A9 \uC911\uC778 IP\uB294 \uCC28\uB2E8\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  } else {
    reject(400, "\uCC28\uB2E8 \uB300\uC0C1\uC740 \uACC4\uC815 \uB610\uB294 IP\uC5EC\uC57C \uD569\uB2C8\uB2E4.");
  }
  const expires = durationSeconds === null ? null : new Date(Date.parse(now) + durationSeconds * 1e3).toISOString();
  const memberGuard = targetType === "user" ? "AND NOT EXISTS (SELECT 1 FROM users u JOIN wiki_admins a ON a.user_id = u.id WHERE u.username = ? COLLATE NOCASE)" : "";
  const inserted = await env.DB.prepare(`INSERT INTO wiki_blocks
    (target_type, target, acl_group, public_target, reason, public_reason, created_by, created_at, expires_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM wiki_blocks WHERE target_type = ? AND target = ? AND acl_group = ? AND ${active}) ${memberGuard}`).bind(
    targetType,
    target,
    aclGroup,
    targetType === "ip" ? maskIP(target) : target,
    reason,
    publicReason(reason),
    admin.username,
    now,
    expires,
    targetType,
    target,
    aclGroup,
    now,
    ...memberGuard ? [target] : []
  ).run();
  if (inserted.meta.changes !== 1) reject(409, "\uC774\uBBF8 \uC774 \uADF8\uB8F9\uC5D0 \uC18D\uD558\uAC70\uB098 \uCD94\uAC00\uD560 \uC218 \uC5C6\uB294 \uB300\uC0C1\uC785\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uD655\uC778\uD558\uC138\uC694.");
  return { ok: true, id: inserted.meta.last_row_id };
}
async function blockHistory(env, params, isAdmin) {
  await ensureBlocks(env);
  const status = params.get("status") || "all";
  const type = params.get("targetType") || "all";
  const field = params.get("field") || "all";
  const q = (params.get("q") || "").trim().slice(0, 100).toLowerCase();
  const limit = Math.min(100, Math.max(1, parseInt(params.get("limit"), 10) || 50));
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const target = isAdmin ? "target" : "public_target";
  const reason = isAdmin ? "reason" : "public_reason";
  const release = isAdmin ? "unblock_reason" : "public_unblock_reason";
  const conditions2 = [], values = [];
  if (type === "user" || type === "ip") {
    conditions2.push("target_type = ?");
    values.push(type);
  }
  if (status === "active" || status === "ended") {
    conditions2.push(status === "active" ? active : `NOT (${active})`);
    values.push(now);
  }
  if (q) {
    const fields = {
      target: isAdmin ? [target, "public_target"] : [target],
      actor: ["created_by", "unblocked_by"],
      reason: [reason, release]
    };
    const columns = Object.hasOwn(fields, field) ? fields[field] : Object.values(fields).flat();
    conditions2.push("(" + columns.map((name) => `instr(lower(${name}), ?) > 0`).join(" OR ") + ")");
    values.push(...columns.map(() => q));
  }
  const where = conditions2.length ? " WHERE " + conditions2.join(" AND ") : "";
  const { total } = await env.DB.prepare("SELECT COUNT(*) AS total FROM wiki_blocks" + where).bind(...values).first();
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(pages, Math.max(1, parseInt(params.get("page"), 10) || 1));
  const { results } = await env.DB.prepare(`SELECT id, acl_group AS aclGroup, target_type AS targetType, ${target} AS target,
    ${reason} AS reason, ${release} AS unblockReason, created_by AS createdBy, created_at AS createdAt,
    expires_at AS expiresAt, unblocked_by AS unblockedBy, unblocked_at AS unblockedAt,
    public_target AS publicTarget, public_reason AS publicReason, public_unblock_reason AS publicUnblockReason,
    CASE WHEN unblocked_at IS NOT NULL THEN 'unblocked'
         WHEN expires_at <= ? THEN 'expired' ELSE 'active' END AS status
    FROM wiki_blocks${where} ORDER BY COALESCE(unblocked_at, created_at) DESC, id DESC LIMIT ? OFFSET ?`).bind(now, ...values, limit, (page - 1) * limit).all();
  return { type: "blocked", available: true, isAdmin, items: results, total, page, limit, pages };
}

// worker/src/acl-history.js
async function ensureAclEvents(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_acl_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL, target TEXT NOT NULL,
    permission TEXT NOT NULL, event TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_acl_events ON wiki_acl_events(scope, target, permission, id DESC)").run();
}
async function aclLog(db, scope, target, permission, before, legacy) {
  const { results } = await db.prepare(`SELECT id, event FROM wiki_acl_events
    WHERE scope = ? AND target = ? AND permission = ? AND id < ? ORDER BY id DESC LIMIT 31`).bind(scope, target, permission, before || Number.MAX_SAFE_INTEGER).all();
  const log = results.slice(0, 30).map(({ id, event }) => ({ id, ...JSON.parse(event) }));
  const hasMore = results.length > 30 || results.length === 30 && legacy.length > 0;
  if (!hasMore) log.push(...legacy);
  return { log, hasMore };
}
var actionCode = { allow: "allow", deny: "deny", namespace: "gotons", document: "gotodocument" };
var conditionCode = {
  everyone: "perm:any",
  member: "perm:member",
  admin: "perm:admin",
  anonymous: "not perm:member",
  member15: "perm:auto_verified_member",
  self: "perm:match_username_and_document_title",
  ...Object.fromEntries(Object.entries(aclGroupLabels).map(([key2, label]) => [key2, "aclgroup:" + label]))
};
function conditionName(rule) {
  const condition = rule.condition === "ip" ? "ip:\uBE44\uACF5\uAC1C" : conditionCode[rule.condition] || rule.condition + ":" + publicReason(rule.value);
  if (rule.negated && rule.condition === "anonymous") return "perm:member";
  return (rule.negated ? "not " : "") + condition;
}
var signature = (rule) => JSON.stringify([rule.condition, rule.value, rule.action, rule.expiresAt, Boolean(rule.negated)]);
function describeAclChange(permission, before, after) {
  const from = before.map(signature), to = after.map(signature);
  const removed = before.filter((_, i) => !to.includes(from[i]));
  const added = after.filter((_, i) => !from.includes(to[i]));
  const start = from.findIndex((v, i) => v !== to[i]);
  if (!removed.length && !added.length && start === -1) return null;
  let operation, label, rule;
  if (!removed.length && !added.length) {
    operation = "move";
    label = "\uC21C\uC11C \uBCC0\uACBD";
    rule = after[start];
  } else if (!removed.length && added.length === 1) {
    operation = "insert";
    label = "\uCD94\uAC00";
    rule = added[0];
  } else if (!added.length && removed.length === 1) {
    operation = "delete";
    label = "\uC0AD\uC81C";
    rule = removed[0];
  } else if (removed.length === 1 && added.length === 1) {
    operation = "update";
    label = "\uC218\uC815";
    rule = added[0];
  } else {
    return { summary: "\uADDC\uCE59 \uC77C\uAD04 \uBCC0\uACBD", description: "update," + permission + ",\uADDC\uCE59 " + after.length + "\uAC1C\uB85C ACL \uBCC0\uACBD" };
  }
  const summary = "\uADDC\uCE59 " + label + " \xB7 " + conditionName(rule);
  const condition = conditionName(rule);
  const particle = /[가-힣]$/.test(condition) && (condition.charCodeAt(condition.length - 1) - 44032) % 28 === 0 ? "\uB85C" : "\uC73C\uB85C";
  const description = [operation, permission, actionCode[rule.action], condition].join(",") + particle + " ACL \uBCC0\uACBD";
  return { summary, description };
}
function recordAclChange(db, scope, target, permission, event) {
  const { user, at, reason, description } = event;
  const writes = [
    db.prepare(`INSERT INTO wiki_acl_events (scope, target, permission, event)
      SELECT ?, ?, ?, ? WHERE changes() = 1`).bind(scope, target, permission, JSON.stringify(event))
  ];
  if (scope !== "document") return writes;
  writes.push(db.prepare(`WITH live AS (
      SELECT content, updated_at FROM pages WHERE title = ?1
    ), last AS (
      SELECT content, is_deleted FROM revisions WHERE title = ?1 ORDER BY id DESC LIMIT 1
    ), snapshots AS (
      SELECT 0 AS seq, content, '\uC544\uC628\uC704\uD0A4' AS editor, updated_at AS stamp,
        'ACL \uBCC0\uACBD \uC804 \uC6D0\uBB38 \uBCF4\uC874' AS summary, 0 AS deleted, NULL AS metadata FROM live
      WHERE NOT EXISTS (SELECT 1 FROM last WHERE last.is_deleted = 0 AND last.content = live.content)
      UNION ALL
      SELECT 1, content, ?2, ?3, ?4, 0, ?5 FROM live
      UNION ALL
      SELECT 1, '', ?2, ?3, ?4, 1, ?5 FROM last WHERE is_deleted = 1 AND NOT EXISTS (SELECT 1 FROM live)
    )
    INSERT INTO revisions (title, content, editor, created_at, summary, is_deleted, acl_change)
    SELECT ?1, content, editor, stamp, summary, deleted, metadata
    FROM snapshots WHERE changes() = 1 ORDER BY seq`).bind(
    target,
    user,
    at,
    description + (reason ? " \xB7 " + reason : ""),
    JSON.stringify({ scope, permission, description, reason })
  ));
  return writes;
}

// worker/src/acl.js
var conditions = ["everyone", "member", "anonymous", "admin", "user", "ip", "geoip", "self", "member15", ...Object.keys(aclGroupLabels)];
var initialized2 = /* @__PURE__ */ new WeakSet();
function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
async function ensureAclSchema(db) {
  if (initialized2.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_acl (
    scope TEXT NOT NULL, target TEXT NOT NULL, permission TEXT NOT NULL,
    rules TEXT NOT NULL, version INTEGER NOT NULL, log TEXT NOT NULL,
    PRIMARY KEY(scope, target, permission)
  )`).run();
  await ensureAclEvents(db);
  initialized2.add(db);
}
function withProtection(level, custom) {
  if (level !== "admin" && level !== "registered") return custom;
  const condition = level === "admin" ? "admin" : "member";
  return custom.length ? [{ ...permanent(condition, "deny"), negated: true }, ...custom] : [permanent(condition, "namespace")];
}
function activeRules(raw, now) {
  const rules2 = JSON.parse(raw).filter((rule) => !rule.expiresAt || Date.parse(rule.expiresAt) > now);
  if (rules2.length === 1 && rules2[0].fixed && rules2[0].negated) {
    return [permanent(rules2[0].condition, "namespace")];
  }
  return rules2;
}
function writeAcl(db, scope, target, permission, rules2, version, requirePage = false) {
  return db.prepare(`INSERT INTO wiki_acl (scope, target, permission, rules, version, log)
    SELECT ?1, ?2, ?3, ?4, ?5 + 1, '[]'
    WHERE (?6 = 0 OR EXISTS (SELECT 1 FROM pages WHERE title = ?2))
      AND (?5 = 0 OR EXISTS (
        SELECT 1 FROM wiki_acl WHERE scope = ?1 AND target = ?2 AND permission = ?3 AND version = ?5))
    ON CONFLICT(scope, target, permission) DO UPDATE SET
      rules = excluded.rules, version = excluded.version WHERE wiki_acl.version = ?5`).bind(scope, target, permission, JSON.stringify(rules2), version, requirePage ? 1 : 0);
}
async function setPageProtection(db, title, level, reason, user) {
  await ensureAclSchema(db);
  const prior = await db.prepare(`SELECT p.level, p.reason, a.rules, coalesce(a.version, 0) AS version
    FROM pages w LEFT JOIN page_protections p ON p.title = w.title
    LEFT JOIN wiki_acl a ON a.scope = 'document' AND a.target = w.title AND a.permission = 'edit'
    WHERE w.title = ?`).bind(title).first();
  if (!prior) fail(404, "\uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  const now = Date.now();
  const stored = activeRules(prior.rules || "[]", now);
  if ((prior.level || "none") === level && (level === "none" || stored[0]?.fixed && prior.reason === reason)) {
    return { level, reason: prior.reason || "" };
  }
  const custom = stored.filter((rule) => !rule.fixed);
  const before = withProtection(prior.level, custom);
  const after = withProtection(level, custom);
  const at = new Date(now).toISOString();
  const label = { none: "\uBCF4\uD638 \uD574\uC81C", registered: "\uB85C\uADF8\uC778\uB41C \uC0AC\uC6A9\uC790", admin: "\uAD00\uB9AC\uC790" }[level];
  const event = {
    user,
    at,
    count: after.length,
    version: prior.version + 1,
    before,
    after,
    summary: "\uD3B8\uC9D1 \uBCF4\uD638 \xB7 " + label,
    description: "\uD3B8\uC9D1 ACL \uBCC0\uACBD \xB7 " + label,
    reason: publicReason(reason)
  };
  const write = writeAcl(db, "document", title, "edit", after, prior.version, true);
  const metadata = level === "none" ? db.prepare("DELETE FROM page_protections WHERE title = ? AND changes() = 1").bind(title) : db.prepare(`INSERT INTO page_protections (title, level, reason, protected_by, updated_at)
        SELECT ?, ?, ?, ?, ? WHERE changes() = 1
        ON CONFLICT(title) DO UPDATE SET level = excluded.level, reason = excluded.reason,
          protected_by = excluded.protected_by, updated_at = excluded.updated_at`).bind(title, level, reason, user, at);
  const [saved] = await db.batch([write, metadata, ...recordAclChange(db, "document", title, "edit", event)]);
  if (!saved.meta.changes) fail(409, "\uBB38\uC11C\uB098 ACL\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uB2E4\uC2DC \uD655\uC778\uD558\uC138\uC694.");
  return { level, reason: level === "none" ? "" : reason, protectedBy: user, updatedAt: at };
}
function normalizeRule(input, scope, ns, now) {
  const { condition, action } = input || {};
  if (!conditions.includes(condition)) fail(400, "\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 ACL \uC870\uAC74\uC785\uB2C8\uB2E4.");
  const delegate = scope === "document" ? action === "namespace" : ns !== "\uBB38\uC11C" && action === "document";
  if (!["allow", "deny"].includes(action) && !delegate) {
    fail(400, "\uC62C\uBC14\uB978 ACL \uB3D9\uC791\uC744 \uC120\uD0DD\uD558\uC138\uC694.");
  }
  let value = String(input.value ?? "").trim();
  if (condition === "user") {
    if (!value || value.length > 64 || /[\s\u0000-\u001f]/.test(value)) fail(400, "\uACC4\uC815 \uC774\uB984\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
  } else if (condition === "ip") {
    value = canonicalIP(value);
    if (!value) fail(400, "IPv4 \uB610\uB294 IPv6 \uC8FC\uC18C\uB97C \uC785\uB825\uD558\uC138\uC694.");
  } else if (condition === "geoip") {
    value = value.toUpperCase();
    if (!/^[A-Z]{2}$/.test(value)) fail(400, "\uB450 \uAE00\uC790 \uAD6D\uAC00 \uCF54\uB4DC\uB97C \uC785\uB825\uD558\uC138\uC694.");
  } else value = "";
  let expiresAt = null;
  if (input.expiresAt != null && input.expiresAt !== "") {
    const stamp = typeof input.expiresAt === "string" ? Date.parse(input.expiresAt) : NaN;
    if (!Number.isFinite(stamp) || stamp <= now) fail(400, "\uB9CC\uB8CC \uC2DC\uAC01\uC740 \uD604\uC7AC\uBCF4\uB2E4 \uB098\uC911\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.");
    expiresAt = new Date(stamp).toISOString();
  }
  if (input.negated != null && typeof input.negated !== "boolean") fail(400, "\uC870\uAC74 \uC77C\uCE58 \uC5EC\uBD80\uB97C \uD655\uC778\uD558\uC138\uC694.");
  return { condition, value, action, expiresAt, ...input.negated ? { negated: true } : {} };
}
function matches(rule, viewer, title) {
  return matchesCondition(rule, viewer, title) !== Boolean(rule.negated);
}
function matchesCondition(rule, viewer, title) {
  switch (rule.condition) {
    case "everyone":
      return true;
    case "admin":
      return !!viewer.admin;
    case "member":
      return !!viewer.username;
    case "member15":
      return viewer.member15;
    case "self":
      return !!viewer.username && /^(사용자|user):/i.test(title) && title.slice(title.indexOf(":") + 1).toLowerCase() === viewer.username.toLowerCase();
    case "anonymous":
      return !viewer.username;
    case "user":
      return viewer.username?.toLowerCase() === rule.value.toLowerCase();
    case "ip":
      return viewer.ip === rule.value;
    case "geoip":
      return viewer.country === rule.value;
    default:
      return viewer.groups.has(rule.condition);
  }
}
function key(scope, target, permission) {
  return JSON.stringify([scope, target, permission]);
}
async function loadAcl(env, request, namespace, getUser, getTitles) {
  const db = env.DB;
  await ensureAclSchema(db);
  const { results } = await db.prepare("SELECT scope, target, permission, rules FROM wiki_acl WHERE rules <> '[]'").all();
  const now = Date.now();
  const entries = /* @__PURE__ */ new Map();
  const readDocuments = /* @__PURE__ */ new Set();
  const readNamespaces = /* @__PURE__ */ new Set(["\uBB38\uC11C"]);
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
  const viewer = {
    username: user?.username,
    admin: user?.isAdmin,
    member15: Date.parse(user?.joinedAt) <= now - 15 * 864e5,
    ip: canonicalIP(request.headers.get("CF-Connecting-IP")),
    country: request.cf?.country || "",
    groups: await activeAclGroups(request, env, user)
  };
  const namespaceRules = (ns, permission) => entries.get(key("namespace", ns, permission)) || defaultRules(ns, permission);
  function allowed(title, permission) {
    if (viewer.admin) return true;
    if (permission === "acl") return false;
    if (permission !== "read" && viewer.groups.has("blocked")) return false;
    if ((permission === "move" || permission === "delete") && !viewer.username) return false;
    const first = (rules2) => rules2.find((rule) => matches(rule, viewer, title))?.action;
    const local = entries.get(key("document", title, permission));
    if (local) {
      const action2 = first(local);
      if (action2 !== "namespace") return action2 === "allow";
    }
    const ns = namespace(title);
    const action = first(namespaceRules(ns, permission));
    return action === "document" && ns !== "\uBB38\uC11C" ? first(namespaceRules("\uBB38\uC11C", permission)) === "allow" : action === "allow";
  }
  const canRead = (title) => !restricted || allowed(title, "read");
  const unconditional = (rule) => rule?.condition === "everyone" && !rule.negated && rule.action;
  function publicNamespaceRead(ns) {
    const action = unconditional(namespaceRules(ns, "read")[0]);
    return action === "document" && ns !== "\uBB38\uC11C" ? unconditional(namespaceRules("\uBB38\uC11C", "read")[0]) === "allow" : action === "allow";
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
    const titles = /* @__PURE__ */ new Set();
    const documentsOnly = [...readNamespaces].every(publicNamespaceRead);
    if (documentsOnly) {
      for (const title of readDocuments) if (!canRead(title)) titles.add(title);
      if (!titles.size) return titles;
    }
    const rows = documentsOnly ? await getTitles(titles) : await getTitles();
    for (const { title, alias } of rows) {
      const hidden = !canRead(title);
      if (hidden) titles.add(title);
      if (alias && (hidden || !canRead(alias))) titles.add(alias);
    }
    return titles;
  }
  let excluded;
  async function deniedTitles() {
    if (!restricted || viewer.admin) return /* @__PURE__ */ new Set();
    if (!excluded) excluded = collectDeniedTitles();
    return excluded;
  }
  function requirePermission(title, permission) {
    if (!canRead(title) || !allowed(title, permission)) fail(403, "\uBB38\uC11C ACL\uC5D0 \uB530\uB77C \uC774 \uC791\uC5C5\uC744 \uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  }
  async function describe(title, scope, permission, protection, change, beforeId) {
    if (!title || !["document", "namespace"].includes(scope) || !aclPermissions.includes(permission)) {
      fail(400, "\uBB38\uC11C\uBA85\uACFC ACL \uC885\uB958\uB97C \uD655\uC778\uD558\uC138\uC694.");
    }
    const ns = namespace(title);
    const target = scope === "document" ? title : ns;
    const canManage = !!viewer.admin && permission !== "acl";
    if (change && !canManage) fail(403, "ACL \uBCC0\uACBD\uC740 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC740 \uACE0\uC815\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4.");
    const record = await db.prepare("SELECT version, log, rules FROM wiki_acl WHERE scope = ? AND target = ? AND permission = ?").bind(scope, target, permission).first();
    let version = record?.version ?? 0;
    const legacy = record ? JSON.parse(record.log) : [];
    const main = title === FRONT_PAGE || title === "\uB300\uBB38";
    const level = main ? "admin" : protection?.level;
    const editLevel = scope === "document" && permission === "edit" ? level : null;
    const stored = record ? activeRules(record.rules, now) : [];
    let rules2 = withProtection(editLevel, stored.filter((rule) => !rule.fixed));
    if (change) {
      if (change.version !== version) fail(409, "ACL\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uB2E4\uC2DC \uD655\uC778\uD558\uC138\uC694.");
      if (!Array.isArray(change.rules) || change.rules.length > 100) fail(400, "\uADDC\uCE59\uC740 \uCD5C\uB300 100\uAC1C\uAE4C\uC9C0 \uB4F1\uB85D\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.");
      const before = rules2;
      if (change.reason != null && (typeof change.reason !== "string" || change.reason.length > 150)) {
        fail(400, "\uBCC0\uACBD \uC0AC\uC720\uB294 150\uC790 \uC774\uD558\uB85C \uC785\uB825\uD558\uC138\uC694.");
      }
      rules2 = change.rules.map((rule) => normalizeRule(rule, scope, ns, now));
      const seen = /* @__PURE__ */ new Set();
      for (const rule of rules2) {
        const identity = (rule.negated ? "!" : "") + rule.condition + ":" + rule.value.toLowerCase();
        if (seen.has(identity)) fail(400, "\uAC19\uC740 \uC870\uAC74\uC758 \uADDC\uCE59\uC774 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4.");
        seen.add(identity);
      }
      const details = describeAclChange(permission, before.filter((rule) => !rule.fixed), rules2);
      rules2 = withProtection(editLevel, rules2);
      if (details) {
        const event = {
          ...details,
          user: user.username,
          at: new Date(now).toISOString(),
          count: rules2.length,
          reason: publicReason(change.reason?.trim() || ""),
          version: version + 1,
          before,
          after: rules2
        };
        const write = writeAcl(db, scope, target, permission, rules2, version);
        const [saved] = await db.batch([write, ...recordAclChange(db, scope, target, permission, event)]);
        if (!saved.meta.changes) fail(409, "\uB2E4\uB978 \uAD00\uB9AC\uC790\uAC00 \uBA3C\uC800 \uBCC0\uACBD\uD588\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uB2E4\uC2DC \uD655\uC778\uD558\uC138\uC694.");
        version++;
        entries.set(key(scope, target, permission), rules2.length ? rules2 : void 0);
        if (permission === "read") restricted = true;
      }
    }
    const history = canManage ? await aclLog(db, scope, target, permission, beforeId, legacy) : { log: [], hasMore: false };
    const effective = !rules2.length && scope === "namespace" ? defaultRules(ns, permission) : rules2;
    const canEdit = canRead(title) && allowed(title, "edit") && (viewer.admin || level !== "admin" && (level !== "registered" || !!viewer.username));
    return {
      title,
      namespace: ns,
      scope,
      permission,
      version,
      canManage,
      canEdit,
      canRead: canRead(title),
      canRequest: canRead(title) && allowed(title, "edit_request"),
      rules: effective.map((rule) => rule.condition === "ip" && !viewer.admin ? { ...rule, value: "\uBE44\uACF5\uAC1C" } : rule),
      fixedProtection: level || "none",
      protectionReason: protection?.reason || "",
      main,
      ...history
    };
  }
  return { restricted, canRead, publicRead, deniedTitles, allowed, requirePermission, describe, user };
}

// worker/src/admin-roles.js
var OWNER_NAME = "\uC544\uC628";
function reject2(status, message) {
  throw Object.assign(new Error(message), { status });
}
async function adminRoles(env, actor, change) {
  if (!actor?.canManageAdmins) reject2(403, "\uC0AC\uC774\uD2B8 \uC18C\uC720\uC790\uB9CC \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC744 \uAD00\uB9AC\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.");
  const db = env.DB;
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_admin_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('grant', 'revoke')),
    actor TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();
  if (!change) {
    const admins = await db.prepare(`SELECT u.username, a.granted_at AS grantedAt, a.granted_by AS grantedBy
      FROM wiki_admins a JOIN users u ON u.id = a.user_id
      ORDER BY u.username = ? DESC, a.granted_at DESC, u.username`).bind(OWNER_NAME).all();
    const history = await db.prepare(`SELECT username, action, actor, created_at AS createdAt
      FROM wiki_admin_history ORDER BY id DESC LIMIT 50`).all();
    return {
      admins: admins.results.map((admin) => ({
        ...admin,
        canRevoke: admin.username !== OWNER_NAME && admin.username !== actor.username
      })),
      history: history.results
    };
  }
  const { action } = change;
  const name = typeof change.username === "string" ? change.username.trim() : "";
  if (!["grant", "revoke"].includes(action)) reject2(400, "\uAD8C\uD55C \uBCC0\uACBD \uC791\uC5C5\uC744 \uD655\uC778\uD558\uC138\uC694.");
  if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(name)) reject2(400, "\uAC00\uC785\uD55C \uD68C\uC6D0\uC758 \uACC4\uC815 \uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694.");
  const target = await db.prepare("SELECT id, username FROM users WHERE username = ? COLLATE NOCASE").bind(name).first();
  if (!target) reject2(404, "\uD574\uB2F9 \uC774\uB984\uC73C\uB85C \uAC00\uC785\uD55C \uD68C\uC6D0\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");
  if (target.username === OWNER_NAME || target.username === actor.username) {
    reject2(403, "\uC18C\uC720\uC790\uB098 \uC790\uC2E0\uC758 \uAD8C\uD55C\uC740 \uBCC0\uACBD\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const grant = action === "grant";
  if (grant) await ensureBlocks(env);
  const mutation = grant ? db.prepare(`INSERT INTO wiki_admins (user_id, granted_at, granted_by)
        SELECT ?, ?, ? WHERE NOT EXISTS (
          SELECT 1 FROM wiki_blocks WHERE target_type = 'user' AND target = ?
          AND unblocked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)
        ) ON CONFLICT(user_id) DO NOTHING`).bind(target.id, now, actor.username, target.username, now) : db.prepare("DELETE FROM wiki_admins WHERE user_id = ?").bind(target.id);
  const [result] = await db.batch([
    mutation,
    db.prepare(`INSERT INTO wiki_admin_history (user_id, username, action, actor, created_at)
      SELECT ?, ?, ?, ?, ? WHERE changes() = 1`).bind(target.id, target.username, action, actor.username, now)
  ]);
  if (!result.meta.changes) {
    if (!grant) reject2(409, "\uC774\uBBF8 \uC77C\uBC18 \uD68C\uC6D0\uC778 \uACC4\uC815\uC785\uB2C8\uB2E4.");
    const existing = await db.prepare("SELECT 1 FROM wiki_admins WHERE user_id = ?").bind(target.id).first();
    reject2(409, existing ? "\uC774\uBBF8 \uAD00\uB9AC\uC790\uC778 \uACC4\uC815\uC785\uB2C8\uB2E4." : "\uCC28\uB2E8\uB41C \uD68C\uC6D0\uC5D0\uAC8C\uB294 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC744 \uBD80\uC5EC\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  }
  return { ok: true, username: target.username, action };
}

// worker/src/stars.js
var initialized3 = /* @__PURE__ */ new WeakSet();
async function ensureStars(db) {
  if (initialized3.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS page_stars (
    user_id TEXT NOT NULL, title TEXT NOT NULL, starred_at TEXT NOT NULL,
    PRIMARY KEY (user_id, title)
  ) WITHOUT ROWID`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_page_stars_title ON page_stars(title)").run();
  initialized3.add(db);
}
async function starSummary(db, title, user) {
  await ensureStars(db);
  const row = await db.prepare(`SELECT
    (SELECT count(*) FROM page_stars WHERE title = ?) AS starCount,
    EXISTS (SELECT 1 FROM page_stars WHERE user_id = ? AND title = ?) AS starred`).bind(title, user?.id ?? null, title).first();
  return { starCount: row.starCount, starred: Boolean(row.starred) };
}
async function setStar(db, title, user, starred) {
  await ensureStars(db);
  if (starred) {
    await db.prepare(`INSERT OR IGNORE INTO page_stars (user_id, title, starred_at)
      SELECT ?, title, ? FROM pages WHERE title = ?`).bind(user.id, (/* @__PURE__ */ new Date()).toISOString(), title).run();
  } else {
    await db.prepare("DELETE FROM page_stars WHERE user_id = ? AND title = ?").bind(user.id, title).run();
  }
}
async function listStars(env, user) {
  const db = env.DB;
  await ensureStars(db);
  const { results } = await db.prepare(`SELECT s.title, s.starred_at AS starredAt,
    COALESCE(p.updated_at, (SELECT created_at FROM revisions
      WHERE title = s.title AND acl_change IS NULL ORDER BY id DESC LIMIT 1), s.starred_at) AS updatedAt,
    p.title IS NULL AS deleted,
    (SELECT count(*) FROM page_stars other WHERE other.title = s.title) AS count
    FROM page_stars s LEFT JOIN pages p ON p.title = s.title
    WHERE s.user_id = ?
    ORDER BY updatedAt DESC, starredAt DESC, s.title`).bind(user.id).all();
  return results.filter((row) => !env.acl || env.acl.canRead(row.title)).map((row) => ({ ...row, deleted: Boolean(row.deleted) }));
}

// worker/src/spelling-text.js
function mapPlainText(source, transform) {
  const text = String(source ?? "");
  const n = text.length;
  const parts = [];
  const address = /(?:[a-z][a-z\d+.-]{0,20}:\/\/|\/\/|www\.|mailto:)(?:[^\s<>{}\[\]|\x60"']|'(?!'))+|(?<![\p{L}\d_.+%-])[\p{L}\d_.+%-]+@(?:[\p{L}\d-]+\.)+[\p{L}]{2,}/iuy;
  const bareUrl = /(?<![\p{L}\d_.-])(?:(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?::\d+)?[/?#]|\/(?:w|image|files|media)\/)(?:[^\s<>{}\[\]|\x60"']|'(?!'))*/iuy;
  const comparison = /(?<=\d[ \t]*)<=?[ \t]*(?=[+-]?\d)|(?<=[a-z\d)][ \t])<=?[ \t](?=[a-z\d(])/iy;
  const mention = /(?<![\p{L}\d_.+%-])@[\p{L}\d_-]{1,20}(?=[ \t,.;:!?)\r\n]|$)/uy;
  const directive = /#(?:redirect|넘겨주기|리다이렉트)(?=\s|$)/iy;
  const tag = /<(\/?)(code|pre|nowiki|syntaxhighlight|source|script|style|math|textarea|kbd|samp|tt)(?=[\s/>])/ig;
  const syntax = /(?:'{2,}|__|~~|--|\^\^|,,|[|=*>\r\n\]]+|&(?:#\d+|#x[\da-f]+|[a-z]+);)/iy;
  const quotes = /* @__PURE__ */ new Map([['"', '"'], ["'", "'"], ["\u201C", "\u201D"], ["\u2018", "\u2019"], ["\u300C", "\u300D"], ["\u300E", "\u300F"]]);
  function delimited(i, open, close) {
    let depth = 1;
    i += open.length;
    while (i < n) {
      if (text[i] === "\\") i += 2;
      else if (open !== close && text.startsWith(open, i)) {
        depth++;
        i += open.length;
      } else if (text.startsWith(close, i)) {
        i += close.length;
        if (!--depth) return i;
      } else i++;
    }
    return n;
  }
  function fence(i) {
    const mark = text[i];
    let end = i + 1;
    while (text[end] === mark) end++;
    const size = end - i;
    while (end < n) {
      const start2 = text.indexOf(mark, end);
      if (start2 === -1) return n;
      end = start2 + 1;
      while (text[end] === mark) end++;
      if (end - start2 === size || size >= 3 && end - start2 > size) return end;
    }
    return n;
  }
  function tagEnd(i) {
    let quote;
    for (; i < n; i++) {
      if (quote) {
        if (text[i] === quote) quote = null;
      } else if (text[i] === '"' || text[i] === "'") quote = text[i];
      else if (text[i] === ">") return i + 1;
    }
    return n;
  }
  function angle(i) {
    if (text.startsWith("<!--", i)) {
      const end2 = text.indexOf("-->", i + 4);
      return end2 < 0 ? n : end2 + 3;
    }
    let end = tagEnd(i + 1);
    tag.lastIndex = 0;
    const opening = tag.exec(text.slice(i, i + 18));
    if (!opening || opening.index || opening[1] || text[end - 2] === "/") return end;
    const name = opening[2].toLowerCase();
    let depth = 1;
    while (end < n) {
      tag.lastIndex = end;
      const next = tag.exec(text);
      if (!next) break;
      end = tagEnd(tag.lastIndex);
      if (next[2].toLowerCase() !== name || text[end - 2] === "/") continue;
      depth += next[1] ? -1 : 1;
      if (!depth) return end;
    }
    return n;
  }
  function protectedEnd(i) {
    const c = text[i];
    if (c === "\\") return Math.min(n, i + 2);
    if (c === "<") {
      comparison.lastIndex = i;
      return comparison.test(text) ? comparison.lastIndex : angle(i);
    }
    if (c === "`" || text.startsWith("~~~", i)) return fence(i);
    if (text.startsWith("{{{", i)) return delimited(i, "{{{", "}}}");
    if (text.startsWith("{{", i)) return delimited(i, "{{", "}}");
    if (brackets) return i;
    if (quotes.has(c) && !(c === "'" && (text[i + 1] === "'" || /[a-z]/i.test(text[i - 1] || "")))) {
      const close = quotes.get(c);
      for (i++; i < n && text[i] !== "\n" && text[i] !== "\r"; i++) {
        if (text[i] === close) return i + 1;
        if (text[i] === "\\") i++;
      }
      return Math.min(i, n);
    }
    if (c === "@") {
      mention.lastIndex = i;
      if (mention.test(text)) {
        const end = mention.lastIndex;
        if (!i || /[\r\n]/.test(text[i - 1]) || /[ \t,.;:!?)]/.test(text[end] || "")) {
          let j = end;
          while (j < n && !/[@\r\n]/.test(text[j])) j++;
          if (text[j] !== "@" || /\s/.test(text[j - 1]) && /[\p{L}\d_-]/u.test(text[j + 1] || "")) return end;
        }
      }
      return delimited(i, "@", "@");
    }
    if (c === "#") {
      directive.lastIndex = i;
      if (text.startsWith("##", i) || directive.test(text)) {
        while (i < n && text[i] !== "\n" && text[i] !== "\r") i++;
        return i;
      }
    }
    address.lastIndex = i;
    if (address.test(text)) return address.lastIndex;
    bareUrl.lastIndex = i;
    return bareUrl.test(text) ? bareUrl.lastIndex : i;
  }
  function prose(start2, end) {
    if (end <= start2) return;
    const value = text.slice(start2, end);
    parts.push(/\S/.test(value) ? transform(value, start2) : value);
  }
  let start = 0, brackets = 0;
  for (let i = 0; i < n; ) {
    let end = protectedEnd(i);
    if (end === i) {
      if (text[i] === "[") {
        brackets++;
        end++;
      } else if (brackets) {
        if (text[i] === "]") brackets--;
        end++;
      } else {
        syntax.lastIndex = i;
        if (syntax.test(text)) end = syntax.lastIndex;
        else {
          i++;
          continue;
        }
      }
    }
    prose(start, i);
    parts.push(text.slice(i, end));
    i = start = end;
  }
  prose(start, n);
  return parts.join("");
}

// worker/src/spelling-bot.js
var SPELLING_BOT = "\uB9DE\uCDA4\uBC95 \uBD07";
var wordStart = /(?<![\p{L}\p{N}_])/u.source;
var wordEnd = /(?![\p{L}\p{N}_])/u.source;
function words(entries, before = wordStart, after = wordEnd) {
  const keys = Object.keys(entries).sort((a, b) => b.length - a.length);
  return [new RegExp(before + "(?:" + keys.join("|") + ")" + after, "u"), (word) => entries[word]];
}
var rules = [
  words({
    "\uC54A\uB418\uC694": "\uC548 \uB3FC\uC694",
    "\uC548\uB418\uC694": "\uC548 \uB3FC\uC694",
    "\uC54A\uB3FC\uC694": "\uC548 \uB3FC\uC694",
    "\uC54A\uB3FC": "\uC548 \uB3FC",
    "\uC54A\uB429\uB2C8\uB2E4": "\uC548 \uB429\uB2C8\uB2E4",
    "\uC54A\uB41C\uB2E4": "\uC548 \uB41C\uB2E4",
    "\uC54A\uB418": "\uC548 \uB3FC",
    "\uC548\uB40D\uB2C8\uB2E4": "\uC548 \uB429\uB2C8\uB2E4",
    "\uC544\uB2C8\uC608\uC694": "\uC544\uB2C8\uC5D0\uC694",
    "\uBB50\uC5D0\uC694": "\uBB50\uC608\uC694",
    "\uBB50\uC608\uC5EC": "\uBB50\uC608\uC694",
    "\uAC70\uC5D0\uC694": "\uAC70\uC608\uC694",
    "\uC660\uC77C": "\uC6EC\uC77C",
    "\uC6EC\uC9C0": "\uC660\uC9C0",
    "\uB3C4\uB370\uCCB4": "\uB3C4\uB300\uCCB4",
    "\uB3C4\uB300\uCC44": "\uB3C4\uB300\uCCB4",
    "\uACF0\uACF0\uD788": "\uACF0\uACF0\uC774",
    "\uAF3C\uAF3C\uC774": "\uAF3C\uAF3C\uD788",
    "\uC77C\uC77C\uD788": "\uC77C\uC77C\uC774",
    "\uAE68\uB057\uD788": "\uAE68\uB057\uC774",
    "\uC77C\uCC0C\uAE30": "\uC77C\uCC0D\uC774",
    "\uC5B4\uB5A1\uAC8C": "\uC5B4\uB5BB\uAC8C",
    "\uC5B4\uB5BB\uCF00": "\uC5B4\uB5BB\uAC8C",
    "\uC624\uB79C\uB9CC\uC5D0\uC694": "\uC624\uB79C\uB9CC\uC774\uC5D0\uC694",
    "\uC624\uB7AB\uB9CC\uC774\uC5D0\uC694": "\uC624\uB79C\uB9CC\uC774\uC5D0\uC694",
    "\uC5B4\uCA0B\uB4E0": "\uC5B4\uCA0C\uB4E0",
    "\uC5B4\uCA0B\uB358": "\uC5B4\uCA0C\uB4E0",
    "\uC544\uBB4F\uB4E0": "\uC544\uBB34\uD2BC",
    "\uD568\uBD80\uB7EC": "\uD568\uBD80\uB85C",
    "\uC660\uB9CC\uD07C": "\uC6EC\uB9CC\uD07C",
    "\uC54A\uB155\uD558\uC138\uC694": "\uC548\uB155\uD558\uC138\uC694",
    "\uC548\uB155 \uD558\uC138\uC694": "\uC548\uB155\uD558\uC138\uC694",
    "\uC548\uB155 \uD558\uC2ED\uB2C8\uAE4C": "\uC548\uB155\uD558\uC2ED\uB2C8\uAE4C",
    "\uAC10\uC0AC \uD569\uB2C8\uB2E4": "\uAC10\uC0AC\uD569\uB2C8\uB2E4",
    "\uC8C4\uC1A1 \uD569\uB2C8\uB2E4": "\uC8C4\uC1A1\uD569\uB2C8\uB2E4",
    "\uAC10\uC0AC\uD568\uB2C8\uB2E4": "\uAC10\uC0AC\uD569\uB2C8\uB2E4",
    "\uC8C4\uC1A1\uD568\uB2C8\uB2E4": "\uC8C4\uC1A1\uD569\uB2C8\uB2E4",
    "\uAC10\uC0AC\uD569\uB2C8\uB514": "\uAC10\uC0AC\uD569\uB2C8\uB2E4",
    "\uBC18\uAC11\uC2B4\uB2C8\uB2E4": "\uBC18\uAC11\uC2B5\uB2C8\uB2E4",
    "\uC548\uB155\uD558\uC2ED\uB2C8\uAC00": "\uC548\uB155\uD558\uC2ED\uB2C8\uAE4C",
    "\uBD5C\uC5B4\uC694": "\uBD40\uC5B4\uC694",
    "\uBD5C\uC2B5\uB2C8\uB2E4": "\uBD40\uC2B5\uB2C8\uB2E4",
    "\uC788\uC2B4\uB2C8\uB2E4": "\uC788\uC2B5\uB2C8\uB2E4",
    "\uC5C6\uC2B4\uB2C8\uB2E4": "\uC5C6\uC2B5\uB2C8\uB2E4"
  }),
  // Nouns that can be followed by a particle and misspelled predicate stems.
  words({
    "\uBA87\uC77C\uC804": "\uBA70\uCE60 \uC804",
    "\uBA87\uC77C\uD6C4": "\uBA70\uCE60 \uD6C4",
    "\uBA87\uC77C\uB4A4": "\uBA70\uCE60 \uB4A4",
    "\uBA87\uC77C\uB3D9\uC548": "\uBA70\uCE60 \uB3D9\uC548",
    "\uBA70\uCE60\uC804": "\uBA70\uCE60 \uC804",
    "\uBA70\uCE60\uD6C4": "\uBA70\uCE60 \uD6C4",
    "\uBA70\uCE60\uB4A4": "\uBA70\uCE60 \uB4A4",
    "\uBA70\uCE60\uB3D9\uC548": "\uBA70\uCE60 \uB3D9\uC548",
    "\uBA87\uC77C": "\uBA70\uCE60",
    "\uC624\uB7AB\uB9CC": "\uC624\uB79C\uB9CC",
    "\uC624\uB79C\uB9CC\uC774\uC600": "\uC624\uB79C\uB9CC\uC774\uC5C8",
    "\uC624\uB7AB\uB9CC\uC774\uC600": "\uC624\uB79C\uB9CC\uC774\uC5C8",
    "\uC5ED\uD65C": "\uC5ED\uD560",
    "\uB9DE\uCDA4\uBEE1": "\uB9DE\uCDA4\uBC95",
    "\uB9DF\uCDA4\uBC95": "\uB9DE\uCDA4\uBC95",
    "\uB9C8\uCDA4\uBC95": "\uB9DE\uCDA4\uBC95",
    "\uB744\uC5EC\uC4F0\uAE30": "\uB744\uC5B4\uC4F0\uAE30",
    "\uB6F0\uC5B4\uC4F0\uAE30": "\uB744\uC5B4\uC4F0\uAE30",
    "\uB744\uC5B4 \uC4F0\uAE30": "\uB744\uC5B4\uC4F0\uAE30",
    "\uC5B4\uC758\uC5C6": "\uC5B4\uC774\uC5C6",
    "\uC5B4\uC758 \uC5C6": "\uC5B4\uC774\uC5C6",
    "\uC5B4\uB5BB\uD558": "\uC5B4\uB5A1\uD558",
    "\uC5B4\uB5BB\uD588": "\uC5B4\uB5A1\uD588",
    "\uC544\uB2C8\uC600": "\uC544\uB2C8\uC5C8",
    "\uC5B4\uC9DC\uD53C": "\uC5B4\uCC28\uD53C",
    "\uC5B4\uB290\uC138": "\uC5B4\uB290\uC0C8",
    "\uBA87\uB144": "\uBA87 \uB144",
    "\uBA87\uC2DC\uAC04": "\uBA87 \uC2DC\uAC04",
    "\uBA87\uAC1C\uC6D4": "\uBA87 \uAC1C\uC6D4",
    "\uC5B4\uC81C\uBC24": "\uC5B4\uC82F\uBC24",
    "\uC124\uAC86\uC774": "\uC124\uAC70\uC9C0"
  }, wordStart, ""),
  words({ "\uD76C\uC548": "\uD76C\uD55C", "\uC660\uB9CC": "\uC6EC\uB9CC" }, wordStart, "(?=\uD558|\uD55C|\uD574|\uD588|\uD788|\uD568|\uD560)"),
  words({ "\uC660\uC77C": "\uC6EC\uC77C" }, wordStart, "(?=\uC774|\uC778|\uB85C|\uC77C|\uC785)"),
  words({ "\uC5B4\uB5BB\uD574": "\uC5B4\uB5A1\uD574" }, wordStart, "(?=\uC694?(?:$|[.!?\u2026]))"),
  words({ "\uC5B4\uB5BB\uD574": "\uC5B4\uB5BB\uAC8C" }, wordStart, "(?= (?:\uD558|\uD55C|\uD574|\uD560|\uB418|\uB41C|\uC4F0|\uC77D|\uB9CC\uB4E4|\uBCF4))"),
  words({ "\uC5B4\uB5BB\uAC8C": "\uC5B4\uB5BB\uAC8C " }, wordStart, "(?=[\uD558\uD574\uD560\uD588\uB418\uB41C\uB3FC\uB429])"),
  words({ "\uD574\uC57C": "\uD574\uC57C " }, "", "(?=[\uB418\uB420\uB404\uB3FC\uB429\uD569\uD558\uD560\uD574\uD588]|\uD55C\uB2E4)"),
  words({ "\uC54A\uB418": "\uC548 \uB418", "\uC54A\uB3FC": "\uC548 \uB3FC", "\uC54A\uB42C": "\uC548 \uB410", "\uC54A\uB410": "\uC548 \uB410" }, wordStart, "(?=\uBA74|\uB294|\uB2E4|\uC9C0|\uC5B4|\uB098|\uACA0|\uACE0|\uC11C|\uC5C8|\uC2B5|\uB124|\uAC8C|\uB358)"),
  // In a prohibition "안" is an adverb. Leave lexical 안되다 alone elsewhere.
  [
    /(?<=(?:면|서는) )안(?:돼요?|되요|됩니다|된다|되죠|되나요|되겠|될|되면|되는|되지|됨|됍니다)/u,
    (word) => "\uC548 " + word.slice(1).replace("\uB418\uC694", "\uB3FC\uC694").replace("\uB40D", "\uB429")
  ],
  // Leave the following predicate in the stream for chains like 할수있는것.
  [
    /(?:[할될갈볼줄쓸둘올알낼팔살쉴설놀]|됄|[가-힣]을|만날|걸릴|나올|배울|고를|만들|보낼|바꿀|나갈|지킬|느낄|끝낼|다룰|가질|도울|버릴|그럴|이럴|저럴|어쩔) ?수(?: ?(?:도|는|가|밖에))? ?(?=[있없])/u,
    (word) => word.replace(/^됄/, "\uB420").replace(/ ?수 ?(도|는|가|밖에)? ?$/, " \uC218$1 ")
  ],
  [
    /(?:[할될갈볼줄쓸올알낼살]|됄|[가-힣]을|만날|나올|걸릴|만들) ?(?:거에요|꺼예요|꺼에요|거예요|거야|거죠|거다|겁니다|꺼야|꺼다|꺼죠|꺼라)(?![\p{L}\p{N}_])/u,
    (word) => word.replace(/^됄/, "\uB420").replace(/ ?(?:거에요|꺼예요|꺼에요|거예요)$/, " \uAC70\uC608\uC694").replace(/ ?[꺼거](야|죠|다|라)$/, " \uAC70$1").replace(/ ?겁니다$/, " \uAC81\uB2C8\uB2E4")
  ],
  [
    /(?:[할될갈볼줄쓸올알낼살한된본]|되는|하는|있는|없는|같은|[가-힣]을|만날|만들) ?것 ?같(?=은|아|다|습|이|았|고|지|네|군)/u,
    (word) => word.replace(/ ?것 ?같$/, " \uAC83 \uAC19")
  ],
  [
    /(?:[할될갈볼줄쓸올알낼살한된본]|되는|하는|있는|없는|같은|[가-힣]을|만날|만들)것(?=$|[^\p{L}]|이|을|은|도|만|과|으|에|처|보|입|인|들)/u,
    (word) => word.slice(0, -1) + " \uAC83"
  ],
  [
    /(?:[할될갈볼쓸올살]|이럴|그럴|저럴|했을|있을|없을|먹을|읽을|받을|썼을|만날|만들)때(?=$|[^\p{L}]|는|도|만|가|에|부|까|마|를)/u,
    (word) => word.slice(0, -1) + " \uB54C"
  ],
  [
    /(?:하는|되는|있는|없는|수정|작업|작성|편집|진행|검토|준비)중(?=$|[^\p{L}]|입|이|인|에)/u,
    (word) => word.slice(0, -1) + " \uC911"
  ],
  [/(?<=[가-힣]) (?:입니다|입니까|이었다|이었습니다|이에요)(?![\p{L}\p{N}_])/u, (word) => word.trimStart()],
  // Future and conjectural endings. Require a stem and a known ending so names
  // and loanwords containing 겟 (e.g. 타겟) remain intact.
  [/(?<=[가-힣])겟(?=습니다|습니까|어요|네요|는데|다(?:고|는|면|[^\p{L}\p{N}_]|$)|지(?:만|요|[^\p{L}\p{N}_]|$)|죠|구나|군요|어(?:[^\p{L}\p{N}_]|$))/u, () => "\uACA0"],
  words(
    {
      "\uD2C0\uB837": "\uD2C0\uB838",
      "\uADF8\uB7AB": "\uADF8\uB7AC",
      "\uD587": "\uD588",
      "\uB42B": "\uB410",
      "\uC5C6\uC5C7": "\uC5C6\uC5C8",
      "\uC788\uC5C7": "\uC788\uC5C8",
      "\uD587\uC5C7": "\uD588\uC5C8",
      "\uD588\uC5C7": "\uD588\uC5C8",
      "\uAC13": "\uAC14",
      "\uC653": "\uC654",
      "\uBD23": "\uBD24"
    },
    "",
    "(?=\uC2B5\uB2C8\uB2E4|\uC5B4\uC694|\uB2E4" + wordEnd + "|\uB294\uB370|\uB124\uC694|\uC5C8\uC5B4\uC694)"
  ),
  words({
    "\uB40D\uB2C8\uB2E4": "\uB429\uB2C8\uB2E4",
    "\uB428\uB2C8\uB2E4": "\uB429\uB2C8\uB2E4",
    "\uB40D\uB2C8\uAE4C": "\uB429\uB2C8\uAE4C",
    "\uB42C": "\uB410",
    "\uB418\uC694": "\uB3FC\uC694",
    "\uBD48\uC694": "\uBD2C\uC694",
    "\uBD50\uAED8\uC694": "\uBD50\uAC8C\uC694",
    "\uB418\uC11C": "\uB3FC\uC11C",
    "\uB3FC\uB098\uC694": "\uB418\uB098\uC694",
    "\uB3FC\uBA74": "\uB418\uBA74",
    "\uB3FC\uB294": "\uB418\uB294",
    "\uB3FC\uACE0": "\uB418\uACE0",
    "\uB40C": "\uB428",
    "\uD588\uC74D\uB2C8\uB2E4": "\uD588\uC2B5\uB2C8\uB2E4",
    "\uB410\uC74D\uB2C8\uB2E4": "\uB410\uC2B5\uB2C8\uB2E4",
    "\uB42C\uC74D\uB2C8\uB2E4": "\uB410\uC2B5\uB2C8\uB2E4",
    "\uC788\uC74D\uB2C8\uB2E4": "\uC788\uC2B5\uB2C8\uB2E4",
    "\uC5C6\uC74D\uB2C8\uB2E4": "\uC5C6\uC2B5\uB2C8\uB2E4",
    "\uD588\uC2B4\uB2C8\uB2E4": "\uD588\uC2B5\uB2C8\uB2E4",
    "\uC788\uC2B4\uB2C8\uB2E4": "\uC788\uC2B5\uB2C8\uB2E4",
    "\uC5C6\uC2B4\uB2C8\uB2E4": "\uC5C6\uC2B5\uB2C8\uB2E4",
    "\uD560\uB824\uACE0": "\uD558\uB824\uACE0",
    "\uAC08\uB824\uACE0": "\uAC00\uB824\uACE0",
    "\uBCFC\uB824\uACE0": "\uBCF4\uB824\uACE0",
    "\uB420\uB824\uACE0": "\uB418\uB824\uACE0"
  }, "", wordEnd),
  [/됬(?=$|[^\p{L}]|[다어습고지으던나네을는었길더냐잖겠듯기대음구소답군아])/u, () => "\uB410"],
  [/됀(?=$|[^\p{L}]|다|지|다고|건)|됄(?=$|[^\p{L}]|지|까|텐|거|때|수)/u, (word) => word === "\uB400" ? "\uB41C" : "\uB420"],
  [
    /(?:할|갈|볼|줄|쓸|뵐|올|낼|드릴|먹을|읽을|만들|배울|보낼|있을|받을|찾을|지킬)께(?=요?(?:$|[^\p{L}\p{N}_]))/u,
    (word) => word.slice(0, -1) + "\uAC8C"
  ]
];
var reviewRules = [
  [
    /(?<![\p{L}\p{N}_])(?:이 문서|문서|위키|아온위키|사용자|맞춤법|띄어쓰기|내용|관리자|편집자) (?:이|가|은|는|을|를|의|과|와|에서|에는|에도|에|로|으로)(?![\p{L}\p{N}_])/u,
    (word) => word.replace(/ ([^ ]+)$/, "$1")
  ],
  words({
    "\uAD6C\uC9C0": "\uAD73\uC774",
    "\uAE08\uC0C8": "\uAE08\uC138",
    "\uC124\uB808\uC784": "\uC124\uB818",
    "\uC548\uB155\uD558\uC138\uC5EC": "\uC548\uB155\uD558\uC138\uC694",
    "\uC548\uB155\uD558\uC0C8\uC694": "\uC548\uB155\uD558\uC138\uC694",
    "\uC548\uB155\uD558\uC138\uC6A9": "\uC548\uB155\uD558\uC138\uC694",
    "\uD560\uAED8\uC5EC": "\uD560\uAC8C\uC694",
    "\uC548\uB3FC": "\uC548 \uB3FC",
    "\uC548\uB3FC\uC694": "\uC548 \uB3FC\uC694",
    "\uC548\uB418": "\uC548 \uB3FC",
    "\uC548\uB41C\uB2E4": "\uC548 \uB41C\uB2E4",
    "\uC548\uB429\uB2C8\uB2E4": "\uC548 \uB429\uB2C8\uB2E4",
    "\uC548\uB418\uB098\uC694": "\uC548 \uB418\uB098\uC694",
    "\uC548\uB420\uAE4C\uC694": "\uC548 \uB420\uAE4C\uC694",
    "\uC548\uD588\uC5B4\uC694": "\uC548 \uD588\uC5B4\uC694",
    "\uC548\uD588\uC5B4": "\uC548 \uD588\uC5B4",
    "\uC548\uD574\uC694": "\uC548 \uD574\uC694",
    "\uBABB\uD588\uC5B4\uC694": "\uBABB \uD588\uC5B4\uC694",
    "\uD55C\uBC88\uB354": "\uD55C \uBC88 \uB354"
  }),
  [/(?<![\p{L}\p{N}_])일부로(?= (?:그|하|한|해|했|가|온|늦|말|모|만|틀|쓴|쓰|다))/u, () => "\uC77C\uBD80\uB7EC"],
  [
    /(?<![\p{L}\p{N}_])(?:작성|편집|수정|공개|사용|참고|확인|추가|삭제|등록|지원|이용|저장|변경|적용|검사|실행|연결|표시) (?=[하한할했해됩될된되])/u,
    (word) => word.replace(" ", "")
  ]
];
var allRules = [...rules, ...reviewRules];
function matcher(list) {
  return new RegExp(list.map(([pattern]) => "(" + pattern.source + ")").join("|"), "gu");
}
var automatic = matcher(rules);
var interactive = matcher(allRules);
var mayNeedSpelling = /[가-힣]/;
function keepLine(line) {
  return /^\s*(?:=|>|#)/.test(line) || /(?:잘못된 표기|틀린 표현|오탈자|오타 예시|잘못된 표현|틀린 표기|잘못된 맞춤법)/.test(line);
}
function inspect(source, previous, editor) {
  const unchanged = /* @__PURE__ */ new Map();
  if (previous != null) {
    for (const raw of previous.split(/\r?\n/)) {
      unchanged.set(raw, (unchanged.get(raw) || 0) + 1);
    }
  }
  const pattern = editor ? interactive : automatic;
  const changes = [];
  let line = 1, end = -1, skip = false, hasText = false;
  mapPlainText(source, (text, start) => {
    if (start >= end) {
      if (editor) {
        for (let i = Math.max(0, end); i < start; i++) if (source[i] === "\n") line++;
      }
      const begin = start ? source.lastIndexOf("\n", start - 1) + 1 : 0;
      end = source.indexOf("\n", start);
      if (end < 0) end = source.length;
      const raw = source.slice(begin, end).replace(/\r$/, "");
      const remaining = unchanged.get(raw) || 0;
      if (remaining) unchanged.set(raw, remaining - 1);
      skip = remaining > 0 || keepLine(raw);
    }
    if (!skip && /[가-힣]/.test(text)) {
      hasText = true;
      for (const match of text.matchAll(pattern)) {
        const index = match.findIndex((value, i) => i > 0 && value !== void 0) - 1;
        const before = match[0], after = allRules[index][1](before);
        if (before === after) continue;
        const at = start + match.index, review = index >= rules.length;
        const last = changes.at(-1);
        if (last && last.review === review && last.start + last.before.length === at && last.before.length < 32) {
          last.before += before;
          last.after += after;
        } else {
          changes.push({ start: at, before, after, line, review });
        }
      }
    }
    return text;
  });
  return { changes, hasText };
}
function applySpellingChanges(source, changes, selectionStart = 0, selectionEnd = 0) {
  const parts = [];
  let previousEnd = 0, start = selectionStart, end = selectionEnd;
  for (const change of changes) {
    const { start: at, before, after } = change;
    if (at < previousEnd || !source.startsWith(before, at)) return null;
    parts.push(source.slice(previousEnd, at), after);
    previousEnd = at + before.length;
    const adjust = (point) => point <= at ? 0 : point >= previousEnd ? after.length - before.length : Math.min(0, at + after.length - point);
    start += adjust(selectionStart);
    end += adjust(selectionEnd);
  }
  parts.push(source.slice(previousEnd));
  const content = parts.join("");
  return content.length <= 2e5 ? { content, start, end } : null;
}
function correctSpelling(source, previous = null) {
  if (source === previous || !mayNeedSpelling.test(source)) return null;
  const { changes } = inspect(source, previous, false);
  if (!changes.length) return null;
  const result = applySpellingChanges(source, changes);
  return result ? { content: result.content, count: changes.length } : null;
}

// Namu_test-main/namumark.js
var ParseResult = class _ParseResult {
  static __wrap(ptr) {
    const obj = Object.create(_ParseResult.prototype);
    obj.__wbg_ptr = ptr;
    ParseResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    ParseResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_parseresult_free(ptr, 0);
  }
  /**
   * @returns {string[]}
   */
  get backlinks() {
    const ret = wasm.parseresult_backlinks(this.__wbg_ptr);
    var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {string[]}
   */
  get categories() {
    const ret = wasm.parseresult_categories(this.__wbg_ptr);
    var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {string}
   */
  get html() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.parseresult_html(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {string | undefined}
   */
  get redirect_anchor() {
    const ret = wasm.parseresult_redirect_anchor(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * @returns {string | undefined}
   */
  get redirect_target() {
    const ret = wasm.parseresult_redirect_target(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
};
if (Symbol.dispose) ParseResult.prototype[Symbol.dispose] = ParseResult.prototype.free;
var RendererOptions = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RendererOptionsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rendereroptions_free(ptr, 0);
  }
  /**
   * @returns {string | undefined}
   */
  get dark_class() {
    const ret = wasm.__wbg_get_rendereroptions_dark_class(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * @returns {string | undefined}
   */
  get document_query_prefix() {
    const ret = wasm.__wbg_get_rendereroptions_document_query_prefix(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * Also derives the `?doc=` route unless `document_query_prefix` is given.
   * @returns {string | undefined}
   */
  get document_url_prefix() {
    const ret = wasm.__wbg_get_rendereroptions_document_url_prefix(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * @returns {string | undefined}
   */
  get html_redirect_prefix() {
    const ret = wasm.__wbg_get_rendereroptions_html_redirect_prefix(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * @param {string} filename
   * @param {string[]} domains
   */
  add_external_image_link_rule(filename, domains) {
    let ptr0, len0, ptr1, len1;
    try {
      ptr0 = passStringToWasm0(filename, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      len0 = WASM_VECTOR_LEN;
      ptr1 = passArrayJsValueToWasm0(domains, wasm.__wbindgen_malloc);
      len1 = WASM_VECTOR_LEN;
    } catch (e) {
      if (ptr1) {
        wasm.__externref_drop_slice(ptr1, len1);
        wasm.__wbindgen_free(ptr1, len1 * 4, 4);
      }
      if (ptr0) {
        wasm.__wbindgen_free(ptr0, len0 * 1, 1);
      }
      throw e;
    }
    wasm.rendereroptions_add_external_image_link_rule(this.__wbg_ptr, ptr0, len0, ptr1, len1);
  }
  /**
   * Replace the default file/domain registration policy.
   */
  clear_external_image_link_rules() {
    wasm.rendereroptions_clear_external_image_link_rules(this.__wbg_ptr);
  }
  constructor() {
    const ret = wasm.rendereroptions_new();
    this.__wbg_ptr = ret;
    RendererOptionsFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {string | null} [arg0]
   */
  set dark_class(arg0) {
    var ptr0 = isLikeNone(arg0) ? 0 : passStringToWasm0(arg0, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rendereroptions_dark_class(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * @param {string | null} [arg0]
   */
  set document_query_prefix(arg0) {
    var ptr0 = isLikeNone(arg0) ? 0 : passStringToWasm0(arg0, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rendereroptions_document_query_prefix(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * Also derives the `?doc=` route unless `document_query_prefix` is given.
   * @param {string | null} [arg0]
   */
  set document_url_prefix(arg0) {
    var ptr0 = isLikeNone(arg0) ? 0 : passStringToWasm0(arg0, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rendereroptions_document_url_prefix(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * @param {string | null} [arg0]
   */
  set html_redirect_prefix(arg0) {
    var ptr0 = isLikeNone(arg0) ? 0 : passStringToWasm0(arg0, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rendereroptions_html_redirect_prefix(this.__wbg_ptr, ptr0, len0);
  }
};
if (Symbol.dispose) RendererOptions.prototype[Symbol.dispose] = RendererOptions.prototype.free;
function parse_with_callbacks_and_options(input, callbacks, options) {
  _assertClass(options, RendererOptions);
  const ptr0 = passStringToWasm0(input, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.parse_with_callbacks_and_options(ptr0, len0, callbacks, options.__wbg_ptr);
  return ParseResult.__wrap(ret);
}
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_is_function_741ff2bb612836f5: function(arg0) {
      const ret = typeof arg0 === "function";
      return ret;
    },
    __wbg___wbindgen_is_null_c22311b1cc228e3a: function(arg0) {
      const ret = arg0 === null;
      return ret;
    },
    __wbg___wbindgen_is_undefined_be5b34249ff1fc15: function(arg0) {
      const ret = arg0 === void 0;
      return ret;
    },
    __wbg___wbindgen_number_get_934b640d0889af78: function(arg0, arg1) {
      const obj = arg1;
      const ret = typeof obj === "number" ? obj : void 0;
      getDataViewMemory0().setFloat64((arg0 >>> 0) + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
      getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, !isLikeNone(ret), true);
    },
    __wbg___wbindgen_string_get_7ce8eee7fd327545: function(arg0, arg1) {
      const obj = arg1;
      const ret = typeof obj === "string" ? obj : void 0;
      var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      var len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
      getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
    },
    __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbg_apply_bfe2b07b146427e2: function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = arg0.apply(arg1, arg2);
        return ret;
      }, arguments);
    },
    __wbg_documentExists_abd6191fda4494e9: function(arg0, arg1, arg2) {
      const ret = arg0.documentExists(getStringFromWasm0(arg1, arg2));
      return ret;
    },
    __wbg_getDocumentContent_2569c79087121cbd: function(arg0, arg1, arg2, arg3) {
      const ret = arg0.getDocumentContent(getStringFromWasm0(arg1, arg2), arg3);
      return ret;
    },
    __wbg_getPagecount_3a30bb25fe48432e: function(arg0, arg1) {
      const ret = arg0.getPagecount(arg1);
      return ret;
    },
    __wbg_get_2080c49015e35254: function() {
      return handleError(function(arg0, arg1) {
        const ret = Reflect.get(arg0, arg1);
        return ret;
      }, arguments);
    },
    __wbg_new_37eb45aaf5eeb820: function() {
      const ret = new Array();
      return ret;
    },
    __wbg_new_cd4348290afae586: function() {
      const ret = new Object();
      return ret;
    },
    __wbg_now_463ac581d2fc7ea3: function() {
      const ret = Date.now();
      return ret;
    },
    __wbg_push_c9f4893fc209f768: function(arg0, arg1) {
      const ret = arg0.push(arg1);
      return ret;
    },
    __wbg_set_2793479888329cb6: function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = Reflect.set(arg0, arg1, arg2);
        return ret;
      }, arguments);
    },
    __wbindgen_generic_0000000000000001: function(arg0, arg1) {
      const ret = getStringFromWasm0(arg0, arg1);
      return ret;
    },
    __wbindgen_init_externref_table: function() {
      const table = wasm.__wbindgen_externrefs;
      table.set(0, void 0);
      table.set(1024, void 0);
      table.set(1025, null);
      table.set(1026, true);
      table.set(1027, false);
    }
  };
  return {
    __proto__: null,
    "./namumark_bg.js": import0
  };
}
var ParseResultFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_parseresult_free(ptr, 1));
var RendererOptionsFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rendereroptions_free(ptr, 1));
function addToExternrefTable0(obj) {
  const idx = wasm.__externref_table_alloc();
  wasm.__wbindgen_externrefs.set(idx, obj);
  return idx;
}
function _assertClass(instance, klass) {
  if (!(instance instanceof klass)) {
    throw new Error(`expected instance of ${klass.name}`);
  }
}
function getArrayJsValueFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  const mem = getDataViewMemory0();
  const result = [];
  for (let i = ptr; i < ptr + 4 * len; i += 4) {
    result.push(wasm.__wbindgen_externrefs.get(mem.getUint32(i, true)));
  }
  wasm.__externref_drop_slice(ptr, len);
  return result;
}
var cachedDataViewMemory0 = null;
function getDataViewMemory0() {
  if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || cachedDataViewMemory0.buffer.detached === void 0 && cachedDataViewMemory0.buffer !== wasm.memory.buffer) {
    cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
  }
  return cachedDataViewMemory0;
}
function getStringFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
var cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}
function handleError(f, args) {
  try {
    return f.apply(this, args);
  } catch (e) {
    const idx = addToExternrefTable0(e);
    wasm.__wbindgen_exn_store(idx);
  }
}
function isLikeNone(x) {
  return x === void 0 || x === null;
}
function passArrayJsValueToWasm0(array, malloc) {
  const ptr = malloc(array.length * 4, 4) >>> 0;
  for (let i = 0; i < array.length; i++) {
    const add = addToExternrefTable0(array[i]);
    getDataViewMemory0().setUint32(ptr + 4 * i, add, true);
  }
  WASM_VECTOR_LEN = array.length;
  return ptr;
}
function passStringToWasm0(arg, malloc, realloc) {
  if (realloc === void 0) {
    const buf = cachedTextEncoder.encode(arg);
    const ptr2 = malloc(buf.length, 1) >>> 0;
    getUint8ArrayMemory0().subarray(ptr2, ptr2 + buf.length).set(buf);
    WASM_VECTOR_LEN = buf.length;
    return ptr2;
  }
  let len = arg.length;
  let ptr = malloc(len, 1) >>> 0;
  const mem = getUint8ArrayMemory0();
  let offset = 0;
  for (; offset < len; offset++) {
    const code = arg.charCodeAt(offset);
    if (code > 127) break;
    mem[ptr + offset] = code;
  }
  if (offset !== len) {
    if (offset !== 0) {
      arg = arg.slice(offset);
    }
    ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
    const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
    const ret = cachedTextEncoder.encodeInto(arg, view);
    offset += ret.written;
    ptr = realloc(ptr, len, offset, 1) >>> 0;
  }
  WASM_VECTOR_LEN = offset;
  return ptr;
}
var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true });
cachedTextDecoder.decode();
var MAX_SAFARI_DECODE_BYTES = 2146435072;
var numBytesDecoded = 0;
function decodeText(bytes) {
  numBytesDecoded += bytes.length;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true });
    cachedTextDecoder.decode();
    numBytesDecoded = bytes.length;
  }
  return cachedTextDecoder.decode(bytes);
}
var cachedTextEncoder = new TextEncoder();
if (!("encodeInto" in cachedTextEncoder)) {
  cachedTextEncoder.encodeInto = function(arg, view) {
    const buf = cachedTextEncoder.encode(arg);
    view.set(buf);
    return {
      read: arg.length,
      written: buf.length
    };
  };
}
var WASM_VECTOR_LEN = 0;
var wasmModule;
var wasmInstance;
var wasm;
function __wbg_finalize_init(instance, module) {
  wasmInstance = instance;
  wasm = instance.exports;
  wasmModule = module;
  cachedDataViewMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
  return wasm;
}
function initSync(module) {
  if (wasm !== void 0) return wasm;
  if (module !== void 0) {
    if (Object.getPrototypeOf(module) === Object.prototype) {
      ({ module } = module);
    } else {
      console.warn("using deprecated parameters for `initSync()`; pass a single object instead");
    }
  }
  const imports = __wbg_get_imports();
  if (!(module instanceof WebAssembly.Module)) {
    module = new WebAssembly.Module(module);
  }
  const instance = new WebAssembly.Instance(module, imports);
  return __wbg_finalize_init(instance, module);
}

// worker/src/index.js
import AON_NAMU_WASM_MODULE from "../../Namu_test-main/namumark_bg.wasm";
var LICENSE_PAGE = "\uB77C\uC774\uC120\uC2A4";
var LICENSE_PROTECTION = { level: "admin", reason: "\uB77C\uC774\uC120\uC2A4 \uBB38\uC11C\uB294 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uD3B8\uC9D1\uD558\uAC70\uB098 \uBCF5\uC6D0\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." };
function ensureAonNamuWasm() {
  return initSync({ module: AON_NAMU_WASM_MODULE });
}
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
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
  };
}
function getCors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGIN || "https://hiakdhs323-cmd.github.io").split(",").map((v) => v.trim()).filter(Boolean);
  const trustedOrigin = origin && allowed.includes(origin) ? origin : allowed[0] || "";
  return {
    ...getSecurityHeaders(),
    ...trustedOrigin ? { "Access-Control-Allow-Origin": trustedOrigin } : {},
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-AonWiki-Admin-Token,X-Admin-Bootstrap-Secret,X-AonWiki-Request,X-AonWiki-Request-Key",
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
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((v) => v.trim()).filter(Boolean);
    const sameOrigin = (() => {
      try {
        return origin === new URL(request.url).origin;
      } catch {
        return false;
      }
    })();
    if (!sameOrigin && !allowed.includes(origin)) return false;
  }
  return true;
}
async function readJsonBody(request, maxBytes = 512 * 1024) {
  const contentType = String(request.headers.get("Content-Type") || "").toLowerCase().split(";")[0].trim();
  if (contentType !== "application/json" && !contentType.endsWith("+json")) {
    const error = new Error("JSON \uC694\uCCAD\uC740 application/json \uD615\uC2DD\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.");
    error.status = 415;
    throw error;
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes) {
    const error = new Error("JSON \uC694\uCCAD \uBCF8\uBB38\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4.");
    error.status = 413;
    throw error;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      const error = new Error("\uC62C\uBC14\uB978 JSON \uAC1D\uCCB4\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.");
      error.status = 400;
      throw error;
    }
    return parsed;
  } catch (error) {
    if (error?.status) throw error;
    const invalid = new Error("\uC62C\uBC14\uB978 JSON \uC694\uCCAD\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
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
    const value = Math.imul(hash ^ 2654435769 * (i + 1), 2246822507);
    parts.push((value >>> 0).toString(16).padStart(8, "0"));
  }
  return parts.join("").slice(0, 56);
}
var authRateLimitSchemaReady = false;
var adminTokenSchemaReady = false;
var wikiAdminSchemaReady = false;
async function ensureAuthRateLimitSchema(env) {
  if (!authRateLimitSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS auth_rate_limits (ip TEXT NOT NULL, action TEXT NOT NULL, attempts INTEGER NOT NULL, window_started_at TEXT NOT NULL, PRIMARY KEY(ip, action))").run();
    authRateLimitSchemaReady = true;
  }
}
async function authRateLimited(request, env, action, limit, windowMs) {
  await ensureAuthRateLimitSchema(env);
  const ip = String(request.headers.get("CF-Connecting-IP") || "unknown").slice(0, 64);
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const rate = await env.DB.prepare("SELECT attempts, window_started_at FROM admin_auth_attempts WHERE ip = ?").bind(ip).first();
  const windowAge = rate ? Date.now() - Date.parse(rate.window_started_at) : Infinity;
  if (rate && windowAge >= 0 && windowAge < 15 * 60 * 1e3 && Number(rate.attempts) >= 10) return false;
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
      await env.DB.prepare("INSERT INTO admin_tokens (id, token_hash, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO NOTHING").bind(await sha256(presented), now).run();
      const confirmed = await env.DB.prepare("SELECT token_hash FROM admin_tokens WHERE id = 'primary'").first();
      valid = Boolean(confirmed && constantTimeEqual(await sha256(presented), confirmed.token_hash));
    }
    if (valid) {
      await env.DB.prepare("DELETE FROM admin_auth_attempts WHERE ip = ?").bind(ip).run();
      return true;
    }
  }
  if (!rate || windowAge < 0 || windowAge >= 15 * 60 * 1e3) {
    await env.DB.prepare("INSERT INTO admin_auth_attempts (ip, attempts, window_started_at) VALUES (?, 1, ?) ON CONFLICT(ip) DO UPDATE SET attempts = 1, window_started_at = excluded.window_started_at").bind(ip, now).run();
  } else {
    await env.DB.prepare("UPDATE admin_auth_attempts SET attempts = attempts + 1 WHERE ip = ?").bind(ip).run();
  }
  return false;
}
var SESSION_COOKIE_NAME = "__Host-aon_session";
var SESSION_IDLE_TIMEOUT_MS = 5 * 60 * 1e3;
var SESSION_ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1e3;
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
    } catch {
    }
  }
  return SESSION_COOKIE_NAME + "=" + token + "; Path=/; Secure; HttpOnly; SameSite=" + sameSite;
}
function clearSessionCookie() {
  return SESSION_COOKIE_NAME + "=; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=0";
}
async function createUserSession(env, userId) {
  await ensureUserSchema(env);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const idleExpiresAt = new Date(nowMs + SESSION_IDLE_TIMEOUT_MS).toISOString();
  const absoluteExpiresAt = new Date(nowMs + SESSION_ABSOLUTE_TIMEOUT_MS).toISOString();
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ? OR absolute_expires_at <= ?").bind(now, now).run();
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, absolute_expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(token), userId, idleExpiresAt, absoluteExpiresAt).run();
  return { token, expiresAt: idleExpiresAt, absoluteExpiresAt };
}
async function refreshSessionIdleTimeout(request, env) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!/^[a-f0-9]{64}$/i.test(token)) return;
  await ensureUserSchema(env);
  const tokenHash = await sha256(token);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const session = await env.DB.prepare("SELECT expires_at, absolute_expires_at FROM sessions WHERE token_hash = ?").bind(tokenHash).first();
  if (!session) return;
  const expiresAt = Date.parse(session.expires_at);
  const absoluteExpiresAt = Date.parse(session.absolute_expires_at);
  if (!Number.isFinite(expiresAt) || !Number.isFinite(absoluteExpiresAt) || expiresAt <= nowMs || absoluteExpiresAt <= nowMs) return;
  const nextExpiresAt = new Date(Math.min(nowMs + SESSION_IDLE_TIMEOUT_MS, absoluteExpiresAt)).toISOString();
  await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ? AND expires_at > ? AND absolute_expires_at > ?").bind(nextExpiresAt, tokenHash, now, now).run();
}
async function getSessionUser(request, env, includePasswordFields = false) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  await ensureUserSchema(env);
  const tokenHash = await sha256(token);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const userFields = includePasswordFields ? "users.id, users.username, users.salt, users.password_hash, users.password_iterations" : "users.id, users.username, users.created_at";
  const user = await env.DB.prepare(
    "SELECT " + userFields + ", sessions.expires_at, sessions.absolute_expires_at FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND sessions.absolute_expires_at > ?"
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
    return {
      id: user.id,
      username: user.username,
      joinedAt: user.created_at,
      role: admin ? "admin" : "user",
      isAdmin: Boolean(admin),
      hasAccount: true,
      canManageAdmins: Boolean(admin) && user.username === OWNER_NAME
    };
  }
  if (await isAdminRequest(request, env)) return { username: "\uC704\uD0A4 \uAD00\uB9AC\uC790", role: "admin", isAdmin: true, canManageAdmins: true };
  return null;
}
function anonymousEditorIdentity(request) {
  const raw = String(request.headers.get("CF-Connecting-IP") || "").trim().toLowerCase();
  const ipv4 = raw.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  const validIPv4 = Boolean(ipv4 && ipv4.slice(1).every((part) => Number(part) >= 0 && Number(part) <= 255));
  const validIPv6 = raw.includes(":") && raw.length <= 45 && /^(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$/i.test(raw);
  const ip = validIPv4 || validIPv6 ? raw : "";
  return {
    username: ip ? "IP " + ip : "IP \uC54C \uC218 \uC5C6\uC74C",
    ip,
    role: "anonymous",
    isAdmin: false,
    isAnonymous: true
  };
}
var pageProtectionSchemaReady = false;
var officialDocumentSchemaReady = false;
var pageAliasSchemaReady = false;
var pageLinkColorsSchemaReady = false;
var imageSchemaReady = false;
var revisionSchemaReady = false;
async function ensureRevisionSchema(env) {
  if (revisionSchemaReady) return;
  const db = env.DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, editor TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  const { results } = await db.prepare("PRAGMA table_info(revisions)").all();
  for (const [name, type] of [["summary", "TEXT NOT NULL DEFAULT ''"], ["is_deleted", "INTEGER NOT NULL DEFAULT 0"], ["acl_change", "TEXT"]]) {
    if (results.some((column) => column.name === name)) continue;
    try {
      await db.prepare(`ALTER TABLE revisions ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      if (!/duplicate column name/i.test(error.message)) throw error;
    }
  }
  revisionSchemaReady = true;
}
async function wasPageDeleted(env, title) {
  await ensureRevisionSchema(env);
  const latest = await env.DB.prepare("SELECT is_deleted FROM revisions WHERE title = ? ORDER BY id DESC LIMIT 1").bind(title).first();
  return latest?.is_deleted === 1;
}
function adminAuthorSql(author) {
  return `(${author} = '\uC704\uD0A4 \uAD00\uB9AC\uC790' OR EXISTS (
    SELECT 1 FROM users u JOIN wiki_admins a ON a.user_id = u.id
    WHERE u.username = ${author} COLLATE NOCASE
  ))`;
}
var revisionMetadataSql = `
  r.acl_change,
  CASE WHEN r.is_deleted = 0 AND r.summary LIKE '\uC774\uC804 \uBC84\uC804 #% \uBCF5\uC6D0' THEN (
    SELECT (SELECT count(*) FROM revisions p WHERE p.title = src.title AND p.id <= src.id)
    FROM revisions src
    WHERE src.id = CAST(substr(r.summary, 8) AS INTEGER) AND src.title = r.title
      AND src.id < r.id AND src.is_deleted = 0 AND r.summary = '\uC774\uC804 \uBC84\uC804 #' || src.id || ' \uBCF5\uC6D0'
  ) END AS restored_no,
  ${adminAuthorSql("r.editor")} AS is_admin`;
async function ensureRevisionReadSchema(env) {
  await ensureRevisionSchema(env);
  await ensureUserSchema(env);
  await ensureWikiAdminSchema(env);
}
function withAclChange(row) {
  return row.acl_change ? { ...row, acl_change: JSON.parse(row.acl_change) } : row;
}
function withAuthorRole(row) {
  return { ...withAclChange(row), is_admin: Boolean(row.is_admin) };
}
function preserveLiveRevision(db, title, summary) {
  return db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
    SELECT p.title, p.content, '\uC544\uC628\uC704\uD0A4', p.updated_at, ?
    FROM pages p LEFT JOIN revisions last ON last.id = (
      SELECT id FROM revisions WHERE title = p.title ORDER BY id DESC LIMIT 1
    )
    WHERE p.title = ? AND (last.id IS NULL OR last.is_deleted = 1 OR last.content <> p.content)`).bind(summary, title);
}
function recordPageChange(db, title, updatedAt, editor, summary) {
  return db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
    SELECT title, content, ?, updated_at, ? FROM pages WHERE title = ? AND updated_at = ? AND changes() = 1`).bind(editor, summary, title, updatedAt);
}
async function saveWithSpelling(db, writes, humanIndex, title, source, now, previousTitle) {
  let correction = null;
  if (title !== LICENSE_PAGE && mayNeedSpelling.test(source)) {
    const prior = previousTitle ? await db.prepare("SELECT content FROM pages WHERE title = ?").bind(previousTitle).first() : null;
    correction = correctSpelling(source, prior?.content);
  }
  const updatedAt = correction ? new Date(Date.parse(now) + 1).toISOString() : now;
  if (correction) {
    writes.push(
      db.prepare(`UPDATE pages SET content = ?, updated_at = ?
        WHERE title = ? AND updated_at = ? AND content = ? AND changes() = 1`).bind(correction.content, updatedAt, title, now, source),
      recordPageChange(db, title, updatedAt, SPELLING_BOT, "\uB9DE\uCDA4\uBC95\xB7\uB744\uC5B4\uC4F0\uAE30 \uC790\uB3D9 \uAD50\uC815 " + correction.count + "\uAC74")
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
async function checkPageEditPermission(env, user, title, protectionTitle = title, protection = void 0) {
  if (!user) return { status: 401, error: "\uBB38\uC11C\uB97C \uD3B8\uC9D1\uD558\uB824\uBA74 \uB85C\uADF8\uC778\uD558\uC138\uC694." };
  if ((title === FRONT_PAGE || protectionTitle === FRONT_PAGE) && !user.isAdmin) return { status: 403, error: "\uB300\uBB38\uC740 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uD3B8\uC9D1\uD558\uAC70\uB098 \uBCF5\uC6D0\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." };
  if ((title === "\uB300\uBB38" || protectionTitle === "\uB300\uBB38") && !user.isAdmin) return { status: 403, error: "\uB300\uBB38\uC740 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uD3B8\uC9D1\uD558\uAC70\uB098 \uBCF5\uC6D0\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." };
  if ((title === LICENSE_PAGE || protectionTitle === LICENSE_PAGE) && !user.isAdmin) {
    return { status: 403, error: LICENSE_PROTECTION.reason };
  }
  if (env.acl && (!env.acl.canRead(protectionTitle) || !env.acl.allowed(protectionTitle, "edit"))) {
    return { status: 403, error: "\uBB38\uC11C ACL\uC5D0 \uB530\uB77C \uD3B8\uC9D1 \uAD8C\uD55C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." };
  }
  if (protection === void 0) {
    await ensurePageProtectionSchema(env);
    protection = await env.DB.prepare("SELECT level FROM page_protections WHERE title = ?").bind(protectionTitle).first();
  }
  if (protection?.level === "admin" && !user.isAdmin) {
    return { status: 403, error: "\uC774 \uBB38\uC11C\uB294 \uAD00\uB9AC\uC790\uB9CC \uD3B8\uC9D1\uD558\uAC70\uB098 \uBCF5\uC6D0\uD560 \uC218 \uC788\uB3C4\uB85D \uBCF4\uD638\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4." };
  }
  if (protection?.level === "registered" && !user.isAdmin && user.role !== "user") {
    return { status: 403, error: "\uC774 \uBB38\uC11C\uB294 \uB85C\uADF8\uC778\uD55C \uD68C\uC6D0\uB9CC \uD3B8\uC9D1\uD558\uAC70\uB098 \uBCF5\uC6D0\uD560 \uC218 \uC788\uB3C4\uB85D \uBCF4\uD638\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4." };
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
    if (!(columns.results || []).some((column) => column.name === "owner")) {
      await env.DB.prepare("ALTER TABLE images ADD COLUMN owner TEXT NOT NULL DEFAULT ''").run();
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS image_aliases (alias TEXT PRIMARY KEY COLLATE NOCASE, image_id TEXT NOT NULL, created_at TEXT NOT NULL)").run();
    imageSchemaReady = true;
  }
}
var discussionSchemaReady = false;
async function ensureDiscussionSchema(env) {
  if (!discussionSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS discussions (id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_post_at TEXT NOT NULL, reply_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')), deleted_at TEXT NOT NULL DEFAULT '', deleted_by TEXT NOT NULL DEFAULT '')").run();
    const columns = await env.DB.prepare("PRAGMA table_info(discussions)").all();
    if (!columns.results.some((column) => column.name === "is_paused")) {
      try {
        await env.DB.prepare("ALTER TABLE discussions ADD COLUMN is_paused INTEGER NOT NULL DEFAULT 0 CHECK(is_paused IN (0,1))").run();
      } catch (error) {
        if (!/duplicate column name/i.test(error.message)) throw error;
      }
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS discussion_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, discussion_id INTEGER NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL, edited_at TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0, FOREIGN KEY(discussion_id) REFERENCES discussions(id))").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussions_last_post ON discussions(deleted_at, last_post_at DESC)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussions_page_title ON discussions(page_title, deleted_at, last_post_at DESC)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_discussion_posts_topic ON discussion_posts(discussion_id, id)").run();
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
    offset: Math.min(1e5, Math.max(0, Number.parseInt(params.get("offset"), 10) || 0))
  };
}
async function addDiscussionPreviews(env, topics) {
  if (!topics.length) return;
  const byId = new Map(topics.map((topic) => {
    topic.posts = [];
    return [topic.id, topic.posts];
  }));
  const { results } = await env.DB.prepare(`
    SELECT p.id, p.discussion_id, p.body, p.author, p.created_at, p.edited_at,
           ${adminAuthorSql("p.author")} AS is_admin,
           1 + (SELECT count(*) FROM discussion_posts earlier
                WHERE earlier.discussion_id = d.id AND earlier.id <= p.id) AS number
    FROM discussions d JOIN discussion_posts p ON p.id IN (
      SELECT recent.id FROM discussion_posts recent
      WHERE recent.discussion_id = d.id AND recent.is_deleted = 0
      ORDER BY recent.id DESC LIMIT 3
    )
    WHERE d.deleted_at = '' AND d.id IN (${topics.map(() => "?").join(",")})
    ORDER BY d.id, p.id
  `).bind(...byId.keys()).all();
  for (const { discussion_id, ...post } of results) byId.get(discussion_id).push(withAuthorRole(post));
}
var editRequestSchemaReady = false;
async function ensureEditRequestSchema(env) {
  if (!editRequestSchemaReady) {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS edit_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, page_title TEXT NOT NULL, requester TEXT NOT NULL, proposed_content TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', base_updated_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')), created_at TEXT NOT NULL, reviewed_by TEXT NOT NULL DEFAULT '', reviewed_at TEXT NOT NULL DEFAULT '')"
    ).run();
    const extra = {
      base_content: "TEXT",
      delta: "INTEGER",
      published: "INTEGER NOT NULL DEFAULT 0",
      owner_hash: "TEXT NOT NULL DEFAULT ''",
      edited_at: "TEXT NOT NULL DEFAULT ''",
      close_reason: "TEXT NOT NULL DEFAULT ''",
      version: "INTEGER NOT NULL DEFAULT 1"
    };
    const columns = await env.DB.prepare("PRAGMA table_info(edit_requests)").all();
    for (const [column, type] of Object.entries(extra)) {
      if (columns.results.some((row) => row.name === column)) continue;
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
  const key2 = request.headers.get("X-AonWiki-Request-Key");
  return Boolean(key2 && key2.length === 36 && constantTimeEqual(await sha256(key2), row.owner_hash));
}
function publicRequestName(name) {
  return name?.startsWith("IP ") ? "\uBE44\uB85C\uADF8\uC778 \uC0AC\uC6A9\uC790" : name;
}
async function describeEditRequest(env, request, user, row, detail, canRequest) {
  const { id, page_title, created_at, reviewed_at, status } = row;
  const result = { id, page_title, created_at, reviewed_at, status };
  const owner = detail && await ownsEditRequest(request, user, row);
  if (!user?.isAdmin && !owner && !row.published) {
    if (!detail || status !== "accepted") return result;
    await ensureRevisionSchema(env);
    const rev = await env.DB.prepare(`SELECT r.id, r.editor,
      (SELECT COUNT(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no,
      (SELECT MAX(p.id) FROM revisions p WHERE p.title = r.title AND p.id < r.id AND p.is_deleted = 0 AND p.acl_change IS NULL) AS base_id
      FROM revisions r WHERE r.title = ? AND r.created_at = ? AND r.is_deleted = 0 AND r.summary LIKE ?
      ORDER BY r.id DESC LIMIT 1`).bind(page_title, reviewed_at, "\uD3B8\uC9D1 \uC694\uCCAD #" + id + " \uC2B9\uC778:%").first();
    if (!rev) return result;
    result.accepted = { id: rev.id, rev_no: rev.rev_no };
    result.reviewed_by = publicRequestName(rev.editor);
    if (rev.base_id) result.base = { id: rev.base_id };
    return result;
  }
  const name = (value) => user?.isAdmin ? value : publicRequestName(value);
  Object.assign(result, { requester: name(row.requester), delta: row.delta, edited_at: row.edited_at });
  if (!detail) return result;
  await ensureRevisionSchema(env);
  const revision = (stamp) => env.DB.prepare(`SELECT id, content,
    (SELECT COUNT(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no
    FROM revisions r WHERE title = ? AND created_at = ? AND is_deleted = 0 AND acl_change IS NULL ORDER BY id DESC LIMIT 1`).bind(page_title, stamp).first();
  const [page, base, accepted] = await Promise.all([
    env.DB.prepare("SELECT content, updated_at FROM pages WHERE title = ?").bind(page_title).first(),
    revision(row.base_updated_at),
    status === "accepted" ? revision(reviewed_at) : null
  ]);
  const stale = !page || page.updated_at !== row.base_updated_at;
  const baseContent = row.base_content ?? base?.content ?? (stale ? null : page.content);
  const info = (rev) => rev ? { id: rev.id, rev_no: rev.rev_no } : null;
  const canManage = canRequest && Boolean(user?.isAdmin || owner);
  return {
    ...result,
    reviewed_by: name(row.reviewed_by),
    summary: row.summary,
    proposed_content: row.proposed_content,
    base_updated_at: row.base_updated_at,
    base_content: baseContent,
    close_reason: row.close_reason,
    delta: baseContent == null ? null : row.proposed_content.length - baseContent.length,
    base: info(base),
    accepted: info(accepted),
    published: !!row.published,
    stale,
    version: row.version,
    canAccept: Boolean(user?.isAdmin && !stale),
    canEdit: canRequest && owner,
    canClose: canManage,
    canReopen: canManage && Boolean(user?.isAdmin || row.requester === row.reviewed_by)
  };
}
function cleanImageName(value, contentType) {
  const extension = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg" }[contentType] || "img";
  let name = String(value || "").normalize("NFC").replace(/[\\/:*?"<>|]/g, "_").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  name = name.replace(/\.[^.]*$/, "").replace(/[. ]+$/g, "").slice(0, 100);
  if (!name) name = "image";
  return name + "." + extension;
}
function validateSvgUpload(text) {
  const svg = String(text || "").trim();
  if (!svg || svg.length > 1024 * 1024) throw new Error("SVG \uD30C\uC77C\uC740 1MB \uC774\uD558\uB9CC \uC9C0\uC6D0\uD569\uB2C8\uB2E4.");
  if (!/^<svg(?:\s|>)/i.test(svg.replace(/^<\?xml[^>]*>\s*/i, ""))) throw new Error("\uC62C\uBC14\uB978 SVG \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
  if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed|audio|video|use)\b|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html|url\s*\(\s*['"]?\s*(?:https?:|\/\/|javascript:)|\b(?:href|xlink:href)\s*=\s*['"]\s*(?:https?:|\/\/|javascript:|data:)/i.test(svg)) {
    throw new Error("\uBCF4\uC548\uC0C1 \uC2A4\uD06C\uB9BD\uD2B8, \uC678\uBD80 \uB9AC\uC18C\uC2A4 \uB610\uB294 \uC2E4\uD589 \uAC00\uB2A5\uD55C \uC694\uC18C\uAC00 \uD3EC\uD568\uB41C SVG\uB294 \uC5C5\uB85C\uB4DC\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  }
  if (!/<\/svg\s*>\s*$/i.test(svg)) throw new Error("SVG \uBB38\uC11C\uAC00 \uC62C\uBC14\uB974\uAC8C \uB2EB\uD600 \uC788\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
  return svg;
}
function hasValidRasterImageSignature(bytes, contentType) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (contentType === "image/png") {
    return data.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => data[index] === value);
  }
  if (contentType === "image/jpeg") return data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
  if (contentType === "image/gif") {
    const header = new TextDecoder().decode(data.subarray(0, 6));
    return header === "GIF87a" || header === "GIF89a";
  }
  if (contentType === "image/webp") {
    return data.length >= 12 && new TextDecoder().decode(data.subarray(0, 4)) === "RIFF" && new TextDecoder().decode(data.subarray(8, 12)) === "WEBP";
  }
  return false;
}
function makeAdminToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function imageFileHash(value) {
  let hash = 2166136261;
  const input = String(value || "");
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const mixed = Math.imul(hash ^ 2654435769 * (i + 1), 2246822507);
    parts.push((mixed >>> 0).toString(16).padStart(8, "0"));
  }
  return parts.join("").slice(0, 56);
}
function imageNameMatches(filename, hash, extension) {
  const value = String(filename || "");
  const dot = value.lastIndexOf(".");
  const base = dot > 0 ? value.slice(0, dot) : value;
  const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
  return imageFileHash(base).toLowerCase() === String(hash || "").toLowerCase() && ext === String(extension || "").toLowerCase();
}
function mediaAssetPath(id) {
  const key2 = String(id || "").trim();
  return "/media/" + encodeURIComponent(key2) + "?aonwiki_image=" + encodeURIComponent(key2);
}
var SERVER_WIKI_TAGS = new Set("A ABBR B BDI BDO BLOCKQUOTE BR CAPTION CENTER CODE COL COLGROUP DD DEL DETAILS DIV DL DT EM FIGCAPTION FIGURE FONT FOOTNOTE_TITLE H1 H2 H3 H4 H5 H6 HR I IFRAME IMG INS KBD LI MARK OL P PRE Q RUBY RT RP S SAMP SMALL SPAN STRIKE STRONG STYLE SUB SUMMARY SUP TABLE TBODY TD TFOOT TH THEAD TR TT U UL VAR VIDEO AUDIO SOURCE".split(" "));
var SERVER_WIKI_ATTRS = new Set("alt allow allowfullscreen class colspan data-namumark-action fn_target frameborder height href id lang loading open poster referrerpolicy rel rowspan src start style target title type width align valign controls loop muted".split(" "));
function sanitizeServerWikiStyle(raw) {
  const allowed = /* @__PURE__ */ new Set(["color", "background", "background-color", "font-size", "font-weight", "font-style", "text-align", "text-decoration", "text-transform", "line-height", "letter-spacing", "word-spacing", "width", "max-width", "min-width", "height", "max-height", "min-height", "margin", "margin-left", "margin-right", "margin-top", "margin-bottom", "padding", "border", "border-top", "border-right", "border-bottom", "border-left", "border-color", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-width", "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-style", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style", "border-radius", "border-collapse", "float", "clear", "display", "vertical-align", "white-space", "list-style-type", "image-rendering", "object-fit", "overflow", "overflow-wrap", "box-shadow", "opacity"]);
  const themeVariable = /^--aonwiki-table-(?:(?:bg|fg|border)-(?:light|dark)|auto-fg-(?:light|dark))$/;
  const safeColor = /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|(?:rgba?|hsla?)\([\d.%+\-/ ,]+\))$/i;
  const output = [];
  String(raw || "").split(";").forEach((entry) => {
    const at = entry.indexOf(":");
    if (at < 1) return;
    const rawKey = entry.slice(0, at).trim().toLowerCase();
    const key2 = rawKey.replace(/^\\2d\s+\\2d\s+/i, "--");
    const value = entry.slice(at + 1).trim();
    const isThemeVariable = themeVariable.test(key2);
    if (!allowed.has(key2) && !isThemeVariable || !value || /url\s*\(|expression|javascript|@import|[<>{}]/i.test(value)) return;
    if (isThemeVariable && !safeColor.test(value)) return;
    output.push(key2 + ":" + value);
  });
  return output.join(";");
}
var ADMIN_LINK_COLOR_KEYS = /* @__PURE__ */ new Set(["light", "dark", "visited-light", "visited-dark", "hover-light", "hover-dark"]);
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
      if (separator < 1) {
        errors.push("\uB9C1\uD06C \uC0C9\uC0C1 \uC124\uC815 " + (index + 1) + "\uBC88\uC9F8 \uC904\uC740 key: color \uD615\uC2DD\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.");
        continue;
      }
      const key2 = line.slice(0, separator).trim().toLowerCase();
      if (!ADMIN_LINK_COLOR_KEYS.has(key2)) {
        errors.push("\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uB9C1\uD06C \uC0C9\uC0C1 \uD56D\uBAA9\uC785\uB2C8\uB2E4: " + key2);
        continue;
      }
      const normalized = normalizeAdminLinkColor(line.slice(separator + 1).trim());
      if (!normalized) {
        errors.push("\uC62C\uBC14\uB974\uC9C0 \uC54A\uC740 \uC0C9\uC0C1 \uAC12\uC785\uB2C8\uB2E4: " + key2);
        continue;
      }
      colors[key2] = normalized;
    }
    return "";
  });
  if (/\{\{\{#!linkcolor\b/i.test(input) && !found) errors.push("\uB9C1\uD06C \uC0C9\uC0C1 \uC124\uC815 \uBE14\uB85D\uC744 }}} \uB85C \uB2EB\uC544\uC57C \uD569\uB2C8\uB2E4.");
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
  const rules2 = [];
  for (const [key2, selector] of Object.entries(selectors)) {
    const color = normalizeAdminLinkColor(colors?.[key2]);
    if (color) rules2.push(selector + "{color:" + color + " !important}");
  }
  if (!rules2.length) return String(html || "");
  rules2.push('html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number, html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number:visited, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number:visited, html[data-theme="light"] .aonwiki-page-content a.wiki-heading-number:hover, html[data-theme="dark"] .aonwiki-page-content a.wiki-heading-number:hover {color:var(--wiki-link) !important}');
  rules2.push('.aonwiki-page-content span[style*="color"] a, .aonwiki-page-content span[style*="color"] a:visited, .aonwiki-page-content span[style*="color"] a:hover{color:inherit !important}');
  return "<style>" + rules2.join("\n") + '</style><div class="aonwiki-page-content">' + String(html || "") + "</div>";
}
async function getPageLinkColors(env, title) {
  await ensurePageLinkColorsSchema(env);
  const row = await env.DB.prepare("SELECT config_json FROM page_link_colors WHERE title = ?").bind(title).first();
  if (!row) return {};
  try {
    const saved = JSON.parse(row.config_json || "{}"), colors = {};
    for (const key2 of ADMIN_LINK_COLOR_KEYS) {
      const color = normalizeAdminLinkColor(saved?.[key2]);
      if (color) colors[key2] = color;
    }
    return colors;
  } catch {
    return {};
  }
}
async function savePageLinkColors(env, title, extracted, editor) {
  await ensurePageLinkColorsSchema(env);
  if (!extracted?.found || !Object.keys(extracted.colors || {}).length) {
    await env.DB.prepare("DELETE FROM page_link_colors WHERE title = ?").bind(title).run();
    return;
  }
  await env.DB.prepare("INSERT INTO page_link_colors (title, config_json, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(title) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(title, JSON.stringify(extracted.colors), (/* @__PURE__ */ new Date()).toISOString(), String(editor || "")).run();
}
function isNamuMarkupContainer(source, index) {
  const header = String(source || "").slice(index + 3);
  if (header.startsWith("#!")) {
    return ["#!wiki", "#!folding", "#!if"].some(
      (name) => header === name || header.startsWith(name + " ") || header.startsWith(name + "\n") || header.startsWith(name + "\r") || header.startsWith(name + "	")
    );
  }
  const first = header[0] || "";
  const second = header[1] || "";
  return first === "#" || (first === "+" || first === "-") && second >= "0" && second <= "9";
}
function replaceNamuIncludesOutsideCode(source, replacer) {
  const text = String(source || "");
  let output = "";
  let cursor = 0;
  while (cursor < text.length) {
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
var wikiNamespaces = /* @__PURE__ */ new Map([
  ["\uC544\uC628\uC704\uD0A4", ["\uC544\uC628\uC704\uD0A4", "AonWiki"]],
  ["\uD2C0", ["\uD2C0", "Template"]],
  ["\uBD84\uB958", ["\uBD84\uB958", "Category"]],
  ["\uC0AC\uC6A9\uC790", ["\uC0AC\uC6A9\uC790", "User"]],
  ["\uB3C4\uC6C0\uB9D0", ["\uB3C4\uC6C0\uB9D0", "Help"]],
  ["\uD30C\uC77C", ["\uD30C\uC77C", "File"]]
]);
var namespaceByPrefix = new Map(Array.from(wikiNamespaces).flatMap(([name, aliases]) => aliases.map((alias) => [alias.toLowerCase(), name])));
function pageNamespace(title) {
  const colon = title.indexOf(":");
  return colon > 0 && namespaceByPrefix.get(title.slice(0, colon).toLowerCase()) || "\uBB38\uC11C";
}
function canReadPage(env, title) {
  return !title || !env.acl || env.acl.canRead(title);
}
async function relatedPageAccess(env, title) {
  const titles = [title || ""];
  if (title && env.acl) {
    await ensurePageAliasSchema(env);
    const alias = await env.DB.prepare("SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE").bind(title).first();
    if (alias?.title && alias.title !== title) titles.push(alias.title);
  }
  return {
    canRead: titles.every((name) => canReadPage(env, name)),
    allowed: (permission) => !env.acl || titles.every((name) => env.acl.allowed(name, permission)),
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
  if (method === "HEAD") return new Response(null, { status: 403, headers: { ...cors, "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" } });
  return response({ code: "READ_DENIED", error: "\uC774 \uBB38\uC11C\uB97C \uC77D\uC744 \uAD8C\uD55C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." }, 403, cors);
}
async function readableTitles(env, column = "title") {
  const denied = env.acl?.restricted ? await env.acl.deniedTitles() : null;
  if (!denied?.size) return { sql: "1", values: [] };
  return { sql: column + " NOT IN (SELECT value FROM json_each(?))", values: [JSON.stringify([...denied])] };
}
async function categoryReader(env) {
  if (!env.acl?.restricted) return () => true;
  const { results } = await env.DB.prepare("SELECT title FROM pages WHERE title LIKE '\uBD84\uB958:%' OR title LIKE 'category:%'").all();
  const visibility = /* @__PURE__ */ new Map();
  for (const { title } of results) {
    const key2 = normalizeNamuLookupKey(title);
    visibility.set(key2, visibility.get(key2) !== false && canReadPage(env, title));
  }
  return (name) => visibility.get(normalizeNamuLookupKey("\uBD84\uB958:" + name)) ?? canReadPage(env, "\uBD84\uB958:" + name);
}
async function specialPages(request, env, params, cors) {
  const type = (params.get("type") || "").trim();
  const supported = ["missing", "orphan", "orphan-categories", "uncategorized", "old", "short", "long", "blocked", "random"];
  if (!supported.includes(type)) return response({ error: "\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uD2B9\uC218 \uBB38\uC11C\uC785\uB2C8\uB2E4." }, 400, cors);
  if (type === "blocked") {
    const user = await currentUser(request, env);
    return response(await blockHistory(env, params, Boolean(user?.isAdmin)), 200, cors);
  }
  const ns = params.get("namespace");
  const query = (params.get("q") || "").normalize("NFC").trim().slice(0, 100).toLowerCase();
  const matches2 = (title) => canReadPage(env, title) && (!ns || pageNamespace(title) === ns) && (!query || title.toLowerCase().includes(query));
  const key2 = (title) => title.normalize("NFC").replace(/^category:/i, "\uBD84\uB958:").toLowerCase();
  const graph = ["missing", "orphan", "orphan-categories"].includes(type);
  const needSource = graph || type === "uncategorized";
  const projection = needSource ? "content" : "length(content) AS characters, substr(ltrim(content), 1, 32) AS prefix";
  const visibility = await readableTitles(env);
  const { results: pages } = await env.DB.prepare(
    "SELECT title, updated_at, " + projection + " FROM pages WHERE " + visibility.sql + " ORDER BY title COLLATE NOCASE LIMIT 10000"
  ).bind(...visibility.values).all();
  const redirect = (page2) => isNamuRedirect(page2.prefix || page2.content);
  const selected = pages.filter((page2) => page2.title !== "\uB300\uBB38" && matches2(page2.title));
  let items;
  if (graph) {
    await ensurePageAliasSchema(env);
    const aliases = (await env.DB.prepare("SELECT alias, title FROM page_aliases LIMIT 10000").all()).results;
    const targets = new Map(aliases.map((row) => [key2(row.alias), key2(row.title)]));
    const hiddenAliases = new Set(aliases.filter((row) => !canReadPage(env, row.title)).map((row) => key2(row.alias)));
    const existing = new Set(pages.map((page2) => key2(page2.title)));
    const edges = /* @__PURE__ */ new Map(), missing = /* @__PURE__ */ new Map();
    const connect = (from, to) => {
      if (!edges.has(from)) edges.set(from, /* @__PURE__ */ new Set());
      edges.get(from).add(to);
    };
    for (const page2 of pages) {
      const from = key2(page2.title);
      const links = new Set(collectWikiLinkTargets(page2.content));
      for (const match of page2.content.matchAll(/\[include\(\s*([^,)\n]+)/gi)) links.add(match[1].trim());
      if (redirect(page2)) links.add(page2.content.trimStart().replace(/^#\S+\s+/, "").split(/[\n#]/)[0].trim());
      for (const raw of links) {
        const title = raw.replace(/^category:/i, "\uBD84\uB958:").trim();
        if (!title || wikiShortcuts.has(title) || /^(?:file|파일|https?):/i.test(title)) continue;
        const id = key2(title === "\uB300\uBB38" ? FRONT_PAGE : title);
        if (hiddenAliases.has(id)) continue;
        const to = targets.get(id) || id;
        if (type === "missing") {
          if (!existing.has(to) && pageNamespace(title) !== "\uBD84\uB958" && matches2(title)) {
            const item = missing.get(to) || { title, count: 0, source: page2.title };
            item.count++;
            missing.set(to, item);
          }
        } else if (type === "orphan-categories") {
          if (from.startsWith("\uBD84\uB958:") && to.startsWith("\uBD84\uB958:")) connect(to, from);
        } else connect(from, to);
      }
    }
    if (type === "missing") {
      items = [...missing.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "ko"));
    } else {
      const categories = type === "orphan-categories";
      const reachable = /* @__PURE__ */ new Set([key2(categories ? "\uBD84\uB958:\uBD84\uB958" : FRONT_PAGE)]);
      for (const page2 of reachable) for (const child of edges.get(page2) || []) reachable.add(child);
      items = selected.filter((page2) => pageNamespace(page2.title) === "\uBD84\uB958" === categories && !reachable.has(key2(page2.title)));
    }
  } else if (type === "uncategorized") {
    items = selected.filter((page2) => !redirect(page2) && pageNamespace(page2.title) !== "\uBD84\uB958" && !extractNamuCategoryNames(page2.content).length);
  } else {
    items = selected.filter((page2) => !redirect(page2));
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
  const rows = items.slice((page - 1) * limit, page * limit).map(({ title, updated_at, characters, count, source }) => ({ title, updated_at, characters, count, source }));
  return response({ type, available: true, total, items: rows, page, limit }, 200, cors);
}
function collectWikiLinkTargets(source) {
  const targets = /* @__PURE__ */ new Set();
  const text = String(source || "");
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
function addIncludeLinkTargets(calls, templates, targets) {
  const patterns = /* @__PURE__ */ new Map();
  let remaining = 2e5;
  for (const [name, raw] of calls) {
    const template = templates.get(name);
    if (!template) continue;
    if (!patterns.has(name)) {
      const links2 = template.data.includes("@") ? collectWikiLinkTargets(template.data) : [];
      patterns.set(name, links2.filter((target) => /@[^@\n]+@/.test(target)));
    }
    const links = patterns.get(name);
    if (!links.length) continue;
    const params = /* @__PURE__ */ new Map();
    for (const part of raw.match(/(?:\\.|[^,\\])+/g) || []) {
      const at = part.indexOf("=");
      if (at < 1) continue;
      const key2 = part.slice(0, at).trim();
      if (!params.has(key2)) params.set(key2, part.slice(at + 1).trim().replace(/\\(.)/g, "$1"));
    }
    for (const pattern of links) {
      remaining -= pattern.length;
      if (remaining < 0) return;
      const target = pattern.replace(/@([^@=\n]+)(?:=([^@\n]*))?@/g, (_, key2, fallback = "") => {
        const value = params.get(key2) ?? fallback;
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
async function buildNamuServerDatabase(env, title, content) {
  const source = String(content || "");
  const records = /* @__PURE__ */ new Map([[title, { title, data: source }]]);
  const maxIncludes = 50;
  const calls = [];
  const batch = collectIncludeTargets(source, calls).filter((name) => name && name !== title && (!env.acl || env.acl.publicRead(name))).slice(0, maxIncludes);
  if (batch.length) {
    const placeholders = batch.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "SELECT title, content FROM pages WHERE title IN (" + placeholders + ")"
    ).bind(...batch).all();
    for (const page of result.results || []) {
      records.set(page.title, { title: page.title, data: String(page.content || "") });
    }
  }
  const allMarkup = [...records.values()].map((item) => item.data || "").join("\n");
  const linkTargets = new Set(collectWikiLinkTargets(allMarkup));
  addIncludeLinkTargets(calls, records, linkTargets);
  const categoryAliases = new Set(
    [...linkTargets].filter((name) => name.startsWith("category:"))
  );
  for (const alias of categoryAliases) linkTargets.delete(alias);
  for (const name of linkTargets) {
    if (wikiShortcuts.has(name)) {
      records.set(name, { title: name, data: "" });
      linkTargets.delete(name);
    }
  }
  const documentTargets = [...linkTargets].filter((name) => !name.startsWith("file:") && !records.has(name) && canReadPage(env, name)).slice(0, 900);
  const documentRows = [];
  for (let index = 0; index < documentTargets.length; index += 90) {
    const batch2 = documentTargets.slice(index, index + 90);
    const placeholders = batch2.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "SELECT title FROM pages WHERE title IN (" + placeholders + ")"
    ).bind(...batch2).all();
    documentRows.push(...result.results || []);
  }
  const fileTargets = [...linkTargets].filter((name) => name.startsWith("file:")).map((name) => {
    const raw = name.slice(5);
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }).filter(Boolean).slice(0, 500);
  const imageRows = [];
  const imageAliasRows = [];
  if (fileTargets.length) {
    await ensureImageSchema(env);
    for (let index = 0; index < fileTargets.length; index += 90) {
      const batch2 = fileTargets.slice(index, index + 90);
      const placeholders = batch2.map(() => "?").join(",");
      const [images, aliases] = await Promise.all([
        env.DB.prepare("SELECT id, filename FROM images WHERE filename COLLATE NOCASE IN (" + placeholders + ")").bind(...batch2).all(),
        env.DB.prepare("SELECT alias, image_id FROM image_aliases WHERE alias COLLATE NOCASE IN (" + placeholders + ")").bind(...batch2).all()
      ]);
      imageRows.push(...images.results || []);
      imageAliasRows.push(...aliases.results || []);
    }
  }
  const pageCount = /\[pagecount\]/i.test(allMarkup) ? await getCachedNamuPageCount(env) : { total: 0 };
  for (const row of documentRows) {
    const key2 = row.title;
    if (key2) records.set(key2, { title: key2, data: "" });
  }
  for (const row of imageRows) {
    const key2 = "file:" + row.filename;
    if (row.filename) records.set(key2, { title: key2, data: "" });
  }
  for (const row of imageAliasRows) {
    const key2 = "file:" + row.alias;
    if (row.alias) records.set(key2, { title: key2, data: "" });
  }
  for (const categoryTitle of categoryAliases) {
    records.set(categoryTitle, { title: categoryTitle, data: "" });
  }
  const imageMap = /* @__PURE__ */ new Map();
  for (const row of imageRows) {
    const value = String(row.filename || "");
    const dot = value.lastIndexOf(".");
    const base = dot > 0 ? value.slice(0, dot) : value;
    const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
    if (row.filename && row.id) {
      imageMap.set(imageFileHash(base).toLowerCase() + "." + ext, row.id);
      imageMap.set("name:" + value.toLocaleLowerCase(), row.id);
    }
  }
  for (const row of imageAliasRows) {
    const value = String(row.alias || "");
    const dot = value.lastIndexOf(".");
    const base = dot > 0 ? value.slice(0, dot) : value;
    const ext = dot > 0 ? value.slice(dot + 1).toLowerCase() : "jpg";
    const key2 = imageFileHash(base).toLowerCase() + "." + ext;
    if (row.alias && row.image_id) {
      if (!imageMap.has(key2)) imageMap.set(key2, row.image_id);
      imageMap.set("name:" + value.toLocaleLowerCase(), row.image_id);
    }
  }
  const lookup = new Map(records);
  const normalizedLookup = /* @__PURE__ */ new Map();
  for (const [key2, value] of lookup) normalizedLookup.set(normalizeNamuLookupKey(key2), value);
  return {
    data: new Array(Math.max(0, Number(pageCount?.total) || 0)),
    lookup,
    normalizedLookup,
    imageMap
  };
}
var namuPageCountCache = { value: null, expiresAt: 0 };
async function getCachedNamuPageCount(env) {
  if (env.acl?.restricted) {
    const visibility = await readableTitles(env);
    return env.DB.prepare("SELECT COUNT(*) AS total FROM pages WHERE " + visibility.sql).bind(...visibility.values).first();
  }
  if (namuPageCountCache.value && namuPageCountCache.expiresAt > Date.now()) {
    return namuPageCountCache.value;
  }
  return env.DB.prepare("SELECT COUNT(*) AS total FROM pages").first().then((row) => {
    const value = { total: Number(row?.total) || 0 };
    namuPageCountCache = { value, expiresAt: Date.now() + 60 * 1e3 };
    return value;
  });
}
function rewriteNamuImageUrls(markup, imageMap) {
  let source = String(markup || "");
  if (!imageMap?.size) imageMap = /* @__PURE__ */ new Map();
  source = source.replace(
    /(["'])\/files\/([^"']+)(["'])/gi,
    (full, quote, rawName, endQuote) => {
      let filename = String(rawName || "");
      try {
        filename = decodeURIComponent(filename);
      } catch {
      }
      const dot = filename.lastIndexOf(".");
      const base = dot > 0 ? filename.slice(0, dot) : filename;
      const ext = dot > 0 ? filename.slice(dot + 1).toLowerCase() : "jpg";
      const id = imageMap.get("name:" + filename.toLocaleLowerCase()) || imageMap.get(imageFileHash(base).toLowerCase() + "." + ext);
      return id ? quote + mediaAssetPath(id) + endQuote : full;
    }
  );
  source = source.replace(
    /(["'])\/image\/([a-f0-9]{56})\.([a-z0-9]+)\.cache_v[0-9]+(?:[?#][^\"']*)?(["'])/gi,
    (full, quote, hash, ext, endQuote) => {
      const id = imageMap.get(hash.toLowerCase() + "." + ext.toLowerCase());
      return id ? quote + mediaAssetPath(id) + endQuote : full;
    }
  );
  const decodeHtml = (value) => String(value || "").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
  const escAttr = (value) => String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  source = source.replace(
    /(<a\b(?=[^>]*\bhref=["']https?:\/\/[^"']+["'])[^>]*>)(<a\b([^>]*)>([\s\S]*?)<\/a>)(<\/a>)/gi,
    (full, outerOpen, innerFull, innerAttrs, innerText, outerClose) => {
      const titleMatch = String(innerAttrs || "").match(/\btitle=["']([^"']+)["']/i);
      if (!titleMatch) return full;
      let filename = decodeHtml(titleMatch[1]).trim();
      if (!/^(?:\uD30C\uC77C|file):/i.test(filename)) return full;
      filename = filename.replace(/^(?:\uD30C\uC77C|file):/i, "").trim();
      try {
        filename = decodeURIComponent(filename);
      } catch {
      }
      const dot = filename.lastIndexOf(".");
      const base = dot > 0 ? filename.slice(0, dot) : filename;
      const ext = dot > 0 ? filename.slice(dot + 1).toLowerCase() : "jpg";
      const id = imageMap.get("name:" + filename.toLocaleLowerCase()) || imageMap.get(imageFileHash(base).toLowerCase() + "." + ext);
      const width = decodeHtml(String(innerText || "").replace(/<[^>]+>/g, "")).match(/(?:^|[|&\s])width\s*=\s*(\d+(?:\.\d+)?)/i)?.[1];
      const widthAttr = width ? ' width="' + width + '" style="width:' + width + 'px"' : "";
      const imageSrc = id ? mediaAssetPath(id) : "/files/" + encodeURIComponent(filename) + "?aonwiki_image=" + encodeURIComponent(filename);
      return outerOpen + '<img class="wiki-image" src="' + imageSrc + '" alt="' + escAttr(filename) + '" loading="lazy" decoding="async"' + widthAttr + ">" + outerClose;
    }
  );
  source = source.replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a>/gi,
    (full, attrs, inner) => {
      const titleMatch = String(attrs || "").match(/\btitle=["']([^"']+)["']/i);
      const hrefMatch = String(attrs || "").match(/\bhref=["']([^"']+)["']/i);
      const text = decodeHtml(String(inner || "").replace(/<[^>]+>/g, "")).trim();
      let filename = titleMatch?.[1] || "";
      if (/^(?:파일|file):/i.test(filename)) filename = filename.replace(/^(?:파일|file):/i, "");
      else if (/^(?:파일|file):/i.test(text)) filename = text.replace(/^(?:파일|file):/i, "");
      else if (hrefMatch && /(?:^|[\\/])(?:파일|file):/i.test(hrefMatch[1])) {
        filename = decodeHtml(hrefMatch[1]).replace(/^.*?(?:파일|file):/i, "");
      } else return full;
      filename = decodeHtml(filename).trim();
      try {
        filename = decodeURIComponent(filename);
      } catch {
      }
      const dot = filename.lastIndexOf(".");
      const base = dot > 0 ? filename.slice(0, dot) : filename;
      const ext = dot > 0 ? filename.slice(dot + 1).toLowerCase() : "jpg";
      const id = imageMap.get("name:" + filename.toLocaleLowerCase()) || imageMap.get(imageFileHash(base).toLowerCase() + "." + ext);
      if (!id) return full;
      return '<span class="wiki-image-align-normal"><span class="wiki-image-wrapper"><a href="' + mediaAssetPath(id) + '" rel="nofollow"><img class="wiki-image" src="' + mediaAssetPath(id) + '" alt="' + escAttr(filename) + '" loading="lazy" decoding="async"></a></span></span>';
    }
  );
  return source;
}
async function sanitizeServerWikiHtml(markup) {
  const source = String(markup || "");
  if (!/<(?:script|style|object|embed|form|input|button|link|meta|iframe|svg|math|base|applet)\b|\bon[a-z]+\s*=|style\s*=|(?:href|src|poster)\s*=\s*["']\s*(?:javascript|data|vbscript):|srcdoc\s*=|formaction\s*=|xlink:href\s*=/i.test(source)) {
    return source;
  }
  const input = new Response(source, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  const rewritten = new HTMLRewriter().on("*", {
    element(element) {
      const tag = String(element.tagName || "").toUpperCase();
      if (["SCRIPT", "STYLE", "OBJECT", "EMBED", "FORM", "INPUT", "BUTTON", "LINK", "META"].includes(tag)) {
        element.remove();
        return;
      }
      if (!SERVER_WIKI_TAGS.has(tag)) {
        element.removeAndKeepContent();
        return;
      }
      for (const [rawName, rawValue] of [...element.attributes]) {
        const name = String(rawName).toLowerCase(), value = String(rawValue || "");
        if (name === "onclick") {
          if (tag === "A" && /^javascript:namumark_heading_folding\('[a-f0-9_]+', this\);?$/i.test(value)) element.setAttribute("data-namumark-action", "heading-fold");
          element.removeAttribute(rawName);
          continue;
        }
        if (name.startsWith("on") || !SERVER_WIKI_ATTRS.has(name)) {
          element.removeAttribute(rawName);
          continue;
        }
        if (name === "style") {
          const safe = sanitizeServerWikiStyle(value);
          if (safe) element.setAttribute("style", safe);
          else element.removeAttribute("style");
          continue;
        }
        if (["href", "src", "poster"].includes(name) && /^\s*(?:javascript|data|vbscript):/i.test(value)) {
          element.removeAttribute(rawName);
          continue;
        }
        if (name === "href" && /^\s*\/\//.test(value)) element.removeAttribute(rawName);
      }
      if (tag === "A") {
        const href = element.getAttribute("href") || "";
        if (/^https?:\/\//i.test(href)) {
          element.setAttribute("target", "_blank");
          element.setAttribute("rel", "noopener noreferrer");
        }
      }
      if (tag === "A") {
        const classes = (element.getAttribute("class") || "").split(/\s+/);
        if (classes.includes("not-exist")) {
          const current = element.getAttribute("style") || "";
          const cleaned = current.split(";").filter((part) => !/^\s*(?:color|text-decoration)(?:\s|:)/i.test(part)).join(";");
          element.setAttribute("style", (cleaned ? cleaned.replace(/;?$/, ";") : "") + "color:#d1242f;text-decoration:underline;");
        }
      }
      if (tag === "IFRAME") {
        const src = element.getAttribute("src") || "";
        const allowedHosts = /* @__PURE__ */ new Set(["www.youtube.com", "youtube.com", "www.instagram.com", "www.facebook.com", "www.tiktok.com", "twitframe.com", "tv.kakao.com", "tv.naver.com", "embed.nicovideo.jp", "player.vimeo.com"]);
        try {
          const parsed = new URL(src);
          if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) {
            element.remove();
            return;
          }
          element.setAttribute("src", parsed.href);
          element.setAttribute("loading", "lazy");
          element.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          element.setAttribute("allowfullscreen", "");
        } catch {
          element.remove();
          return;
        }
      }
    }
  }).transform(input);
  return await rewritten.text();
}
var namuRenderCache = /* @__PURE__ */ new Map();
var namuRenderCacheSchemaReady = false;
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
var namuPageResponseCache = /* @__PURE__ */ new Map();
var namuPageGeneration = 0;
function clearNamuPageResponseCache() {
  namuPageGeneration++;
  namuPageResponseCache.clear();
}
function invalidateNamuServerIndexes() {
  namuRenderCache.clear();
  clearNamuPageResponseCache();
}
function mergeNamuRenderMetadata(metadata, source) {
  const value = metadata && typeof metadata === "object" ? { ...metadata } : {};
  value.categories = extractNamuCategoryNames(source);
  return value;
}
function parseTableColorRgb(value) {
  const input = String(value || "").trim().toLowerCase();
  const named = { black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", gray: "#808080", grey: "#808080", navy: "#000080", teal: "#008080" };
  const color = named[input] || input;
  let match = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (match) {
    const hex = match[1].length === 3 ? match[1].split("").map((c) => c + c).join("") : match[1];
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  match = color.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
  if (match) return [Number(match[1]), Number(match[2]), Number(match[3])];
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
  const linear = (value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
}
function tableContrast(a, b) {
  const x = tableLuminance(a), y = tableLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function chooseTableTextColor(backgroundValue, foregroundValue, theme) {
  const canvas = theme === "dark" ? [26, 29, 32] : [255, 255, 255];
  const background = parseTableColorRgb(backgroundValue) || canvas;
  const foreground = parseTableColorRgb(foregroundValue);
  if (foreground && tableContrast(foreground, background) >= 4.5) return foregroundValue;
  const black = [0, 0, 0], white = [255, 255, 255];
  return tableContrast(black, background) >= tableContrast(white, background) ? "#000000" : "#ffffff";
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
  const getThemeValue = (levels, key2, theme) => {
    for (const properties of levels) {
      const paired = properties["--aonwiki-table-" + key2 + "-" + theme];
      if (paired) return resolveThemeTableColor(paired, theme);
      if (key2 === "bg") {
        const fixed = properties["background-color"] || properties.background || "";
        if (fixed && !/^transparent$/i.test(fixed)) return resolveThemeTableColor(fixed, theme);
      } else if (key2 === "fg" && properties.color && !/^var\(/i.test(properties.color)) {
        return resolveThemeTableColor(properties.color, theme);
      }
    }
    return "";
  };
  const rewriter = new HTMLRewriter().on("table", { element(el) {
    tableStack.push(getInlineStyleProperties(el));
  }, endTag() {
    tableStack.pop();
  } }).on("tr", { element(el) {
    rowStack.push(getInlineStyleProperties(el));
  }, endTag() {
    rowStack.pop();
  } }).on("td, th", {
    element(el) {
      const levels = [getInlineStyleProperties(el), rowStack[rowStack.length - 1] || {}, tableStack[tableStack.length - 1] || {}];
      const authoredLightBg = getThemeValue(levels, "bg", "light");
      const authoredDarkBg = getThemeValue(levels, "bg", "dark");
      const lightBg = authoredLightBg || authoredDarkBg || "#ffffff";
      const darkBg = authoredDarkBg || authoredLightBg || "#1a1d20";
      const lightFg = getThemeValue(levels, "fg", "light");
      const darkFg = getThemeValue(levels, "fg", "dark");
      const lightText = chooseTableTextColor(lightBg, lightFg, "light");
      const darkText = chooseTableTextColor(darkBg, darkFg, "dark");
      const current = el.getAttribute("style") || "";
      el.setAttribute(
        "style",
        (current.trim() ? current.trim().replace(/;?$/, ";") : "") + "--aonwiki-table-auto-fg-light:" + lightText + ";--aonwiki-table-auto-fg-dark:" + darkText + ";color:light-dark(var(--aonwiki-table-auto-fg-light,var(--wiki-text)),var(--aonwiki-table-auto-fg-dark,var(--wiki-text)));"
      );
      if (lightFg || darkFg) el.setAttribute("data-aonwiki-authored-fg", "1");
      else el.removeAttribute("data-aonwiki-authored-fg");
    }
  });
  return await rewriter.transform(new Response(String(markup || ""), {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  })).text();
}
async function expandAonIncludes(env, source) {
  const text = String(source || "");
  const seen = /* @__PURE__ */ new Set(["\uC544\uC628"]);
  const names = [...new Set(collectIncludeTargets(text))].filter((name) => name && !seen.has(name) && (!env.acl || env.acl.publicRead(name))).slice(0, 50);
  if (!names.length) return text;
  const placeholders = names.map(() => "?").join(",");
  const result = await env.DB.prepare(
    "SELECT title, content FROM pages WHERE title IN (" + placeholders + ")"
  ).bind(...names).all();
  const rows = new Map((result.results || []).map((row) => [String(row.title), String(row.content || "")]));
  return replaceNamuIncludesOutsideCode(text, (match, rawName) => {
    const name = String(rawName || "").split(",")[0].trim();
    if (rawName.includes(",") && rawName.includes("=")) return match;
    if (!name || name.includes("=") || !rows.has(name)) return match;
    return "\n" + rows.get(name) + "\n";
  });
}
async function buildAonClientRenderPayload(env, title, source, linkColors = {}) {
  const expandedSource = await expandAonIncludes(env, source);
  const extracted = extractAdminLinkColors(expandedSource);
  const renderSource = extracted.content;
  const database = await buildNamuServerDatabase(env, title, source);
  const records = [...database.lookup.values()].map((item) => ({
    title: String(item.title || ""),
    data: String(item.data || "")
  }));
  const imageMap = {};
  for (const [key2, id] of database.imageMap || []) {
    if (id) imageMap[String(key2)] = String(id);
  }
  return {
    source: renderSource,
    records,
    pageCount: Number(database.data?.length) || 0,
    imageMap,
    linkColors: linkColors || {}
  };
}
async function renderApiDocument(env, title, content, linkColors) {
  let rendered = {};
  let clientRender = null;
  if (content.length > 6e3 || title === "\uC544\uC628") {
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
    metadata: mergeNamuRenderMetadata(rendered.metadata, content),
    imageMap: rendered.imageMap || {},
    clientRender,
    engine: clientRender ? "namumark-client" : "namumark-worker"
  };
}
async function renderNamuMarkupOnWorker(env, title, source, linkColors = {}, cacheOnly = false) {
  const sourceText = String(source || "");
  const colors = {};
  for (const key2 of ADMIN_LINK_COLOR_KEYS) {
    const color = normalizeAdminLinkColor(linkColors?.[key2]);
    if (color) colors[key2] = color;
  }
  const sourceDigest = namuFileHash(sourceText + "\n" + JSON.stringify(colors));
  const includeVersion = /\[include\(/i.test(sourceText) ? ":link-targets-v1" : "";
  const cacheKey = "namutest-main-v7-include-category-isolation:" + String(title) + ":" + sourceDigest + includeVersion;
  const shared = !env.acl?.restricted;
  const cached = shared && namuRenderCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pending = (async () => {
    if (shared) try {
      await ensureNamuRenderCacheSchema(env);
      const stored = await env.DB.prepare("SELECT source_hash, html, metadata_json FROM namu_render_cache WHERE title = ?").bind(title).first();
      if (stored && stored.source_hash === cacheKey) {
        let metadata = {};
        try {
          metadata = JSON.parse(stored.metadata_json || "{}");
        } catch {
        }
        metadata = mergeNamuRenderMetadata(metadata, sourceText);
        const value2 = { html: String(stored.html || ""), metadata, imageMap: metadata.imageMap || {} };
        namuRenderCache.set(cacheKey, { value: value2, expiresAt: Date.now() + 15 * 60 * 1e3 });
        return value2;
      }
    } catch (error) {
      console.warn("AonWiki persistent render cache read failed:", error);
    }
    if (cacheOnly) return null;
    const renderSource = title === "\uC544\uC628" ? await expandAonIncludes(env, sourceText) : sourceText;
    const extracted = extractAdminLinkColors(renderSource);
    const renderText = extracted.content;
    const database = await buildNamuServerDatabase(env, title, sourceText);
    ensureAonNamuWasm();
    const options = new RendererOptions();
    options.document_url_prefix = "/w/";
    options.document_query_prefix = "/w/";
    options.dark_class = "dark";
    const callbacks = {
      documentExists(name) {
        const raw = String(name || "").trim();
        const key2 = raw.replace(/^(?:\uD30C\uC77C|file):/i, "");
        return database.lookup.has(raw) || database.lookup.has(key2) || database.lookup.has("\uD30C\uC77C:" + key2) || database.lookup.has("file:" + key2) || database.lookup.has("category:" + key2) || database.normalizedLookup.has(normalizeNamuLookupKey(raw));
      },
      getDocumentContent(name) {
        const raw = String(name || "").trim();
        const key2 = raw.replace(/^(?:\uD30C\uC77C|file):/i, "");
        return (database.lookup.get(raw) || database.lookup.get(key2) || database.lookup.get("\uD30C\uC77C:" + key2) || database.lookup.get("file:" + key2) || database.lookup.get("category:" + key2) || database.normalizedLookup.get(normalizeNamuLookupKey(raw)))?.data || "";
      },
      getPagecount() {
        return Number(database.data.length) || 0;
      }
    };
    const parsed = parse_with_callbacks_and_options(renderText, callbacks, options);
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
    const cleanHtml = rewriteNamuImageUrls(await sanitizeServerWikiHtml(parsedHtml), database.imageMap);
    const contrastedHtml = /<table\b/i.test(cleanHtml) ? await applyTableTextContrast(cleanHtml) : cleanHtml;
    const value = { html: buildAdminLinkColorMarkup(contrastedHtml, colors), metadata: { ...mergeNamuRenderMetadata(parsedMetadata, sourceText), imageMap: Object.fromEntries(database.imageMap || []) }, imageMap: Object.fromEntries(database.imageMap || []) };
    if (!shared) return value;
    namuRenderCache.set(cacheKey, { value, expiresAt: Date.now() + 15 * 60 * 1e3 });
    if (namuRenderCache.size > 300) {
      const oldest = namuRenderCache.keys().next().value;
      if (oldest) namuRenderCache.delete(oldest);
    }
    if (value.html.length <= 25e4) {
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
      } catch {
      }
    }
    return value;
  })();
  return pending;
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}
function safeJsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
function rewriteFrontendAssets(html, frontendOrigin, localAssets = false) {
  const baseUrl = new URL(frontendOrigin.replace(/\/+$/, "") + "/");
  const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : baseUrl.pathname + "/";
  const staticAssets = /* @__PURE__ */ new Set([
    "style.css",
    "icons.css",
    "app.bundle.js",
    "theme.js",
    "namumark-aon.css",
    "namumark-interactions-aon.css",
    "aonwiki-mark.svg",
    "design-system.css"
  ]);
  return String(html).replace(/\b(href|src)\s*=\s*(["'])(.*?)\2/gi, (attribute, name, quote, rawUrl) => {
    let parsed;
    try {
      parsed = new URL(String(rawUrl).trim(), baseUrl);
    } catch {
      return attribute;
    }
    if (parsed.origin !== baseUrl.origin || !parsed.pathname.startsWith(basePath)) return attribute;
    let assetPath;
    try {
      assetPath = decodeURIComponent(parsed.pathname.slice(basePath.length));
    } catch {
      return attribute;
    }
    if (!staticAssets.has(assetPath)) return attribute;
    parsed.searchParams.set("aonfix", "20261115-include-category-isolation-v1");
    const prefix = localAssets ? "/" : "/aon/";
    return name + "=" + quote + prefix + assetPath + parsed.search + parsed.hash + quote;
  });
}
var CACHEABLE_STATIC_ASSETS = /* @__PURE__ */ new Set([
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
var CACHEABLE_STATIC_ASSET_PATTERN = /\.(?:js|css|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|wasm)$/i;
var LONG_LIVED_STATIC_CACHE_CONTROL = "public, max-age=31536000, immutable";
function isCacheableStaticAsset(pathname) {
  const basename = pathname.split("/").pop() || "";
  return CACHEABLE_STATIC_ASSETS.has(basename) || CACHEABLE_STATIC_ASSET_PATTERN.test(pathname);
}
var FRONTEND_TRANSIENT_STATUSES = /* @__PURE__ */ new Set([429, 500, 502, 503, 504]);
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
      await new Promise((resolve) => setTimeout(resolve, 120 * (attempt + 1)));
    }
  }
  if (lastResponse) return lastResponse;
  throw lastError || new Error("\uD504\uB7F0\uD2B8\uC5D4\uB4DC \uC11C\uBC84\uC5D0 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
}
var frontendShellCache = { value: null, expiresAt: 0, staleUntil: 0 };
var frontendAssetCache = /* @__PURE__ */ new Map();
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
      expiresAt: Date.now() + 15 * 60 * 1e3,
      staleUntil: Date.now() + 24 * 60 * 60 * 1e3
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
  const staleShell = frontendShellCache.value && frontendShellCache.staleUntil > Date.now() ? frontendShellCache.value : null;
  return (async () => {
    const frontendOrigin = String(env.FRONTEND_ORIGIN || "https://hiakdhs323-cmd.github.io/aon").replace(/\/$/, "");
    const hasLocalAssets = Boolean(env.ASSETS && typeof env.ASSETS.fetch === "function");
    let localAssetError = null;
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
              expiresAt: Date.now() + 15 * 60 * 1e3,
              staleUntil: Date.now() + 24 * 60 * 60 * 1e3
            };
            return value;
          }
        }
      } catch (error) {
        localAssetError = error;
      }
      console.warn(
        "AonWiki local frontend shell unavailable; falling back to FRONTEND_ORIGIN:",
        localAssetError?.message || localAssetError
      );
    }
    try {
      const upstream = await fetchFrontendWithRetry(
        frontendOrigin + "/?aonwiki-shell=20261115-static-shell-fallback-v1",
        { headers: { "Accept": "text/html" }, cf: { cacheTtl: 300, cacheEverything: true } }
      );
      if (!upstream.ok) {
        const error = new Error("\uD504\uB7F0\uD2B8\uC5D4\uB4DC HTML\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: " + upstream.status);
        error.status = FRONTEND_TRANSIENT_STATUSES.has(upstream.status) ? 503 : upstream.status;
        throw error;
      }
      const shell = await upstream.text();
      if (!shell.includes('id="article"')) {
        const error = new Error("\uD504\uB7F0\uD2B8\uC5D4\uB4DC \uBB38\uC11C \uD15C\uD50C\uB9BF\uC5D0 article \uC601\uC5ED\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");
        error.status = 502;
        throw error;
      }
      const value = {
        shell: rewriteFrontendAssets(shell, frontendOrigin, false),
        origin: frontendOrigin
      };
      frontendShellCache = {
        value,
        expiresAt: Date.now() + 15 * 60 * 1e3,
        staleUntil: Date.now() + 24 * 60 * 60 * 1e3
      };
      return value;
    } catch (error) {
      const transient = !Number(error?.status) || FRONTEND_TRANSIENT_STATUSES.has(Number(error.status));
      if (staleShell && transient) {
        console.warn("AonWiki serving the last known-good frontend shell:", error?.message || error);
        frontendShellCache.expiresAt = Date.now() + 15 * 1e3;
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
    page.title === LICENSE_PAGE ? LICENSE_PROTECTION : env.DB.prepare("SELECT level, reason, protected_by, updated_at FROM page_protections WHERE title = ?").bind(page.title).first(),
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
async function viewerDocument(request, env, title, data) {
  const viewer = await currentUser(request, env);
  if (!data.page) {
    const [denied, stars2] = await Promise.all([
      checkPageEditPermission(env, viewer || anonymousEditorIdentity(request), title),
      data.deleted ? starSummary(env.DB, title, viewer) : { starCount: 0, starred: false }
    ]);
    return { ...data, ...stars2, canCreate: !denied };
  }
  const [page, stars] = await Promise.all([
    pageForViewer(request, env, data.page, viewer),
    starSummary(env.DB, data.page.title, viewer)
  ]);
  return { ...data, ...stars, page: { ...page, ...stars } };
}
function publicSiteOrigin(request, env) {
  return new URL(request.url).origin.replace(/\/$/, "");
}
function escapeXml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" })[char]);
}
function sitemapLastmod(value) {
  const raw = String(value ?? "").trim();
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
    if (!title || title === "\uB300\uBB38" || title === "." || title === ".." || env.acl && !env.acl.publicRead(title)) continue;
    const lastmod = sitemapLastmod(page.updated_at);
    urls.push("<url><loc>" + escapeXml(origin + "/w/" + encodeURIComponent(title)) + "</loc>" + (lastmod ? "<lastmod>" + escapeXml(lastmod) + "</lastmod>" : "") + "</url>");
  }
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join("") + "</urlset>";
}
function decodePreviewEntities(value) {
  return String(value || "").replace(/&#x([0-9a-f]{1,8});?/gi, (_match, hex) => {
    const point = Number.parseInt(hex, 16);
    return point > 0 && point <= 1114111 && !(point >= 55296 && point <= 57343) ? String.fromCodePoint(point) : " ";
  }).replace(/&#([0-9]{1,8});?/g, (_match, decimal) => {
    const point = Number.parseInt(decimal, 10);
    return point > 0 && point <= 1114111 && !(point >= 55296 && point <= 57343) ? String.fromCodePoint(point) : " ";
  }).replace(/&nbsp;|&ensp;|&emsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'").replace(/&hellip;/gi, "\u2026").replace(/&ndash;/gi, "\u2013").replace(/&mdash;/gi, "\u2014").replace(/&lsquo;|&rsquo;/gi, "'").replace(/&ldquo;|&rdquo;/gi, '"');
}
function renderedHtmlToPreviewText(markup) {
  return decodePreviewEntities(String(markup || "").replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<img\b[^>]*\balt=(["'])(.*?)\1[^>]*>/gi, " $2 ").replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6]|tr|td|th|section|article|blockquote|pre|ul|ol|table|figure|figcaption)\s*>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/[\u00a0\s]+/g, " ").trim();
}
function namuSourceToPreviewText(source, preserveParagraphs = false) {
  let value = String(source || "").replace(/<!--[\s\S]*?-->/g, " ").replace(/\[include\([\s\S]*?\)\]/gi, " ").replace(/^\s*\[\[(?:분류|category):[^\]]+\]\]\s*$/gim, " ").replace(/\[\[(?:분류|category):[^\]]+\]\]/gi, " ").replace(/\[\[(?:파일|file):([^\]|]+)(?:\|([^\]]*))?\]\]/gi, (_match, _filename, caption) => caption ? " " + caption + " " : " ").replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/^\s*={1,6}\s*(.*?)\s*={1,6}\s*$/gm, "$1").replace(/^\s*\[\s*(?:목차|clearfix|tableofcontents)\s*\]\s*$/gim, " ").replace(/\[\*([^\]]*)\]/g, "$1").replace(/\{\{\{#!(?:wiki|folding|fold|if|linkcolor)\b[^\r\n]*(?:\r?\n)?/gi, " ").replace(/\{\{\{(?:#[\w-]+|\+\d+|-\d+)?\s*/g, " ").replace(/\}\}\}/g, " ").replace(/'''|''|~~|\^\^|,,/g, " ").replace(/<[^>]*>/g, " ").replace(/\|\|/g, " ").replace(/^\s*\|[-:| ]+\|\s*$/gm, " ");
  const decoded = decodePreviewEntities(value);
  if (preserveParagraphs) {
    return decoded.split(/\r?\n[ \t]*\r?\n/).map(
      (paragraph) => paragraph.replace(/[\u00a0\s]+/g, " ").trim()
    ).filter(Boolean).join("\n\n");
  }
  return decoded.replace(/[\u00a0\s]+/g, " ").trim();
}
function buildWikiTextFallbackHtml(sourcePreviewText) {
  const text = String(sourcePreviewText || "").trim();
  if (!text) return "";
  return text.split("\n\n").map(
    (paragraph) => '<p class="namumark-ssr-text-fallback">' + escapeHtml(paragraph) + "</p>"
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
      "alternateName": "\uC544\uC628 \uC704\uD0A4",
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
  const limit = Number(configuredLimit);
  const extendedBudget = Number.isInteger(limit) && limit > 6e3 && limit <= 2e5;
  return !extendedBudget && title === "\uC544\uC628" || sourceText.length > (extendedBudget ? limit : 6e3);
}
async function renderFullWikiDocument(request, env, title) {
  const [{ shell }, page] = await Promise.all([loadFrontendShell(env), findWikiPage(env, title)]);
  const articleSlot = '<article id="article" class="namumark-content-host"></article>';
  if (!shell.includes(articleSlot)) throw new Error("\uD504\uB7F0\uD2B8\uC5D4\uB4DC \uBB38\uC11C \uBCF8\uBB38 \uC2AC\uB86F\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  const found = Boolean(page);
  const actualTitle = found ? page.title : title;
  if (!canReadPage(env, title) || !canReadPage(env, actualTitle)) {
    return new Response(request.method === "HEAD" ? null : shell, {
      status: 403,
      headers: { ...getSecurityHeaders(), "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
    });
  }
  const deleted = !found && await wasPageDeleted(env, actualTitle);
  const linkColors = found ? await getPageLinkColors(env, actualTitle) : {};
  const sourceText = found ? String(page.content || "") : "";
  let rendered = { html: "", metadata: {} };
  let clientRenderPending = false;
  if (found) {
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
    protection = actualTitle === LICENSE_PAGE ? LICENSE_PROTECTION : await env.DB.prepare("SELECT level, reason, protected_by, updated_at FROM page_protections WHERE title = ?").bind(actualTitle).first();
  }
  await ensureOfficialDocumentSchema(env);
  const official = found ? await env.DB.prepare("SELECT marked_by, updated_at FROM official_documents WHERE title = ?").bind(actualTitle).first() : null;
  const titleText = found ? actualTitle : actualTitle + (deleted ? " (\uC0AD\uC81C\uB41C \uBB38\uC11C)" : " (\uBB38\uC11C \uC5C6\uC74C)");
  const missingMessage = deleted ? "\uD574\uB2F9 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." : "\uC544\uC9C1 \uC791\uC131\uB418\uC9C0 \uC54A\uC740 \uBB38\uC11C\uC785\uB2C8\uB2E4.";
  const renderedPreviewText = found && rendered.html ? renderedHtmlToPreviewText(rendered.html) : "";
  const sourcePreviewText = found && (!renderedPreviewText || clientRenderPending) ? namuSourceToPreviewText(sourceText, clientRenderPending) : "";
  const textFallbackHtml = found && clientRenderPending ? buildWikiTextFallbackHtml(sourcePreviewText) : "";
  const description = found ? (renderedPreviewText || sourcePreviewText || actualTitle + " \uBB38\uC11C").replace(/\s+/g, " ").slice(0, 240) : missingMessage;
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
    found || deleted ? starSummary(env.DB, actualTitle, ssrUser) : { starCount: 0, starred: false }
  ]);
  const state = {
    title: actualTitle,
    ...stars,
    updatedAt: found ? page.updated_at : "",
    content: found ? String(page.content || "") : "",
    metadata: found ? mergeNamuRenderMetadata(rendered.metadata, page.content || "") : { categories: [], backlinks: [] },
    protection: { level: protection?.level || "none", reason: protection?.reason || "" },
    official: Boolean(official),
    canEdit: found ? !ssrEditDenied : false,
    canMove: actualTitle !== LICENSE_PAGE && !!ssrUser && !ssrEditDenied && (!env.acl || env.acl.allowed(actualTitle, "move")),
    canDelete: actualTitle !== LICENSE_PAGE && !!ssrUser && !ssrEditDenied && (!env.acl || env.acl.allowed(actualTitle, "delete")),
    canRequest: !env.acl || env.acl.allowed(actualTitle, "edit_request"),
    exists: found,
    deleted,
    clientRenderPending
  };
  const indexable = found && (!env.acl || env.acl.publicRead(title) && env.acl.publicRead(actualTitle));
  const pageSeoTags = [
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
    '<script type="application/ld+json" id="aonwiki-page-jsonld">' + safeJsonForHtml(pageStructuredData) + "<\/script>"
  ].join("\n");
  let html = shell.replace(/<title>[\s\S]*?<\/title>/i, () => "<title>" + escapeHtml(titleText) + " - AonWiki</title>").replace(/<meta name="description"[^>]*>\s*/gi, "").replace(/<meta name="robots"[^>]*>\s*/gi, "").replace(/<meta property="og:[^"]+"[^>]*>\s*/gi, "").replace(/<meta name="twitter:[^"]+"[^>]*>\s*/gi, "").replace(/<link rel="canonical"[^>]*>\s*/gi, "").replace(/<script[^>]*id="aonwiki-(?:website|page)-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, "");
  const themeColorPattern = /<meta name="theme-color"[^>]*>/i;
  if (themeColorPattern.test(html)) {
    html = html.replace(themeColorPattern, (match) => match + "\n" + pageSeoTags);
  } else {
    html = html.replace(/<\/head>/i, () => pageSeoTags + "\n</head>");
  }
  html = html.replace('<html lang="ko">', '<html lang="ko" data-reader>');
  html = html.replace("<body>", '<body data-ssr-page="true">').replace('<span id="save-page-count">0</span>', '<span id="save-page-count">' + state.starCount + "</span>").replace(/<button id="save-page"[^>]*>/, (button) => state.starred ? button.replace('aria-pressed="false"', 'aria-pressed="true"').replaceAll("\uB0B4 \uBB38\uC11C\uD568\uC5D0 \uCD94\uAC00", "\uB0B4 \uBB38\uC11C\uD568\uC5D0\uC11C \uC81C\uAC70") : button).replace('<section id="document-view" class="document-view" hidden>', '<section id="document-view" class="document-view">').replace('<h1 id="title"></h1>', () => '<h1 id="title">' + escapeHtml(titleText) + "</h1>").replace('<span id="crumb"></span>', () => '<span id="crumb">' + escapeHtml(actualTitle) + "</span>").replace('<span id="template-status" class="template-status" hidden>\uACF5\uC2DD \uD2C0 \uBB38\uC11C</span>', state.official && /^(?:틀|template):/i.test(actualTitle) ? '<span id="template-status" class="template-status">\uACF5\uC2DD \uD2C0 \uBB38\uC11C</span>' : '<span id="template-status" class="template-status" hidden>\uACF5\uC2DD \uD2C0 \uBB38\uC11C</span>').replace('<span id="official-status" class="official-status" hidden>\uACF5\uC2DD \uBB38\uC11C</span>', state.official ? '<span id="official-status" class="official-status">\uACF5\uC2DD \uBB38\uC11C</span>' : '<span id="official-status" class="official-status" hidden>\uACF5\uC2DD \uBB38\uC11C</span>').replace('<div id="message" class="notice" role="status"></div>', '<div id="message" class="notice" role="status">' + (found ? "" : missingMessage) + "</div>").replace(articleSlot, () => '<article id="article" class="namumark-wasm-content"' + (clientRenderPending ? ' data-client-render-pending="true"' : "") + ">" + (rendered.html || textFallbackHtml) + "</article>").replace('id="edit" class="title-button" type="button" hidden>\uD3B8\uC9D1', () => 'id="edit" class="title-button" type="button"><span class="aon-ui-icon" aria-hidden="true" data-aon-icon="' + (!found ? "plus" : state.canEdit ? "doc-edit" : "doc-request") + '"></span><span class="aon-icon-label">' + (!found ? "\uBB38\uC11C \uB9CC\uB4E4\uAE30" : state.canEdit ? "\uD3B8\uC9D1" : "\uD3B8\uC9D1 \uC694\uCCAD") + "</span>").replace('id="discussion-tab" type="button" hidden', 'id="discussion-tab" type="button"' + (found ? "" : " hidden")).replace('id="backlinks-tab" type="button" hidden', 'id="backlinks-tab" type="button"' + (found ? "" : " hidden"));
  const appScriptPattern = /<script\b(?=[^>]*\bsrc=["'](?:\/aon)?\/?(?:app\.bundle\.js|app\.js)(?:\?[^"']*)?["'])[^>]*>\s*<\/script>/i;
  const appScriptMatch = html.match(appScriptPattern);
  if (!appScriptMatch) throw new Error("\uD504\uB7F0\uD2B8\uC5D4\uB4DC app.bundle.js/app.js \uC2A4\uD06C\uB9BD\uD2B8 \uC704\uCE58\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
  const ssrStateScript = '<script id="aonwiki-ssr-state" type="application/json">' + safeJsonForHtml(state) + "<\/script>";
  html = html.replace(appScriptPattern, () => ssrStateScript + "\n" + appScriptMatch[0]);
  return new Response(request.method === "HEAD" ? null : html, {
    status: found ? 200 : 404,
    headers: { ...getSecurityHeaders(), "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-AonWiki-Render": clientRenderPending ? "text-fallback" : "full-document" }
  });
}
var PASSWORD_HASH_ITERATIONS = 6e5;
var userSchemaReady = false;
async function ensureUserSchema(env) {
  if (!userSchemaReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL, password_iterations INTEGER NOT NULL DEFAULT 100000)").run();
    const columns = await env.DB.prepare("PRAGMA table_info(users)").all();
    if (!(columns.results || []).some((column) => column.name === "password_iterations")) {
      await env.DB.prepare("ALTER TABLE users ADD COLUMN password_iterations INTEGER NOT NULL DEFAULT 100000").run();
    }
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, absolute_expires_at TEXT NOT NULL DEFAULT '')").run();
    const sessionColumns = await env.DB.prepare("PRAGMA table_info(sessions)").all();
    if (!(sessionColumns.results || []).some((column) => column.name === "absolute_expires_at")) {
      await env.DB.prepare("ALTER TABLE sessions ADD COLUMN absolute_expires_at TEXT NOT NULL DEFAULT ''").run();
    }
    await env.DB.prepare("UPDATE sessions SET absolute_expires_at = expires_at WHERE absolute_expires_at IS NULL OR absolute_expires_at = ''").run();
    userSchemaReady = true;
  }
}
var MAX_PBKDF2_ITERATIONS_PER_CALL = 1e5;
async function passwordHash(password, salt, iterations = PASSWORD_HASH_ITERATIONS) {
  const rounds = Math.max(1e5, Math.min(1e6, Number(iterations) || PASSWORD_HASH_ITERATIONS));
  const encoder = new TextEncoder();
  if (rounds <= MAX_PBKDF2_ITERATIONS_PER_CALL) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: rounds,
      hash: "SHA-256"
    }, material, 256);
    return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  let value = encoder.encode(password);
  let remaining = rounds;
  let stage = 0;
  while (remaining > 0) {
    const stageRounds = Math.min(MAX_PBKDF2_ITERATIONS_PER_CALL, remaining);
    const material = await crypto.subtle.importKey("raw", value, "PBKDF2", false, ["deriveBits"]);
    const stageSalt = encoder.encode("AonWiki-PBKDF2-SHA256-chain-v1:" + String(salt) + ":" + stage);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: stageSalt,
      iterations: stageRounds,
      hash: "SHA-256"
    }, material, 256);
    value = new Uint8Array(bits);
    remaining -= stageRounds;
    stage += 1;
  }
  return [...value].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function aclTitles(env, denied) {
  if (denied) {
    if (!denied.size) return [];
    await ensurePageAliasSchema(env);
    const { results } = await env.DB.prepare(
      "SELECT title, alias FROM page_aliases WHERE title IN (SELECT value FROM json_each(?))"
    ).bind(JSON.stringify([...denied])).all();
    return results;
  }
  await Promise.all([ensureRevisionSchema(env), ensurePageAliasSchema(env), ensureDiscussionSchema(env), ensureEditRequestSchema(env)]);
  const rows = await env.DB.prepare(`SELECT title, NULL AS alias FROM pages
    UNION SELECT title, NULL FROM revisions
    UNION SELECT page_title, NULL FROM discussions WHERE page_title <> ''
    UNION SELECT page_title, NULL FROM edit_requests
    UNION SELECT title, alias FROM page_aliases`).all();
  return rows.results;
}
var indexedPages = /* @__PURE__ */ new WeakSet();
async function ensurePagePollIndex(db) {
  if (indexedPages.has(db)) return;
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_pages_created_at ON pages(created_at DESC, title, updated_at)").run();
  indexedPages.add(db);
}
var contributionPaths = /* @__PURE__ */ new Set([
  "/api/register",
  "/api/page",
  "/api/revision/restore",
  "/api/discussions",
  "/api/discussion",
  "/api/discussion/reply",
  "/api/discussion/post",
  "/api/edit-request",
  "/api/upload",
  "/api/file"
]);
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = getCors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (isStateChangingMethod(request.method) && url.pathname.startsWith("/api/") && !isTrustedStateChangingRequest(request, env)) return response({ error: "\uBCF4\uC548\uC0C1 \uD5C8\uC6A9\uB418\uC9C0 \uC54A\uC740 \uC694\uCCAD\uC785\uB2C8\uB2E4." }, 403, cors);
    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 2 * 1024 * 1024) return response({ error: "\uC694\uCCAD \uBCF8\uBB38\uC740 2MB \uC774\uD558\uB9CC \uD5C8\uC6A9\uB429\uB2C8\uB2E4." }, 413, cors);
    if (isStateChangingMethod(request.method) && !request.headers.get("Content-Length")) {
      const probe = await request.clone().arrayBuffer();
      if (probe.byteLength > 2 * 1024 * 1024) return response({ error: "\uC694\uCCAD \uBCF8\uBB38\uC740 2MB \uC774\uD558\uB9CC \uD5C8\uC6A9\uB429\uB2C8\uB2E4." }, 413, cors);
    }
    try {
      const passivePagePoll = url.pathname === "/api/pages" && url.searchParams.has("created_after");
      if (!passivePagePoll && (url.pathname.startsWith("/api/") || url.pathname === "/" || url.pathname.startsWith("/w/"))) {
        await refreshSessionIdleTimeout(request, env);
      }
      if (url.pathname.startsWith("/w/") || url.pathname === "/offline-index" || url.pathname === "/sitemap.xml" || /^\/api\/(?:acl|page|pages|page-index|home|render|stars?|history|revision|recent|backlinks|categories|category|special-pages|discussions?|discussion-requests|edit-requests?)(?:\/|$)/.test(url.pathname)) {
        const acl = await loadAcl(
          env,
          request,
          pageNamespace,
          () => currentUser(request, env),
          (denied) => aclTitles(env, denied)
        );
        env = { ...env, acl };
      }
      if (url.pathname === "/offline-index" && ["GET", "HEAD"].includes(request.method)) {
        return Response.redirect(new URL("/Search", url.origin), 302);
      }
      if (url.pathname === "/api/stars" && request.method === "GET") {
        const viewer = await currentUser(request, env);
        if (!viewer?.id) return response({ error: "\uB0B4 \uBB38\uC11C\uD568\uC744 \uBCF4\uB824\uBA74 \uD68C\uC6D0 \uACC4\uC815\uC73C\uB85C \uB85C\uADF8\uC778\uD558\uC138\uC694." }, 401, cors);
        await ensureRevisionSchema(env);
        return response({ items: await listStars(env, viewer) }, 200, cors);
      }
      if (url.pathname === "/api/star" && ["GET", "PUT"].includes(request.method)) {
        const viewer = await currentUser(request, env);
        const writing = request.method === "PUT";
        if (writing && !viewer?.id) return response({ error: "\uBCC4\uD45C\uB97C \uBCC0\uACBD\uD558\uB824\uBA74 \uD68C\uC6D0 \uACC4\uC815\uC73C\uB85C \uB85C\uADF8\uC778\uD558\uC138\uC694." }, 401, cors);
        const body = writing ? await readJsonBody(request, 2048) : null;
        const supplied = writing ? body.title : url.searchParams.get("title");
        const title = cleanTitle(supplied);
        if (!title || title !== supplied) return response({ error: "\uBB38\uC11C\uBA85\uC744 \uD655\uC778\uD558\uC138\uC694." }, 400, cors);
        if (writing && typeof body.starred !== "boolean") return response({ error: "\uBCC4\uD45C \uC0C1\uD0DC\uB97C \uD655\uC778\uD558\uC138\uC694." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors);
        const target = await starTitle(env, title);
        if (!canReadPage(env, target)) return readDenied(cors);
        if (writing) await setStar(env.DB, target, viewer, body.starred);
        const { starCount, starred } = await starSummary(env.DB, target, viewer);
        if (body?.starred && !starred) return response({ error: "\uBCC4\uD45C\uB97C \uCD94\uAC00\uD560 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        return response({ title: target, count: starCount, starred }, 200, cors);
      }
      if (url.pathname === "/api/acl" && ["GET", "PUT"].includes(request.method)) {
        const change = request.method === "PUT" ? await readJsonBody(request) : null;
        if (request.method === "PUT" && !change) return response({ error: "\uADDC\uCE59\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        const values = change || Object.fromEntries(url.searchParams);
        const title = cleanTitle(values.title);
        if (!title || values.title !== title) return response({ error: "\uBB38\uC11C\uBA85\uC744 \uD655\uC778\uD558\uC138\uC694." }, 400, cors);
        const scope = values.scope ?? "document";
        const permission = values.permission ?? (scope === "document" ? "edit" : "read");
        await ensurePageProtectionSchema(env);
        const protection = title === LICENSE_PAGE ? LICENSE_PROTECTION : await env.DB.prepare("SELECT level, reason FROM page_protections WHERE title = ?").bind(title).first();
        const before = !change && values.before != null ? Number(values.before) : void 0;
        if (before != null && (!Number.isSafeInteger(before) || before < 1)) return response({ error: "\uB0B4\uC5ED \uBC88\uD638\uB97C \uD655\uC778\uD558\uC138\uC694." }, 400, cors);
        if (change) await ensureRevisionSchema(env);
        const data = await env.acl.describe(title, scope, permission, protection, change, before);
        if (change) {
          invalidateNamuServerIndexes();
          if (permission === "read") await clearPersistentNamuRenderCache(env);
        }
        return response(data, 200, cors);
      }
      let contributor;
      if (isStateChangingMethod(request.method) && contributionPaths.has(url.pathname)) {
        contributor = await currentUser(request, env);
        const block = await activeBlock(request, env, contributor);
        if (block) return response({
          error: "\uCC28\uB2E8\uB41C \uACC4\uC815 \uB610\uB294 IP\uC5D0\uC11C\uB294 \uAE30\uC5EC\uD558\uAC70\uB098 \uC0C8 \uACC4\uC815\uC744 \uB9CC\uB4E4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.",
          code: "BLOCKED",
          expiresAt: block.expires_at
        }, 403, cors);
      }
      if (url.pathname === "/api/blocks" && (request.method === "POST" || request.method === "DELETE")) {
        const admin = await currentUser(request, env);
        if (!admin?.isAdmin) return response({ error: "\uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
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
      const staticFiles = /* @__PURE__ */ new Set(["style.css", "design-system.css", "icons.css", "app.bundle.js", "theme.js", "namumark-aon.css", "namumark-interactions-aon.css", "editor-monaco/monaco.js", "editor-monaco/monaco.worker.js", "editor-monaco/monaco.css", "aonwiki-mark.svg", "favicon.png"]);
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
              headers.set("Cache-Control", isCacheableStaticAsset(assetName) ? LONG_LIVED_STATIC_CACHE_CONTROL : localAsset.headers.get("Cache-Control") || "public, max-age=0, must-revalidate");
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
          const message = status >= 500 ? "\uC815\uC801 \uB9AC\uC18C\uC2A4 \uC11C\uBC84\uAC00 \uC77C\uC2DC\uC801\uC73C\uB85C \uC751\uB2F5\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." : "\uC815\uC801 \uB9AC\uC18C\uC2A4\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.";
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
          return new Response("\uC815\uC801 \uB9AC\uC18C\uC2A4 \uC11C\uBC84\uC5D0 \uC77C\uC2DC\uC801\uC73C\uB85C \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", { status: 503, headers });
        }
      }
      if (["GET", "HEAD"].includes(request.method) && ["/", "/index.html"].includes(url.pathname)) {
        return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE) + url.search, url.origin), 302);
      }
      if (["GET", "HEAD"].includes(request.method) && url.pathname.startsWith("/w/")) {
        let title = "";
        try {
          title = decodeURIComponent(url.pathname.slice(3));
        } catch {
          return new Response("\uC798\uBABB\uB41C \uBB38\uC11C \uC8FC\uC18C\uC785\uB2C8\uB2E4.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
        title = cleanTitle(title);
        if (!title) return new Response("\uC798\uBABB\uB41C \uBB38\uC11C \uC8FC\uC18C\uC785\uB2C8\uB2E4.", { status: 400 });
        if (wikiShortcuts.has(title)) return Response.redirect(new URL(wikiShortcuts.get(title), url.origin), 302);
        if (title === "\uB300\uBB38") return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE), url.origin), 302);
        if (await authRateLimited(request, env, "document-ssr", 180, 60 * 1e3)) {
          return new Response("\uBB38\uC11C \uC694\uCCAD\uC774 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.", {
            status: 429,
            headers: { ...getSecurityHeaders(), "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" }
          });
        }
        try {
          return await renderFullWikiDocument(request, env, title);
        } catch (error) {
          if (isReadLimitError(error)) throw error;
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
            return new Response("\uBB38\uC11C\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.", { status: 503, headers });
          }
        }
      }
      if (request.method === "GET" && url.pathname.toLowerCase() === "/blockhistory") {
        return Response.redirect(new URL("/w/" + encodeURIComponent(FRONT_PAGE) + "#/special/blocked" + url.search, url.origin), 302);
      }
      if (["GET", "HEAD"].includes(request.method) && url.pathname.startsWith("/acl/")) {
        const { shell } = await loadFrontendShell(env);
        return new Response(request.method === "HEAD" ? null : shell, { headers: {
          ...getSecurityHeaders(),
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex"
        } });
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
      if (url.pathname === "/api/logout" && request.method === "POST") {
        const token = readCookie(request, SESSION_COOKIE_NAME);
        if (/^[a-f0-9]{64}$/i.test(token)) {
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
        }
        return response({ ok: true }, 200, { ...cors, "Set-Cookie": clearSessionCookie() });
      }
      if (url.pathname === "/api/me" && request.method === "GET") {
        const user = await currentUser(request, env);
        const anonymous = user ? null : anonymousEditorIdentity(request);
        return response({
          authenticated: Boolean(user),
          hasAccount: Boolean(user?.hasAccount),
          canManageAdmins: Boolean(user?.canManageAdmins),
          username: user?.username || null,
          role: user?.role || "anonymous",
          isAdmin: Boolean(user?.isAdmin),
          blocked: Boolean(user && await activeBlock(request, env, user)),
          ip: anonymous?.ip || null
        }, 200, cors);
      }
      if (url.pathname === "/api/admin/roles" && ["GET", "POST"].includes(request.method)) {
        const actor = await currentUser(request, env);
        if (!actor?.canManageAdmins) return response({ error: "\uC0AC\uC774\uD2B8 \uC18C\uC720\uC790\uB9CC \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC744 \uAD00\uB9AC\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const change = request.method === "POST" ? await readJsonBody(request, 2048) : null;
        await ensureUserSchema(env);
        await ensureWikiAdminSchema(env);
        return response(await adminRoles(env, actor, change), 200, cors);
      }
      if (url.pathname === "/api/admin/bootstrap-account" && request.method === "POST") {
        if (!env.ADMIN_BOOTSTRAP_SECRET || env.ADMIN_BOOTSTRAP_SECRET.length < 32) return response({ error: "\uAD00\uB9AC\uC790 \uCD08\uAE30 \uC124\uC815\uC774 \uC11C\uBC84\uC5D0\uC11C \uD65C\uC131\uD654\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4." }, 503, cors);
        if (await authRateLimited(request, env, "admin-bootstrap", 5, 60 * 60 * 1e3)) return response({ error: "\uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uB098\uC911\uC5D0 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        const supplied = request.headers.get("X-Admin-Bootstrap-Secret") || "";
        if (!constantTimeEqual(supplied, env.ADMIN_BOOTSTRAP_SECRET)) return response({ error: "\uC778\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4." }, 403, cors);
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS wiki_admins (user_id TEXT PRIMARY KEY NOT NULL, granted_at TEXT NOT NULL, granted_by TEXT NOT NULL)").run();
        const alreadyGranted = await env.DB.prepare("SELECT user_id FROM wiki_admins LIMIT 1").first();
        if (alreadyGranted) return response({ error: "\uCD5C\uCD08 \uAD00\uB9AC\uC790 \uB4F1\uB85D\uC740 \uC774\uBBF8 \uC644\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4." }, 409, cors);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim();
        if (username.toLocaleLowerCase() !== "\uC544\uC628") return response({ error: "\uCD5C\uCD08 \uAD00\uB9AC\uC790 \uB4F1\uB85D \uB300\uC0C1\uC740 \uC544\uC628 \uACC4\uC815\uC73C\uB85C \uC81C\uD55C\uB429\uB2C8\uB2E4." }, 403, cors);
        const target = await env.DB.prepare("SELECT id, username FROM users WHERE username = ? COLLATE NOCASE").bind("\uC544\uC628").first();
        if (!target) return response({ error: "\uD574\uB2F9 \uACC4\uC815\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uBA3C\uC800 \uACC4\uC815\uC744 \uB9CC\uB4E0 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 404, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const result = await env.DB.prepare("INSERT INTO wiki_admins (user_id, granted_at, granted_by) SELECT ?, ?, 'one-time-bootstrap' WHERE NOT EXISTS (SELECT 1 FROM wiki_admins)").bind(target.id, now).run();
        if (!result.success || Number(result.meta?.changes || 0) !== 1) return response({ error: "\uCD5C\uCD08 \uAD00\uB9AC\uC790 \uB4F1\uB85D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4. \uC774\uBBF8 \uB4F1\uB85D\uB418\uC5C8\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 409, cors);
        return response({ ok: true, username: target.username, role: "admin", message: "\uCD5C\uCD08 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uB4F1\uB85D\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uCD08\uAE30 \uC124\uC815 \uBE44\uBC00\uAC12\uC740 \uC989\uC2DC \uD3D0\uAE30\uD558\uC138\uC694." }, 200, cors);
      }
      if (url.pathname === "/api/admin/token/rotate" && request.method === "POST") {
        const adminUser = await currentUser(request, env);
        if (!adminUser?.canManageAdmins) return response({ error: "\uC0AC\uC774\uD2B8 \uC18C\uC720\uC790\uB9CC \uAD00\uB9AC\uC790 \uD1A0\uD070\uC744 \uAD50\uCCB4\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const token = makeAdminToken();
        await ensureAdminTokenTable(env);
        await env.DB.prepare("INSERT INTO admin_tokens (id, token_hash, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET token_hash = excluded.token_hash, updated_at = excluded.updated_at").bind(await sha256(token), (/* @__PURE__ */ new Date()).toISOString()).run();
        return response({ ok: true, token, message: "\uC0C8 \uAD00\uB9AC\uC790 \uD1A0\uD070\uC774 \uBC1C\uAE09\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC774 \uAC12\uC740 \uB2E4\uC2DC \uD45C\uC2DC\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." }, 200, cors);
      }
      if (url.pathname === "/api/home" && request.method === "GET") {
        if (!canReadPage(env, FRONT_PAGE)) return readDenied(cors);
        const page = await findWikiPage(env, FRONT_PAGE);
        return response({ settings: { title: "AonWiki", content: page.content } }, 200, cors);
      }
      if (url.pathname === "/api/home" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "\uB300\uBB38\uC744 \uC218\uC815\uD558\uB824\uBA74 \uC704\uD0A4 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
        return response({ error: "\uB300\uBB38\uC774 \uC77C\uBC18 \uBB38\uC11C\uB85C \uC804\uD658\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68\uD55C \uB4A4 \uC544\uC628\uC704\uD0A4:\uB300\uBB38 \uBB38\uC11C\uC5D0\uC11C \uD3B8\uC9D1\uD574 \uC8FC\uC138\uC694." }, 409, cors);
      }
      if (url.pathname === "/api/page/protection" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "\uD3B8\uC9D1 \uBCF4\uD638\uB97C \uC124\uC815\uD558\uB824\uBA74 \uC704\uD0A4 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title);
        const level = String(body.level || "none");
        const reason = String(body.reason || "").trim().slice(0, 300);
        if (title === LICENSE_PAGE) return response({ error: "\uB77C\uC774\uC120\uC2A4 \uBB38\uC11C\uC758 \uAD00\uB9AC\uC790 \uD3B8\uC9D1 \uBCF4\uD638\uB294 \uBCC0\uACBD\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
        if (!title || title === "\uB300\uBB38" || title === FRONT_PAGE) return response({ error: "\uBCF4\uD638\uD560 \uC218 \uC5C6\uB294 \uBB38\uC11C\uC785\uB2C8\uB2E4." }, 400, cors);
        if (!["none", "registered", "admin"].includes(level)) return response({ error: "\uC62C\uBC14\uB978 \uBCF4\uD638 \uC218\uC900\uC744 \uC120\uD0DD\uD558\uC138\uC694." }, 400, cors);
        await ensurePageProtectionSchema(env);
        await ensureRevisionSchema(env);
        const protection = await setPageProtection(env.DB, title, level, reason, user.username);
        invalidateNamuServerIndexes();
        return response({ ok: true, title, protection }, 200, cors);
      }
      if (url.pathname === "/api/page/official" && request.method === "PUT") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "\uACF5\uC2DD \uBB38\uC11C\uB97C \uC9C0\uC815\uD558\uAC70\uB098 \uD574\uC81C\uD558\uB824\uBA74 \uC704\uD0A4 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title);
        const official = Boolean(body.official);
        if (!title || title === "\uB300\uBB38" || title === FRONT_PAGE) return response({ error: "\uACF5\uC2DD \uBB38\uC11C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uB294 \uBB38\uC11C\uC785\uB2C8\uB2E4." }, 400, cors);
        const page = await env.DB.prepare("SELECT title FROM pages WHERE title = ?").bind(title).first();
        if (!page) return response({ error: "\uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        await ensureOfficialDocumentSchema(env);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        if (!official) {
          await env.DB.prepare("DELETE FROM official_documents WHERE title = ?").bind(title).run();
          return response({ ok: true, title, official: false, officialMarkedBy: user.username, officialUpdatedAt: now }, 200, cors);
        }
        await env.DB.prepare("INSERT INTO official_documents (title, marked_by, updated_at) VALUES (?, ?, ?) ON CONFLICT(title) DO UPDATE SET marked_by = excluded.marked_by, updated_at = excluded.updated_at").bind(title, user.username, now).run();
        return response({ ok: true, title, official: true, officialMarkedBy: user.username, officialUpdatedAt: now }, 200, cors);
      }
      if (url.pathname === "/api/page" && request.method === "DELETE") {
        const user = contributor;
        if (!user) return response({ error: "\uBB38\uC11C\uB97C \uC0AD\uC81C\uD558\uB824\uBA74 \uB85C\uADF8\uC778\uD558\uC138\uC694." }, 403, cors);
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title || title === "\uB300\uBB38" || title === FRONT_PAGE || title === LICENSE_PAGE) return response({ error: "\uC0AD\uC81C\uD560 \uC218 \uC5C6\uB294 \uBB38\uC11C\uC785\uB2C8\uB2E4." }, 400, cors);
        env.acl?.requirePermission(title, "delete");
        const denied = await checkPageEditPermission(env, user, title);
        if (denied) return response({ error: "\uC774 \uBB38\uC11C\uB97C \uC0AD\uC81C\uD558\uB824\uBA74 \uD3B8\uC9D1 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, denied.status, cors);
        const body = request.body && request.headers.get("Content-Length") !== "0" ? await readJsonBody(request) : {};
        if (body.reason != null && typeof body.reason !== "string") {
          return response({ error: "\uC0AD\uC81C \uC0AC\uC720\uB97C \uBB38\uC790\uC5F4\uB85C \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        }
        const summary = body.reason?.trim() || "\uBB38\uC11C \uC0AD\uC81C";
        if (summary.length > 200) return response({ error: "\uC0AD\uC81C \uC0AC\uC720\uB294 200\uC790 \uC774\uD558\uB85C \uC791\uC131\uD574 \uC8FC\uC138\uC694." }, 400, cors);
        await ensureRevisionSchema(env);
        await ensurePageLinkColorsSchema(env);
        await ensureOfficialDocumentSchema(env);
        const db = env.DB;
        const [, marker] = await db.batch([
          preserveLiveRevision(db, title, "\uC0AD\uC81C \uC9C1\uC804 \uC790\uB3D9 \uBCF4\uC874"),
          db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary, is_deleted)
            SELECT title, '', ?, ?, ?, 1 FROM pages WHERE title = ?`).bind(user.username, (/* @__PURE__ */ new Date()).toISOString(), summary, title),
          db.prepare("DELETE FROM page_link_colors WHERE title IN (SELECT title FROM pages WHERE title = ?)").bind(title),
          db.prepare("DELETE FROM official_documents WHERE title IN (SELECT title FROM pages WHERE title = ?)").bind(title),
          db.prepare("DELETE FROM pages WHERE title = ?").bind(title)
        ]);
        if (!marker.meta.changes) return response({ error: "\uC0AD\uC81C\uD560 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, title }, 200, cors);
      }
      if (url.pathname === "/api/health" && request.method === "GET") {
        return response({ ok: true, service: "AonWiki API" }, 200, cors);
      }
      if (url.pathname === "/api/account/password" && request.method === "POST") {
        if (await authRateLimited(request, env, "password-change", 5, 15 * 60 * 1e3)) return response({ error: "\uBE44\uBC00\uBC88\uD638 \uBCC0\uACBD \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. 15\uBD84 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        const user = await getSessionUser(request, env, true);
        if (!user) return response({ error: "\uC77C\uBC18 \uACC4\uC815\uC73C\uB85C \uB85C\uADF8\uC778\uD55C \uB4A4 \uBE44\uBC00\uBC88\uD638\uB97C \uBCC0\uACBD\uD558\uC138\uC694." }, 401, cors);
        const body = await readJsonBody(request);
        const currentPassword = String(body.currentPassword || "");
        const newPassword = String(body.newPassword || "");
        if (newPassword.length < 8 || newPassword.length > 200) {
          return response({ error: "\uC0C8 \uBE44\uBC00\uBC88\uD638\uB294 8~200\uC790\uB85C \uC124\uC815\uD558\uC138\uC694." }, 400, cors);
        }
        const currentHash = await passwordHash(currentPassword, user.salt, user.password_iterations || 1e5);
        if (!constantTimeEqual(currentHash, user.password_hash)) {
          return response({ error: "\uD604\uC7AC \uBE44\uBC00\uBC88\uD638\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." }, 403, cors);
        }
        if (constantTimeEqual(await passwordHash(newPassword, user.salt), user.password_hash)) {
          return response({ error: "\uD604\uC7AC\uC640 \uB2E4\uB978 \uBE44\uBC00\uBC88\uD638\uB97C \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        }
        const newSalt = crypto.randomUUID();
        const newHash = await passwordHash(newPassword, newSalt);
        await env.DB.prepare("UPDATE users SET salt = ?, password_hash = ?, password_iterations = ? WHERE id = ?").bind(newSalt, newHash, PASSWORD_HASH_ITERATIONS, user.id).run();
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
        const session = await createUserSession(env, user.id);
        return response({
          ok: true,
          username: user.username,
          idle_timeout_seconds: SESSION_IDLE_TIMEOUT_MS / 1e3,
          absolute_timeout_seconds: SESSION_ABSOLUTE_TIMEOUT_MS / 1e3,
          message: "\uBE44\uBC00\uBC88\uD638\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uB978 \uAE30\uAE30\uC758 \uB85C\uADF8\uC778\uC740 \uBAA8\uB450 \uD574\uC81C\uB418\uC5C8\uC2B5\uB2C8\uB2E4."
        }, 200, { ...cors, "Set-Cookie": makeSessionCookie(session.token, request) });
      }
      if (url.pathname === "/api/register" && request.method === "POST") {
        if (await authRateLimited(request, env, "register", 5, 60 * 60 * 1e3)) return response({ error: "\uAC00\uC785 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uD55C \uC2DC\uAC04 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureUserSchema(env);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim();
        const password = String(body.password || "");
        if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(username)) return response({ error: "\uC544\uC774\uB514\uB294 \uD55C\uAE00/\uC601\uBB38/\uC22B\uC790/_/- 2~20\uC790\uB85C \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (password.length < 8 || password.length > 200) return response({ error: "\uBE44\uBC00\uBC88\uD638\uB294 8~200\uC790\uB85C \uC124\uC815\uD558\uC138\uC694." }, 400, cors);
        const exists = await env.DB.prepare("SELECT id FROM users WHERE username = ? COLLATE NOCASE").bind(username).first();
        if (exists) return response({ error: "\uC774\uBBF8 \uC0AC\uC6A9 \uC911\uC778 \uC544\uC774\uB514\uC785\uB2C8\uB2E4." }, 409, cors);
        const id = crypto.randomUUID(), salt = crypto.randomUUID(), now = (/* @__PURE__ */ new Date()).toISOString();
        const hash = await passwordHash(password, salt);
        await env.DB.prepare("INSERT INTO users (id,username,salt,password_hash,created_at,password_iterations) VALUES (?,?,?,?,?,?)").bind(id, username, salt, hash, now, PASSWORD_HASH_ITERATIONS).run();
        return response({ ok: true, message: "\uAC00\uC785 \uC644\uB8CC! \uB85C\uADF8\uC778\uD574 \uC8FC\uC138\uC694." }, 201, cors);
      }
      if (url.pathname === "/api/login" && request.method === "POST") {
        if (await authRateLimited(request, env, "login", 20, 15 * 60 * 1e3)) return response({ error: "\uB85C\uADF8\uC778 \uC2DC\uB3C4\uAC00 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. 15\uBD84 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureUserSchema(env);
        const body = await readJsonBody(request);
        const username = String(body.username || "").trim().slice(0, 40);
        const password = String(body.password || "");
        const key2 = username.toLocaleLowerCase("ko-KR");
        const user = await env.DB.prepare("SELECT id,username,salt,password_hash,password_iterations FROM users WHERE username = ? COLLATE NOCASE").bind(username).first();
        const storedIterations = user ? Math.max(1e5, Math.min(1e6, Number(user.password_iterations) || 1e5)) : 1e5;
        const passwordValid = Boolean(user && constantTimeEqual(
          await passwordHash(password, user.salt, storedIterations),
          user.password_hash
        ));
        if (!passwordValid) return response({ error: "\uC544\uC774\uB514 \uB610\uB294 \uBE44\uBC00\uBC88\uD638\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." }, 401, cors);
        if (storedIterations < PASSWORD_HASH_ITERATIONS) {
          const upgradedSalt = crypto.randomUUID();
          const upgradedHash = await passwordHash(password, upgradedSalt, PASSWORD_HASH_ITERATIONS);
          await env.DB.prepare("UPDATE users SET salt = ?, password_hash = ?, password_iterations = ? WHERE id = ?").bind(upgradedSalt, upgradedHash, PASSWORD_HASH_ITERATIONS, user.id).run();
        }
        const session = await createUserSession(env, user.id);
        return response({
          ok: true,
          username: user.username,
          idle_timeout_seconds: SESSION_IDLE_TIMEOUT_MS / 1e3,
          absolute_timeout_seconds: SESSION_ABSOLUTE_TIMEOUT_MS / 1e3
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
        const { limit, offset } = discussionPaging(url.searchParams);
        const visibility = await readableTitles(env, "page_title");
        const conditions2 = ["deleted_at = ''", visibility.sql];
        const values = [...visibility.values];
        if (pageTitle) {
          conditions2.push("page_title = ?");
          values.push(pageTitle);
        }
        if (author) {
          conditions2.push(`(discussions.author = ? OR EXISTS (
            SELECT 1 FROM discussion_posts p
            WHERE p.discussion_id = discussions.id AND p.is_deleted = 0 AND p.author = ?
          ))`);
          values.push(author, author);
        }
        if (status === "paused") conditions2.push("is_paused = 1");
        else if (status !== "all") {
          conditions2.push("is_paused = 0 AND status = ?");
          values.push(status);
        }
        if (query) {
          const terms = [...new Set(query.split(/\s+/u).filter(Boolean))].slice(0, 6);
          for (const term of terms) {
            const pattern = "%" + term.replace(/[\\%_]/g, "\\$&") + "%";
            conditions2.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')");
            values.push(pattern, pattern);
          }
        }
        const where = conditions2.join(" AND ");
        const order = url.searchParams.get("sort") === "oldest" ? "last_post_at ASC, id ASC" : "last_post_at DESC, id DESC";
        if (url.searchParams.get("rail") === "1") {
          const { results } = await env.DB.prepare(`SELECT id, title, created_at, updated_at, last_post_at
            FROM discussions WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...values, Math.min(6, limit), offset).all();
          return response({ discussions: results }, 200, cors);
        }
        const [items, count] = await Promise.all([
          env.DB.prepare(`SELECT d.*, ${adminAuthorSql("d.author")} AS is_admin,
              ${adminAuthorSql("d.last_author")} AS last_is_admin
            FROM (
              SELECT id, page_title, title, author, created_at, updated_at, last_post_at, reply_count,
                CASE WHEN is_paused = 1 THEN 'paused' ELSE status END AS status,
                COALESCE((SELECT p.author FROM discussion_posts p
                  WHERE p.discussion_id = discussions.id AND p.is_deleted = 0
                  ORDER BY p.id DESC LIMIT 1), author) AS last_author
                ${preview ? ", body" : ""}
              FROM discussions WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?
            ) d ORDER BY ${order}`).bind(...values, limit, offset).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM discussions WHERE " + where).bind(...values).first()
        ]);
        const discussions = items.results.map((row) => ({ ...withAuthorRole(row), last_is_admin: Boolean(row.last_is_admin) }));
        if (preview) await addDiscussionPreviews(env, discussions);
        const canCreate = access.allowed("create_thread");
        return response({ discussions, total: Number(count?.total || 0), limit, offset, pageTitle, query, status, canCreate }, 200, cors);
      }
      if (url.pathname === "/api/discussion" && request.method === "GET") {
        await ensureDiscussionReadSchema(env);
        const id = Number(url.searchParams.get("id"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uD1A0\uB860 \uBC88\uD638\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        const discussion = await env.DB.prepare(`
          SELECT id, page_title, title, body, author, created_at, updated_at, last_post_at, reply_count,
                 CASE WHEN is_paused = 1 THEN 'paused' ELSE status END AS status,
                 ${adminAuthorSql("d.author")} AS is_admin
          FROM discussions d WHERE id = ? AND deleted_at = ''`).bind(id).first();
        if (!discussion) return response({ error: "\uD1A0\uB860\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        const access = await relatedPageAccess(env, discussion.page_title);
        if (!access.canRead) return readDenied(cors);
        const posts = await env.DB.prepare(`
          SELECT id, discussion_id, CASE WHEN is_deleted = 0 THEN body ELSE '' END AS body,
                 author, created_at, edited_at, is_deleted, ${adminAuthorSql("p.author")} AS is_admin,
                 1 + ROW_NUMBER() OVER (ORDER BY p.id) AS number
          FROM discussion_posts p WHERE discussion_id = ? ORDER BY id ASC LIMIT 500`).bind(id).all();
        const viewer = await currentUser(request, env);
        const canReply = access.allowed("write_thread_comment");
        const canManageThread = access.allowed("create_thread") && Boolean(viewer?.isAdmin || viewer?.username === discussion.author && discussion.status !== "paused");
        return response({ discussion: { ...withAuthorRole(discussion), canReply, canManageThread }, posts: posts.results.map(withAuthorRole) }, 200, cors);
      }
      if (url.pathname === "/api/discussion-requests" && request.method === "GET") {
        const params = url.searchParams;
        const pageTitle = cleanTitle(params.get("title"));
        if (!await canReadRelatedPage(env, pageTitle)) return readDenied(cors);
        const requested = params.get("status");
        const status = ["pending", "accepted", "rejected"].includes(requested) ? requested : "all";
        const { limit, offset } = discussionPaging(params);
        const conditions2 = [], values = [];
        if (params.has("id")) {
          const id = Number(params.get("id"));
          if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uD3B8\uC9D1 \uC694\uCCAD \uBC88\uD638\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
          conditions2.push("id = ?");
          values.push(id);
        }
        if (pageTitle) {
          conditions2.push("page_title = ?");
          values.push(pageTitle);
        }
        if (status !== "all") {
          conditions2.push("status = ?");
          values.push(status);
        }
        const detail = params.has("id");
        if (!detail) {
          const visibility = await readableTitles(env, "page_title");
          conditions2.push(visibility.sql);
          values.push(...visibility.values);
        }
        const where = " WHERE " + conditions2.join(" AND ");
        const order = params.get("sort") === "oldest" ? "created_at ASC, id ASC" : "COALESCE(NULLIF(reviewed_at,''), NULLIF(edited_at,''), created_at) DESC, id DESC";
        const user = await currentUser(request, env);
        await ensureEditRequestSchema(env);
        let canRequest = true;
        if (detail && env.acl) {
          const target = await env.DB.prepare("SELECT page_title FROM edit_requests WHERE id = ?").bind(Number(params.get("id"))).first();
          const access = await relatedPageAccess(env, target?.page_title);
          if (!access.canRead) return readDenied(cors);
          canRequest = access.allowed("edit_request");
        }
        const fields = "id, page_title, created_at, reviewed_at, status, published, edited_at, delta, requester" + (detail ? ", proposed_content, summary, base_updated_at, base_content, owner_hash, reviewed_by, close_reason, version" : "");
        const [items, count] = await Promise.all([
          env.DB.prepare(`SELECT ${fields} FROM edit_requests${where} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...values, limit, offset).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM edit_requests" + where).bind(...values).first()
        ]);
        if (items.results.some((row) => !canReadPage(env, row.page_title))) return readDenied(cors);
        const requests = await Promise.all(items.results.map((row) => describeEditRequest(env, request, user, row, detail, canRequest)));
        return response({ requests, total: count.total, limit, offset, pageTitle, status, isAdmin: Boolean(user?.isAdmin) }, 200, cors);
      }
      if (url.pathname === "/api/discussions" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-create", 5, 10 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD1A0\uB860 \uC0DD\uC131 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        if (await authRateLimited(request, env, "discussion-create", 5, 10 * 60 * 1e3)) return response({ error: "\uD1A0\uB860 \uC0DD\uC131 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const title = String(body.title || "").trim().replace(/[\x00-\x1f\x7f]/g, "").slice(0, 120);
        const content = String(body.body || "").trim().slice(0, 1e4);
        const pageTitle = cleanTitle(body.pageTitle || "");
        const denied = await checkRelatedWrite(env, pageTitle, "create_thread", cors);
        if (denied) return denied;
        if (title.length < 2) return response({ error: "\uD1A0\uB860 \uC81C\uBAA9\uC740 2\uC790 \uC774\uC0C1 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (!content) return response({ error: "\uD1A0\uB860 \uB0B4\uC6A9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (pageTitle) {
          const page = await env.DB.prepare("SELECT title FROM pages WHERE title = ?").bind(pageTitle).first();
          if (!page) return response({ error: "\uC5F0\uACB0\uD560 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const result = await env.DB.prepare("INSERT INTO discussions (page_title, title, body, author, created_at, updated_at, last_post_at, reply_count, status) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'open')").bind(pageTitle, title, content, user.username, now, now, now).run();
        return response({ ok: true, id: Number(result.meta?.last_row_id || 0), created_at: now }, 201, cors);
      }
      if (url.pathname === "/api/discussion/reply" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-reply", 15, 5 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uB2F5\uAE00 \uC791\uC131 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        if (await authRateLimited(request, env, "discussion-reply", 15, 5 * 60 * 1e3)) return response({ error: "\uB2F5\uAE00 \uC791\uC131 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const content = String(body.body || "").trim().slice(0, 6e3);
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uD1A0\uB860 \uBC88\uD638\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        if (!content) return response({ error: "\uB2F5\uAE00 \uB0B4\uC6A9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, status, is_paused FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "\uD1A0\uB860\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        const denied = await checkRelatedWrite(env, discussion.page_title, "write_thread_comment", cors);
        if (denied) return denied;
        if (discussion.is_paused) return response({ error: "\uC911\uC9C0\uB41C \uD1A0\uB860\uC5D0\uB294 \uB2F5\uAE00\uC744 \uC791\uC131\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 409, cors);
        if (discussion.status !== "open") return response({ error: "\uC885\uB8CC\uB41C \uD1A0\uB860\uC5D0\uB294 \uB2F5\uAE00\uC744 \uC791\uC131\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 409, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const [result] = await env.DB.batch([
          env.DB.prepare(`INSERT INTO discussion_posts (discussion_id, body, author, created_at)
            SELECT id, ?, ?, ? FROM discussions
            WHERE id = ? AND status = 'open' AND is_paused = 0 AND deleted_at = ''`).bind(content, user.username, now, id),
          env.DB.prepare(`UPDATE discussions SET reply_count = reply_count + 1, updated_at = ?, last_post_at = ?
            WHERE id = ? AND changes() = 1`).bind(now, now, id)
        ]);
        if (!result.meta.changes) return response({ error: "\uC9C4\uD589 \uC911\uC778 \uD1A0\uB860\uC5D0\uB9CC \uB2F5\uAE00\uC744 \uC791\uC131\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 409, cors);
        return response({ ok: true, id: Number(result.meta?.last_row_id || 0), created_at: now }, 201, cors);
      }
      if (url.pathname === "/api/discussion" && request.method === "PATCH") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD1A0\uB860\uC740 \uC218\uC815\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB85C\uADF8\uC778 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-edit", 10, 10 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD1A0\uB860 \uBCC0\uACBD \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const action = String(body.action || "");
        if (!Number.isSafeInteger(id) || id < 1 || !["close", "reopen", "pause", "edit"].includes(action)) return response({ error: "\uC62C\uBC14\uB978 \uD1A0\uB860 \uBCC0\uACBD \uC694\uCCAD\uC774 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, author, status, is_paused FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "\uD1A0\uB860\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        const denied = await checkRelatedWrite(env, discussion.page_title, "create_thread", cors);
        if (denied) return denied;
        if (!user.isAdmin && (action === "pause" || discussion.is_paused)) return response({ error: "\uD1A0\uB860 \uC911\uC9C0\uC640 \uC911\uC9C0\uB41C \uD1A0\uB860\uC758 \uBCC0\uACBD\uC740 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        if (!user.isAdmin && discussion.author !== user.username) return response({ error: "\uD1A0\uB860 \uC791\uC131\uC790 \uB610\uB294 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uBCC0\uACBD\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        if (action === "edit") {
          const title = String(body.title || "").trim().replace(/[\x00-\x1f\x7f]/g, "").slice(0, 120);
          const content = String(body.body || "").trim().slice(0, 1e4);
          if (title.length < 2) return response({ error: "\uD1A0\uB860 \uC81C\uBAA9\uC740 2\uC790 \uC774\uC0C1 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
          if (!content) return response({ error: "\uD1A0\uB860 \uB0B4\uC6A9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
          if (!user.isAdmin && discussion.status !== "open") return response({ error: "\uC885\uB8CC\uB41C \uD1A0\uB860\uC740 \uAD00\uB9AC\uC790\uB9CC \uC218\uC815\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
          const edited = await env.DB.prepare(`UPDATE discussions SET title = ?, body = ?, updated_at = ?
            WHERE id = ? AND deleted_at = '' AND (? = 1 OR (is_paused = 0 AND status = 'open'))`).bind(title, content, now, id, Number(user.isAdmin)).run();
          if (!edited.meta.changes) return response({ error: "\uD1A0\uB860 \uC0C1\uD0DC\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68\uD574 \uC8FC\uC138\uC694." }, 409, cors);
          return response({ ok: true, id, title, updated_at: now }, 200, cors);
        }
        const status = action === "pause" ? "paused" : action === "close" ? "closed" : "open";
        const changed = await env.DB.prepare(`UPDATE discussions SET status = ?, is_paused = ?, updated_at = ?
          WHERE id = ? AND deleted_at = '' AND (? = 1 OR is_paused = 0)`).bind(status === "open" ? "open" : "closed", Number(status === "paused"), now, id, Number(user.isAdmin)).run();
        if (!changed.meta.changes) return response({ error: "\uD1A0\uB860 \uC0C1\uD0DC\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68\uD574 \uC8FC\uC138\uC694." }, 409, cors);
        return response({ ok: true, id, status }, 200, cors);
      }
      if (url.pathname === "/api/discussion/post" && request.method === "PATCH") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uB2F5\uAE00\uC740 \uC218\uC815\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB85C\uADF8\uC778 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-post-edit", 10, 10 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uB2F5\uAE00 \uC218\uC815 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const body = await readJsonBody(request);
        const id = Number(body.id);
        const content = String(body.body || "").trim().slice(0, 6e3);
        if (!Number.isSafeInteger(id) || id < 1 || !content) return response({ error: "\uC62C\uBC14\uB978 \uB2F5\uAE00 \uC218\uC815 \uC694\uCCAD\uC774 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        const post = await env.DB.prepare("SELECT id, discussion_id, author, created_at, is_deleted FROM discussion_posts WHERE id = ?").bind(id).first();
        if (!post || Number(post.is_deleted)) return response({ error: "\uC218\uC815\uD560 \uB2F5\uAE00\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (env.acl) {
          const thread = await env.DB.prepare("SELECT page_title FROM discussions WHERE id = ?").bind(post.discussion_id).first();
          const denied = await checkRelatedWrite(env, thread?.page_title || "", "write_thread_comment", cors);
          if (denied) return denied;
        }
        if (!user.isAdmin && post.author !== user.username) return response({ error: "\uBCF8\uC778\uC774 \uC791\uC131\uD55C \uB2F5\uAE00\uB9CC \uC218\uC815\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const age = Date.now() - Date.parse(post.created_at);
        if (!user.isAdmin && (age < 0 || age > 30 * 60 * 1e3)) return response({ error: "\uC77C\uBC18 \uD68C\uC6D0\uC740 \uC791\uC131 \uD6C4 30\uBD84 \uC774\uB0B4\uC758 \uB2F5\uAE00\uB9CC \uC218\uC815\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        await env.DB.prepare("UPDATE discussion_posts SET body = ?, edited_at = ? WHERE id = ?").bind(content, now, id).run();
        await env.DB.prepare("UPDATE discussions SET updated_at = ? WHERE id = ?").bind(now, post.discussion_id).run();
        return response({ ok: true, id, edited_at: now }, 200, cors);
      }
      if (url.pathname === "/api/discussion/post" && request.method === "DELETE") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uB2F5\uAE00\uC740 \uC0AD\uC81C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB85C\uADF8\uC778 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-post-delete", 10, 10 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uB2F5\uAE00 \uC0AD\uC81C \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const id = Number(url.searchParams.get("id"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uB2F5\uAE00 \uBC88\uD638\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        const post = await env.DB.prepare("SELECT id, discussion_id, author, is_deleted FROM discussion_posts WHERE id = ?").bind(id).first();
        if (!post || Number(post.is_deleted)) return response({ error: "\uC0AD\uC81C\uD560 \uB2F5\uAE00\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (env.acl) {
          const thread = await env.DB.prepare("SELECT page_title FROM discussions WHERE id = ?").bind(post.discussion_id).first();
          const denied = await checkRelatedWrite(env, thread?.page_title || "", "write_thread_comment", cors);
          if (denied) return denied;
        }
        if (!user.isAdmin && post.author !== user.username) return response({ error: "\uBCF8\uC778\uC774 \uC791\uC131\uD55C \uB2F5\uAE00\uB9CC \uC0AD\uC81C\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        await env.DB.prepare("UPDATE discussion_posts SET body = '', is_deleted = 1, edited_at = ? WHERE id = ?").bind(now, id).run();
        await env.DB.prepare("UPDATE discussions SET reply_count = MAX(0, reply_count - 1), updated_at = ?, last_post_at = COALESCE((SELECT MAX(created_at) FROM discussion_posts WHERE discussion_id = ? AND is_deleted = 0), created_at) WHERE id = ?").bind(now, post.discussion_id, post.discussion_id).run();
        return response({ ok: true, id }, 200, cors);
      }
      if (url.pathname === "/api/discussions" && request.method === "DELETE") {
        const authenticatedUser = contributor;
        if (!authenticatedUser) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD1A0\uB860\uC740 \uC0AD\uC81C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB85C\uADF8\uC778 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 401, cors);
        const user = authenticatedUser;
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-discussion-delete", 5, 10 * 60 * 1e3)) return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD1A0\uB860 \uC0AD\uC81C \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        await ensureDiscussionSchema(env);
        const id = Number(url.searchParams.get("id"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uD1A0\uB860 \uBC88\uD638\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        const discussion = await env.DB.prepare("SELECT id, page_title, author, reply_count, is_paused FROM discussions WHERE id = ? AND deleted_at = ''").bind(id).first();
        if (!discussion) return response({ error: "\uD1A0\uB860\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        const denied = await checkRelatedWrite(env, discussion.page_title, "create_thread", cors);
        if (denied) return denied;
        if (!user.isAdmin && discussion.is_paused) return response({ error: "\uC911\uC9C0\uB41C \uD1A0\uB860\uC740 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uC0AD\uC81C\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        if (!user.isAdmin && discussion.author !== user.username) return response({ error: "\uD1A0\uB860 \uC791\uC131\uC790 \uB610\uB294 \uC704\uD0A4 \uAD00\uB9AC\uC790\uB9CC \uC0AD\uC81C\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        if (!user.isAdmin && Number(discussion.reply_count) > 0) return response({ error: "\uB2F5\uAE00\uC774 \uC788\uB294 \uD1A0\uB860\uC740 \uAD00\uB9AC\uC790\uB9CC \uC0AD\uC81C\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uD1A0\uB860\uC744 \uC885\uB8CC\uD574 \uC8FC\uC138\uC694." }, 403, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const removed = await env.DB.prepare(`UPDATE discussions SET deleted_at = ?, deleted_by = ?, status = 'closed', is_paused = 0, updated_at = ?
          WHERE id = ? AND deleted_at = '' AND (? = 1 OR (is_paused = 0 AND reply_count = 0))`).bind(now, user.username, now, id, Number(user.isAdmin)).run();
        if (!removed.meta.changes) return response({ error: "\uD1A0\uB860 \uC0C1\uD0DC\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68\uD574 \uC8FC\uC138\uC694." }, 409, cors);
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
        const phrase = /^"(.+)"$/.exec(query)?.[1]?.trim();
        const q = phrase || query;
        const requestedScope = url.searchParams.get("scope") || url.searchParams.get("target");
        const namespaces = wikiNamespaces;
        const ns = url.searchParams.get("namespace");
        const namespace = ns === "\uBB38\uC11C" || namespaces.has(ns) ? ns : "";
        const scope = namespace === "\uD30C\uC77C" ? "files" : ["title", "files", "content", "raw"].includes(requestedScope) ? requestedScope : "all";
        const createdAfter = String(url.searchParams.get("created_after") || "").slice(0, 40);
        const limit = Math.min(50, Math.max(5, Number.parseInt(url.searchParams.get("limit") || "25", 10) || 25));
        const numbered = url.searchParams.has("page");
        const pageNumber = Math.min(5e3, Math.max(1, Number.parseInt(url.searchParams.get("page"), 10) || 1));
        const pageOffset = numbered ? (pageNumber - 1) * limit : Math.min(1e5, Math.max(0, Number.parseInt(url.searchParams.get("page_offset") || "0", 10) || 0));
        let fileOffset = Math.min(1e5, Math.max(0, Number.parseInt(url.searchParams.get("file_offset") || "0", 10) || 0));
        let result;
        if (q) {
          const terms = phrase ? [phrase] : [...new Set(q.split(/\s+/).filter(Boolean))].slice(0, 6);
          const escapeLike = (value) => String(value).replace(/[!%_]/g, (character) => "!" + character);
          const patterns = terms.map((term) => "%" + escapeLike(term) + "%");
          const compact = q.replace(/\s+/g, "");
          const compactPattern = "%" + escapeLike(compact) + "%";
          const compactPrefix = escapeLike(compact) + "%";
          const shouldSearchPages = scope !== "files";
          const shouldSearchFiles = scope === "files" || scope === "all" && !namespace;
          const contentOnly = scope === "content" || scope === "raw";
          const titleWords = terms.map(() => "title LIKE ? ESCAPE '!'").join(" AND ");
          const pageWords = scope === "title" ? titleWords : terms.map(
            () => contentOnly ? "content LIKE ? ESCAPE '!'" : "(title LIKE ? ESCAPE '!' OR content LIKE ? ESCAPE '!')"
          ).join(" AND ");
          let pageCondition = "(" + pageWords + ")";
          const pageParameters = patterns.flatMap((pattern) => scope === "all" ? [pattern, pattern] : [pattern]);
          if (!phrase && !contentOnly) {
            pageCondition = "(" + pageCondition + " OR replace(title, ' ', '') LIKE ? ESCAPE '!')";
            pageParameters.push(compactPattern);
          }
          if (namespace && shouldSearchPages) {
            const primary = namespace === "\uBB38\uC11C";
            const prefixes = primary ? [...namespaces.values()].flat() : namespaces.get(namespace);
            pageCondition += (primary ? " AND NOT (" : " AND (") + prefixes.map(() => "title LIKE ?").join(" OR ") + ")";
            pageParameters.push(...prefixes.map((prefix) => prefix + ":%"));
          }
          const fileWords = terms.map(
            () => "(filename LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM image_aliases WHERE image_aliases.image_id = images.id AND image_aliases.alias LIKE ? ESCAPE '!'))"
          ).join(" AND ");
          const fileCondition = phrase ? fileWords : "(" + fileWords + ") OR replace(filename, ' ', '') LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM image_aliases WHERE image_aliases.image_id = images.id AND replace(alias, ' ', '') LIKE ? ESCAPE '!')";
          const fileParameters = patterns.flatMap((pattern) => [pattern, pattern]);
          if (!phrase) fileParameters.push(compactPattern, compactPattern);
          const rankName = (column) => "CASE WHEN " + column + " = ? COLLATE NOCASE THEN 0 WHEN replace(" + column + ", ' ', '') = ? COLLATE NOCASE THEN 1 WHEN replace(" + column + ", ' ', '') LIKE ? ESCAPE '!' THEN 2 WHEN replace(" + column + ", ' ', '') LIKE ? ESCAPE '!' THEN 3 ";
          const rankParameters = [q, compact, compactPrefix, compactPattern];
          const makeSnippet = (source, titleMatch) => {
            if (!source) return "";
            const firstMatch = (text) => {
              const lower = text.toLocaleLowerCase("ko-KR");
              const positions = terms.map((term) => lower.indexOf(term.toLocaleLowerCase("ko-KR"))).filter((index) => index >= 0);
              return positions.length ? Math.min(...positions) : 0;
            };
            const offset = titleMatch ? 0 : Math.max(0, firstMatch(source) - 750);
            if (scope === "raw") {
              const start2 = Math.max(0, firstMatch(source) - 78);
              const end2 = start2 + 230;
              return (start2 ? "\u2026" : "") + source.slice(start2, end2) + (end2 < source.length ? "\u2026" : "");
            }
            const excerpt = source.slice(offset, offset + 2048).replace(/^\s*(?:={1,6}.+?={1,6}|-{4,}|##.*)$/gm, " ").replace(/\[br\]/gi, " ").replace(/\[https?:\/\/\S+\s+([^\]]+)\]/gi, "$1");
            const plain = namuSourceToPreviewText(excerpt);
            if (!plain) return "";
            const start = titleMatch ? 0 : Math.max(0, firstMatch(plain) - 78);
            const end = Math.min(plain.length, start + 230);
            return (start > 0 || offset ? "\u2026" : "") + plain.slice(start, end) + (end < plain.length || offset + 2048 < source.length ? "\u2026" : "");
          };
          let pageTotal = 0;
          let pages = [];
          if (shouldSearchPages) {
            pageCondition += " AND " + visibility.sql;
            pageParameters.push(...visibility.values);
            const projection = scope !== "title" ? "content, " : url.searchParams.get("snippets") === "1" ? "substr(content, 1, 2049) AS content, " : "";
            const columns = "title, " + projection + "created_at, updated_at";
            const [count, rows] = await Promise.all([
              env.DB.prepare("SELECT COUNT(*) AS total FROM pages WHERE " + pageCondition).bind(...pageParameters).first(),
              env.DB.prepare(
                "SELECT " + columns + " FROM pages WHERE " + pageCondition + " ORDER BY " + rankName("title") + "WHEN " + titleWords + " THEN 4 ELSE 5 END, updated_at DESC, title COLLATE NOCASE, title LIMIT ? OFFSET ?"
              ).bind(...pageParameters, ...rankParameters, ...patterns, limit, pageOffset).all()
            ]);
            pageTotal = Number(count?.total || 0);
            pages = (rows.results || []).map((page) => {
              const title = String(page.title || "");
              const titleLower = title.toLocaleLowerCase("ko-KR");
              const titleMatch = !contentOnly && (!phrase && titleLower.replace(/ /g, "").includes(compact.toLocaleLowerCase("ko-KR")) || terms.every((term) => titleLower.includes(term.toLocaleLowerCase("ko-KR"))));
              return {
                title,
                created_at: page.created_at,
                updated_at: page.updated_at,
                match_type: titleMatch ? "title" : "content",
                snippet: makeSnippet(page.content, titleMatch)
              };
            });
          }
          let fileTotal = 0;
          let files = [];
          if (shouldSearchFiles) {
            if (numbered) fileOffset = Math.max(0, pageOffset - pageTotal);
            const fileLimit = numbered ? limit - pages.length : limit;
            await ensureImageSchema(env);
            const [count, rows] = await Promise.all([
              env.DB.prepare("SELECT COUNT(*) AS total FROM images WHERE " + fileCondition).bind(...fileParameters).first(),
              env.DB.prepare(
                "SELECT id, filename, content_type, created_at, (SELECT GROUP_CONCAT(alias, ' \xB7 ') FROM image_aliases WHERE image_aliases.image_id = images.id) AS aliases FROM images WHERE " + fileCondition + " ORDER BY " + rankName("filename") + "ELSE 4 END, created_at DESC, filename COLLATE NOCASE, id LIMIT ? OFFSET ?"
              ).bind(...fileParameters, ...rankParameters, fileLimit, fileOffset).all()
            ]);
            fileTotal = Number(count?.total || 0);
            files = rows.results || [];
          }
          const total = pageTotal + fileTotal;
          let directTitle = null;
          if (shouldSearchPages && url.searchParams.get("resolve") === "1") {
            const prefixes = namespaces.get(namespace);
            const wanted = prefixes && !prefixes.some((prefix) => q.toLowerCase().startsWith(prefix.toLowerCase() + ":")) ? namespace + ":" + q : q;
            const key2 = (value) => value.toLocaleLowerCase("ko-KR").replace(/\s/g, "");
            directTitle = pages.find((page) => page.title === wanted)?.title;
            if (!directTitle) {
              await ensurePageAliasSchema(env);
              const match = await env.DB.prepare(
                "SELECT title FROM pages WHERE title = ? UNION ALL SELECT p.title FROM page_aliases a JOIN pages p ON p.title = a.title WHERE a.alias = ? COLLATE NOCASE LIMIT 1"
              ).bind(wanted, wanted).first();
              directTitle = match?.title || pages.find((page) => key2(page.title) === key2(wanted))?.title || null;
              if (!canReadPage(env, wanted) || !canReadPage(env, directTitle)) directTitle = null;
            }
          }
          const pagesHasMore = pageTotal > pageOffset + pages.length;
          const filesHasMore = fileTotal > fileOffset + files.length;
          return response({
            pages,
            files,
            total,
            page_total: pageTotal,
            file_total: fileTotal,
            scope,
            direct_title: directTitle,
            limit,
            page_offset: pageOffset,
            file_offset: fileOffset,
            pages_has_more: pagesHasMore,
            files_has_more: filesHasMore,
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
          const changes = [];
          const seen = /* @__PURE__ */ new Set();
          let before;
          for (const size of [24, 48, 128]) {
            const cursor = before == null ? "" : " AND id < ?";
            const values = before == null ? visibility.values : [...visibility.values, before];
            const { results } = await env.DB.prepare(
              "SELECT id, title, created_at FROM revisions WHERE " + visibility.sql + cursor + " ORDER BY id DESC LIMIT ?"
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
          return response({ changes }, 200, cors);
        }
        if (detailed) {
          await ensurePageAliasSchema(env);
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
            filters.push("r.acl_change IS NULL", type === "delete" ? "r.is_deleted = 1" : "r.is_deleted <> 1");
            if (type === "restore") filters.push("r.summary GLOB '\uC774\uC804 \uBC84\uC804 #* \uBCF5\uC6D0'");
          }
          const classify = (previousDeleted) => `CASE
            WHEN m.acl_change IS NOT NULL THEN 'acl'
            WHEN m.is_deleted = 1 THEN 'delete'
            WHEN m.moved_from IS NOT NULL THEN 'move'
            WHEN m.previous_id IS NULL THEN 'new'
            WHEN m.summary = '\uC774\uC804 \uBC84\uC804 #' || CAST(substr(m.summary, 8) AS INTEGER) || ' \uBCF5\uC6D0' THEN 'restore'
            WHEN ${previousDeleted} = 1 THEN 'new'
            ELSE 'edit' END`;
          let kindFilter = "";
          if (type === "move") kindFilter = "WHERE m.moved_from IS NOT NULL";
          if (type === "edit" || type === "new" || type === "restore") {
            kindFilter = "WHERE " + classify("(SELECT is_deleted FROM revisions WHERE id = m.previous_id)") + " = ?";
            args.push(type);
          }
          if (type !== "all") args.push(type);
          const result2 = await env.DB.prepare(`
            WITH metadata AS (
              SELECT r.id, r.title, r.editor, r.created_at, r.summary, r.is_deleted, r.acl_change,
                     (SELECT p.id FROM revisions p WHERE p.title = r.title AND p.id < r.id
                       ORDER BY p.id DESC LIMIT 1) AS previous_id,
                     (SELECT a.alias FROM page_aliases a
                       WHERE r.acl_change IS NULL AND a.title = r.title AND a.created_at = r.created_at LIMIT 1) AS moved_from
                FROM revisions r
               WHERE ${filters.join(" AND ")}
            ), matches AS MATERIALIZED (
              SELECT m.* FROM metadata m ${kindFilter} ORDER BY m.id DESC LIMIT 200
            )
            SELECT m.*, ${type === "all" ? classify("prev.is_deleted") : "?"} AS change_type,
                   length(r.content) - coalesce(length(prev.content), 0) AS delta
              FROM matches m
              JOIN revisions r ON r.id = m.id
              LEFT JOIN revisions prev ON prev.id = m.previous_id
             ORDER BY m.id DESC
          `).bind(...args).all();
          return response({ changes: (result2.results || []).map(withAclChange) }, 200, cors);
        }
        const result = await env.DB.prepare("SELECT id, title, editor, created_at, summary, is_deleted FROM revisions WHERE " + visibility.sql + " ORDER BY id DESC LIMIT 200").bind(...visibility.values).all();
        return response({ changes: result.results || [] }, 200, cors);
      }
      if (url.pathname === "/api/backlinks" && request.method === "GET") {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        const visibility = await readableTitles(env);
        const candidate = await env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE content LIKE ? AND " + visibility.sql + " ORDER BY updated_at DESC LIMIT 1000").bind("%[[" + title + "%", ...visibility.values).all();
        const backlinks = [];
        for (const page of candidate.results || []) {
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
        const categories = /* @__PURE__ */ new Map();
        for (const page of result.results || []) {
          const isCategoryPage = pageNamespace(page.title) === "\uBD84\uB958";
          const seen = /* @__PURE__ */ new Set();
          for (const name of extractNamuCategoryNames(page.content)) {
            const key2 = name.toLocaleLowerCase();
            if (seen.has(key2) || !canReadCategory(name)) continue;
            seen.add(key2);
            const item = categories.get(key2) || { name, count: 0, subcategoryCount: 0 };
            if (isCategoryPage) item.subcategoryCount++;
            else if (page.title !== "\uB300\uBB38") item.count++;
            categories.set(key2, item);
          }
        }
        const values = [...categories.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
        return response({ categories: values, total: values.length }, 200, cors);
      }
      if (url.pathname === "/api/category" && request.method === "GET") {
        const name = String(url.searchParams.get("name") || "").trim().replace(/^(?:분류|category):/i, "").slice(0, 120);
        if (!name) return response({ error: "\uBD84\uB958 \uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        const canReadCategory = await categoryReader(env);
        if (!canReadCategory(name)) return readDenied(cors);
        const visibility = await readableTitles(env);
        const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "100", 10) || 100));
        const offset = Math.min(1e6, Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0));
        const [categoryPage, candidates] = await Promise.all([
          env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE title = ? COLLATE NOCASE OR title = ? COLLATE NOCASE LIMIT 1").bind("\uBD84\uB958:" + name, "category:" + name).first(),
          env.DB.prepare("SELECT title, updated_at, content FROM pages WHERE title <> '\uB300\uBB38' AND " + visibility.sql + " AND instr(lower(content), lower(?)) > 0 ORDER BY title COLLATE NOCASE ASC").bind(...visibility.values, name).all()
        ]);
        if (!canReadPage(env, categoryPage?.title)) return readDenied(cors);
        const source = String(categoryPage?.content || "");
        const parentCategories = extractNamuCategoryNames(source).filter(canReadCategory);
        const description = source.replace(/^\s*\[\[(?:분류|category):[^\]]+\]\]\s*$/gim, "").trim();
        const childItems = [], pages = [];
        const key2 = name.toLocaleLowerCase();
        let total = 0;
        for (const { title, updated_at, content } of candidates.results || []) {
          if (!extractNamuCategoryNames(content).some((category) => category.toLocaleLowerCase() === key2)) continue;
          if (pageNamespace(title) === "\uBD84\uB958") {
            if (childItems.length < 1e3) childItems.push({ title, name: title.slice(title.indexOf(":") + 1), updated_at });
          } else if (total++ >= offset && pages.length < limit) pages.push({ title, updated_at });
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
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors, request.method);
        const cached = !env.acl?.restricted && namuPageResponseCache.get(title);
        const hit = cached && cached.expiresAt > Date.now();
        let value = hit ? cached.value : null;
        if (!hit) {
          if (await authRateLimited(request, env, "document-render", 180, 60 * 1e3)) {
            return response({ error: "\uBB38\uC11C \uB80C\uB354\uB9C1 \uC694\uCCAD\uC774 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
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
              page: { ...page, content: content.length > 6e3 ? "" : content, contentLength: content.length },
              deleted: false,
              ...await renderApiDocument(env, page.title, content, linkColors)
            };
          }
          if (!env.acl?.restricted && generation === namuPageGeneration) {
            namuPageResponseCache.set(title, { value, expiresAt: Date.now() + 60 * 1e3 });
            if (namuPageResponseCache.size > 200) namuPageResponseCache.delete(namuPageResponseCache.keys().next().value);
          }
        }
        if (!canReadPage(env, value.page?.title)) return readDenied(cors, request.method);
        if (request.method === "HEAD") return new Response(null, { headers: { ...cors, "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" } });
        value = await viewerDocument(request, env, title, value);
        return response(value, 200, { ...cors, "X-AonWiki-Render": value.engine, "X-AonWiki-Cache": hit ? "HIT" : "MISS" });
      }
      if (url.pathname === "/api/render" && request.method === "POST") {
        if (await authRateLimited(request, env, "namumark-preview", 240, 60 * 1e3)) {
          return response({ error: "\uBBF8\uB9AC\uBCF4\uAE30 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        }
        const body = await readJsonBody(request);
        const title = cleanTitle(body.title || "\uBBF8\uB9AC\uBCF4\uAE30") || "\uBBF8\uB9AC\uBCF4\uAE30";
        if (!canReadPage(env, title)) return readDenied(cors);
        const content = String(body.content || "");
        if (content.length > 2e5) return response({ error: "\uBBF8\uB9AC\uBCF4\uAE30 \uBB38\uC11C\uB294 200,000\uC790 \uC774\uD558\uB9CC \uC9C0\uC6D0\uD569\uB2C8\uB2E4." }, 413, cors);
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
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (!canReadPage(env, title)) return readDenied(cors);
        const page = await findWikiPage(env, title);
        if (!canReadPage(env, page?.title)) return readDenied(cors);
        if (page && url.searchParams.get("revision") === "1") {
          await ensureRevisionSchema(env);
          const latest = await env.DB.prepare(`SELECT id, created_at, acl_change IS NOT NULL AND is_deleted = 0 AND
            content = (SELECT content FROM pages WHERE title = ?1 AND updated_at = ?2) AS same_acl_text
            FROM revisions WHERE title = ?1 ORDER BY id DESC LIMIT 1`).bind(page.title, page.updated_at).first();
          if (latest && (latest.created_at === page.updated_at || latest.same_acl_text)) page.revisionId = latest.id;
        }
        const deleted = !page && await wasPageDeleted(env, title);
        return response(await viewerDocument(request, env, title, { page, deleted }), 200, cors);
      }
      if (url.pathname === "/api/history" && request.method === "GET") {
        const title = cleanTitle(url.searchParams.get("title"));
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        await ensureRevisionReadSchema(env);
        await ensurePageAliasSchema(env);
        const params = url.searchParams;
        const number = (key2, fallback = 0) => {
          const value = Number(params.get(key2));
          return Number.isSafeInteger(value) && value > 0 ? value : fallback;
        };
        const withSource = params.get("include") === "content";
        const limit = Math.min(withSource ? 10 : 50, number("limit", 50));
        const rev = number("rev");
        const byNumber = !rev && params.has("number");
        const anchor = byNumber ? number("number") : rev;
        const anchorColumn = byNumber ? "rev_no" : "id";
        const before = number("before", Number.MAX_SAFE_INTEGER);
        const historySql = `
          WITH sequence AS (
            SELECT r.id, r.acl_change IS NOT NULL AS is_acl, ROW_NUMBER() OVER (ORDER BY r.id) AS rev_no,
                   LAG(r.id) OVER (ORDER BY r.id) AS previous_id,
                   (SELECT a.alias FROM page_aliases a WHERE a.title = r.title
                    AND r.acl_change IS NULL AND a.created_at = r.created_at LIMIT 1) AS moved_from
            FROM revisions r WHERE r.title = ? AND r.id <= ?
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
        let requested = number("offset");
        if (revMissing) requested = 0;
        else if (byNumber) requested = counts.newer;
        else if (rev) requested = Math.floor(counts.newer / limit) * limit;
        const offset = requested < total ? requested : Math.max(0, Math.ceil(total / limit) - 1) * limit;
        const result = await env.DB.prepare(historySql + `
          SELECT r.id, r.title, r.editor, r.created_at, r.summary, r.is_deleted, f.previous_id, f.moved_from,
                 f.rev_no, ${revisionMetadataSql},
                 length(r.content) - coalesce(length(prev.content), 0) AS delta
                 ${withSource ? ", r.content" : ""}
          FROM (SELECT * FROM filtered ORDER BY id DESC LIMIT ? OFFSET ?) f
          JOIN revisions r ON r.id = f.id
          LEFT JOIN revisions prev ON prev.id = f.previous_id ORDER BY r.id DESC
        `).bind(...args, limit, offset).all();
        const viewer = await currentUser(request, env);
        const canEdit = !await checkPageEditPermission(env, viewer || anonymousEditorIdentity(request), title);
        const canRestore = Boolean(viewer) && canEdit && !await activeBlock(request, env, viewer);
        const deleted = await wasPageDeleted(env, title);
        return response({ revisions: (result.results || []).map(withAuthorRole), deleted, canEdit, canRestore, total, offset, revMissing }, 200, cors);
      }
      if (url.pathname === "/api/revision" && request.method === "GET") {
        const id = Number(url.searchParams.get("id"));
        const title = cleanTitle(url.searchParams.get("title"));
        if (!Number.isSafeInteger(id) || id < 1) return response({ error: "\uC62C\uBC14\uB978 \uBC84\uC804 ID\uAC00 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC9C0\uC815\uD574\uC57C \uD569\uB2C8\uB2E4." }, 400, cors);
        if (!await canReadRelatedPage(env, title)) return readDenied(cors);
        await ensureRevisionReadSchema(env);
        const revision = await env.DB.prepare(`
          SELECT r.id, r.title, r.content, r.editor, r.created_at, r.summary, r.is_deleted,
                 (SELECT count(*) FROM revisions p WHERE p.title = r.title AND p.id <= r.id) AS rev_no,
                 ${revisionMetadataSql}
          FROM revisions r WHERE r.id = ? AND r.title = ?
        `).bind(id, title).first();
        if (!revision) return response({ error: "\uD574\uB2F9 \uBB38\uC11C\uC5D0 \uC18D\uD55C \uBC84\uC804\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        return response({ revision: withAuthorRole(revision) }, 200, cors);
      }
      if (url.pathname === "/api/revision/restore" && request.method === "POST") {
        const user = contributor;
        if (!user) return response({ error: "\uBC84\uC804\uC744 \uBCF5\uC6D0\uD558\uB824\uBA74 \uB85C\uADF8\uC778\uD558\uC138\uC694." }, 401, cors);
        if (await authRateLimited(request, env, "revision-restore", 20, 60 * 1e3)) return response({ error: "\uBCF5\uC6D0 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        const body = await readJsonBody(request), id = Number(body.id), title = cleanTitle(body.title);
        if (!title || !Number.isSafeInteger(id) || id < 1) return response({ error: "\uBB38\uC11C \uC81C\uBAA9 \uB610\uB294 \uBC84\uC804 \uBC88\uD638\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." }, 400, cors);
        await ensureRevisionSchema(env);
        const db = env.DB;
        const revision = await db.prepare("SELECT is_deleted FROM revisions WHERE id = ? AND title = ?").bind(id, title).first();
        if (!revision) return response({ error: "\uD574\uB2F9 \uBB38\uC11C\uC5D0 \uC18D\uD55C \uBC84\uC804\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (revision.is_deleted) return response({ error: "\uC0AD\uC81C \uAE30\uB85D\uC740 \uBCF5\uC6D0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC0AD\uC81C \uC804 \uBC84\uC804\uC744 \uC120\uD0DD\uD558\uC138\uC694." }, 400, cors);
        const editPermission = await checkPageEditPermission(env, user, title);
        if (editPermission) return response({ error: editPermission.error }, editPermission.status, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const [, restored] = await db.batch([
          preserveLiveRevision(db, title, "\uBC84\uC804 \uBCF5\uC6D0 \uC9C1\uC804 \uC790\uB3D9 \uBCF4\uC874"),
          db.prepare(`INSERT INTO pages (title, content, created_at, updated_at)
            SELECT title, content, ?, ? FROM revisions WHERE id = ? AND title = ? AND is_deleted = 0
            ON CONFLICT(title) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`).bind(now, now, id, title),
          db.prepare(`INSERT INTO revisions (title, content, editor, created_at, summary)
            SELECT title, content, ?, ?, ? FROM revisions WHERE id = ? AND title = ? AND is_deleted = 0`).bind(user.username, now, "\uC774\uC804 \uBC84\uC804 #" + id + " \uBCF5\uC6D0", id, title)
        ]);
        if (!restored.meta.changes) return response({ error: "\uBB38\uC11C\uAC00 \uC774\uB3D9\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 409, cors);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, title, restored_revision: id, updated_at: now }, 200, cors);
      }
      if (url.pathname === "/api/page" && request.method === "PUT") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-page-edit", 20, 10 * 60 * 1e3)) {
          return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD3B8\uC9D1 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. 10\uBD84 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        }
        const body = await readJsonBody(request);
        if (body.consent !== true) return response({ error: "\uBB38\uC11C \uACF5\uAC1C \uBC0F \uD3B8\uC9D1 \uAE30\uB85D\uC5D0 \uAD00\uD55C \uB3D9\uC758\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4." }, 400, cors);
        const title = cleanTitle(body.title);
        const originalTitle = body.createOnly ? "" : cleanTitle(body.originalTitle || "");
        const content = String(body.content || "");
        if (!title) return response({ error: "\uBB38\uC11C \uC81C\uBAA9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        if (user.isAnonymous && originalTitle && originalTitle !== title) {
          return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD3B8\uC9D1\uC5D0\uC11C\uB294 \uBB38\uC11C \uC81C\uBAA9\uC744 \uBCC0\uACBD\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 403, cors);
        }
        if (originalTitle && originalTitle !== title && (originalTitle === FRONT_PAGE || title === FRONT_PAGE)) {
          return response({ error: "\uB300\uBB38\uC740 \uC774\uB3D9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
        }
        if (originalTitle && originalTitle !== title && (originalTitle === LICENSE_PAGE || title === LICENSE_PAGE)) {
          return response({ error: "\uB77C\uC774\uC120\uC2A4 \uBB38\uC11C\uB294 \uC774\uB3D9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
        }
        const editPermission = await checkPageEditPermission(env, user, title, originalTitle || title);
        if (editPermission) return response({ error: editPermission.error }, editPermission.status, cors);
        if (content.length > 2e5) return response({ error: "\uBB38\uC11C\uB294 200,000\uC790 \uC774\uD558\uB85C \uC791\uC131\uD574 \uC8FC\uC138\uC694." }, 413, cors);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const summary = String(body.summary || "").trim().slice(0, 200);
        const extractedLinkColors = extractAdminLinkColors(content);
        if (user.isAdmin && extractedLinkColors.errors.length) return response({ error: extractedLinkColors.errors[0] }, 400, cors);
        await ensureRevisionSchema(env);
        const db = env.DB;
        const writes = [];
        if (body.createOnly) {
          writes.push(db.prepare("INSERT OR IGNORE INTO pages (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)").bind(title, content, now, now));
        } else if (originalTitle && originalTitle !== title) {
          await ensurePageAliasSchema(env);
          await ensurePageLinkColorsSchema(env);
          await ensureOfficialDocumentSchema(env);
          if (env.acl?.restricted && !user.isAdmin && !env.acl.publicRead(originalTitle) && pageNamespace(originalTitle) !== pageNamespace(title)) {
            return response({ error: "\uC77D\uAE30 \uC81C\uD55C \uBB38\uC11C\uB97C \uB2E4\uB978 \uC774\uB984\uACF5\uAC04\uC73C\uB85C \uC774\uB3D9\uD558\uB824\uBA74 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
          }
          env.acl?.requirePermission(originalTitle, "move");
          env.acl?.requirePermission(title, "move");
          const targetPermission = await checkPageEditPermission(env, user, title);
          if (targetPermission) return response({ error: targetPermission.error }, targetPermission.status, cors);
          const occupied = await env.DB.prepare("SELECT title FROM pages WHERE title = ? COLLATE NOCASE").bind(title).first();
          if (occupied) return response({ error: "\uBCC0\uACBD\uD560 \uC81C\uBAA9\uC774 \uC774\uBBF8 \uC0AC\uC6A9 \uC911\uC785\uB2C8\uB2E4." }, 409, cors);
          await ensureStars(db);
          const history = await env.DB.prepare(`SELECT 1 FROM revisions WHERE title = ?
            UNION ALL SELECT 1 FROM page_stars WHERE title = ? LIMIT 1`).bind(title, title).first();
          if (history) return response({ error: "\uC0AD\uC81C\uB41C \uBB38\uC11C\uC758 \uC5ED\uC0AC\uAC00 \uB0A8\uC544 \uC788\uB294 \uC81C\uBAA9\uC73C\uB85C \uC774\uB3D9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 409, cors);
          const targetAcl = await db.prepare(`SELECT 1 FROM wiki_acl, json_each(wiki_acl.rules) AS rule
            WHERE scope = 'document' AND target = ? AND coalesce(json_extract(rule.value, '$.expiresAt'), '9999') > ? LIMIT 1`).bind(title, now).first();
          if (targetAcl) return response({ error: "\uC774\uB3D9\uD560 \uC81C\uBAA9\uC5D0 \uBCC4\uB3C4 \uBB38\uC11C ACL\uC774 \uC124\uC815\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4." }, 409, cors);
          await Promise.all([ensureDiscussionSchema(env), ensureEditRequestSchema(env)]);
          const aliasCollision = await env.DB.prepare("SELECT title FROM page_aliases WHERE alias = ? COLLATE NOCASE").bind(title).first();
          if (aliasCollision && aliasCollision.title !== originalTitle) {
            return response({ error: "\uBCC0\uACBD\uD560 \uC81C\uBAA9\uC774 \uB2E4\uB978 \uBB38\uC11C\uC758 \uC774\uC804 \uC81C\uBAA9\uC73C\uB85C \uC0AC\uC6A9 \uC911\uC785\uB2C8\uB2E4." }, 409, cors);
          }
          writes.push(db.prepare(`UPDATE pages SET title = ?, content = ?, updated_at = ?
            WHERE title = ? AND NOT EXISTS (SELECT 1 FROM revisions WHERE title = ?)
              AND NOT EXISTS (SELECT 1 FROM page_stars WHERE title = ?)`).bind(title, content, now, originalTitle, title, title));
          writes.push(db.prepare("UPDATE page_stars SET title = ? WHERE title = ? AND changes() = 1").bind(title, originalTitle));
          for (const table of ["revisions", "page_aliases", "page_link_colors", "page_protections", "official_documents"]) {
            writes.push(db.prepare(`UPDATE ${table} SET title = ? WHERE title = ?
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`).bind(title, originalTitle, title, now));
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
            ON CONFLICT(alias) DO UPDATE SET title = excluded.title, created_at = excluded.created_at`).bind(originalTitle, title, now));
        } else {
          writes.push(db.prepare("UPDATE pages SET content = ?, updated_at = ? WHERE title = ?").bind(content, now, title));
        }
        const humanIndex = writes.length;
        writes.push(recordPageChange(db, title, now, user.username, summary));
        const { saved, updated_at, spellingBot } = await saveWithSpelling(
          db,
          writes,
          humanIndex,
          title,
          content,
          now,
          body.createOnly ? null : originalTitle || title
        );
        if (!saved) {
          if (body.createOnly) return response({ error: "\uAC19\uC740 \uC81C\uBAA9\uC758 \uBB38\uC11C\uAC00 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4." }, 409, cors);
          return response({ error: "\uC218\uC815\uD560 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68 \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 404, cors);
        }
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        if (user.isAdmin) await savePageLinkColors(env, title, extractedLinkColors, user.username);
        return response({ ok: true, title, previous_title: originalTitle && originalTitle !== title ? originalTitle : null, updated_at, spellingBot }, 200, cors);
      }
      if (url.pathname === "/api/edit-request" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        if (user.isAnonymous && await authRateLimited(request, env, "anonymous-edit-request", 8, 10 * 60 * 1e3)) {
          return response({ error: "\uBE44\uB85C\uADF8\uC778 \uD3B8\uC9D1 \uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        }
        const body = await readJsonBody(request);
        if (body.consent !== true) return response({ error: "\uD3B8\uC9D1 \uC694\uCCAD \uBC0F \uAE30\uB85D\uC5D0 \uAD00\uD55C \uB3D9\uC758\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4." }, 400, cors);
        const title = cleanTitle(body.title);
        const content = String(body.content || "");
        const summary = String(body.summary || "").trim().slice(0, 200);
        if (!title) return response({ error: "\uD3B8\uC9D1 \uC694\uCCAD \uB300\uC0C1 \uBB38\uC11C\uB97C \uC9C0\uC815\uD558\uC138\uC694." }, 400, cors);
        const denied = await checkRelatedWrite(env, title, "edit_request", cors);
        if (denied) return denied;
        if (content.length > 2e5) return response({ error: "\uC81C\uC548 \uBB38\uC11C\uB294 200,000\uC790 \uC774\uD558\uB85C \uC791\uC131\uD574 \uC8FC\uC138\uC694." }, 413, cors);
        if (!content.trim()) return response({ error: "\uC81C\uC548\uD560 \uBB38\uC11C \uB0B4\uC6A9\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        const page = await env.DB.prepare("SELECT title, content, updated_at FROM pages WHERE title = ?").bind(title).first();
        if (!page) return response({ error: "\uD3B8\uC9D1 \uC694\uCCAD \uB300\uC0C1 \uBB38\uC11C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (body.baseUpdatedAt && body.baseUpdatedAt !== page.updated_at) {
          return response({ error: "\uC791\uC131\uD558\uB294 \uB3D9\uC548 \uBB38\uC11C\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uCD5C\uC2E0 \uD310\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694." }, 409, cors);
        }
        if (page.content === content) return response({ error: "\uBCC0\uACBD\uB41C \uB0B4\uC6A9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
        await ensureEditRequestSchema(env);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const key2 = user.isAnonymous ? crypto.randomUUID() : null;
        const ownerHash = key2 ? await sha256(key2) : "account";
        const result = await env.DB.prepare(`INSERT INTO edit_requests
          (page_title, requester, proposed_content, summary, base_updated_at, status, created_at,
           base_content, delta, owner_hash, published)
          SELECT title, ?, ?, ?, updated_at, 'pending', ?, content, ?, ?, ? FROM pages
          WHERE title = ? AND updated_at = ?`).bind(
          user.username,
          content,
          summary,
          now,
          content.length - page.content.length,
          ownerHash,
          Number(body.publish === true),
          title,
          page.updated_at
        ).run();
        if (!result.meta.changes) return response({ error: "\uBB38\uC11C\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uCD5C\uC2E0 \uD310\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694." }, 409, cors);
        return response({ ok: true, id: Number(result.meta.last_row_id), title, created_at: now, key: key2 }, 201, cors);
      }
      if (url.pathname === "/api/edit-requests" && request.method === "GET") {
        const user = await currentUser(request, env);
        if (!user?.isAdmin) return response({ error: "\uD3B8\uC9D1 \uC694\uCCAD\uC744 \uD655\uC778\uD558\uB824\uBA74 \uC704\uD0A4 \uAD00\uB9AC\uC790 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 403, cors);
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
          return response({ error: "\uC62C\uBC14\uB978 \uD3B8\uC9D1 \uC694\uCCAD \uCC98\uB9AC \uAC12\uC774 \uC544\uB2D9\uB2C8\uB2E4." }, 400, cors);
        }
        const editRequest = await env.DB.prepare("SELECT * FROM edit_requests WHERE id = ?").bind(id).first();
        if (editRequest) {
          const denied = await checkRelatedWrite(env, editRequest.page_title, action === "accept" ? "edit" : "edit_request", cors);
          if (denied) return denied;
        }
        const owner = editRequest && await ownsEditRequest(request, user, editRequest);
        if (!user?.isAdmin && !owner || action === "accept" && !user?.isAdmin || action === "edit" && !owner || action === "reopen" && !user?.isAdmin && editRequest.reviewed_by !== editRequest.requester) {
          return response({ error: "\uC774 \uD3B8\uC9D1 \uC694\uCCAD\uC744 \uCC98\uB9AC\uD560 \uAD8C\uD55C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." }, 403, cors);
        }
        if (!editRequest || editRequest.status !== (action === "reopen" ? "rejected" : "pending")) {
          return response({ error: "\uCC98\uB9AC\uD560 \uC218 \uC788\uB294 \uD3B8\uC9D1 \uC694\uCCAD\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const conflict = () => response({ error: "\uD3B8\uC9D1 \uC694\uCCAD\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC0C8\uB85C\uACE0\uCE68\uD55C \uB4A4 \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694." }, 409, cors);
        const version = editRequest.version;
        if (body.version != null && body.version !== version) return conflict();
        if (action === "reject") {
          const reason = String(body.reason || "").trim().slice(0, 500);
          const rejected = await env.DB.prepare(`UPDATE edit_requests SET status = 'rejected', reviewed_by = ?,
            reviewed_at = ?, close_reason = ?, version = version + 1 WHERE id = ? AND status = 'pending' AND version = ?`).bind(user?.isAdmin ? user.username : editRequest.requester, now, reason, id, version).run();
          if (!rejected.meta.changes) return conflict();
          return response({ ok: true, id, status: "rejected" }, 200, cors);
        }
        if (action === "reopen") {
          const reopened = await env.DB.prepare(`UPDATE edit_requests SET status = 'pending', reviewed_by = '',
            reviewed_at = '', close_reason = '', version = version + 1 WHERE id = ? AND status = 'rejected' AND version = ?`).bind(id, version).run();
          if (!reopened.meta.changes) return conflict();
          return response({ ok: true, id, status: "pending" }, 200, cors);
        }
        if (action === "edit") {
          if (body.consent !== true) return response({ error: "\uAE30\uC5EC \uC870\uAC74\uC5D0 \uB3D9\uC758\uD574 \uC8FC\uC138\uC694." }, 400, cors);
          const content = String(body.content || "");
          const summary = String(body.summary || "").trim().slice(0, 200);
          if (!content.trim() || content.length > 2e5) {
            return response({ error: "\uAE30\uC900 \uD310\uACFC \uB2E4\uB978 \uB0B4\uC6A9\uC744 1~200,000\uC790\uB85C \uC785\uB825\uD574 \uC8FC\uC138\uC694." }, 400, cors);
          }
          const page2 = await env.DB.prepare("SELECT content, updated_at FROM pages WHERE title = ?").bind(editRequest.page_title).first();
          if (!page2 || page2.updated_at !== (body.baseUpdatedAt || editRequest.base_updated_at)) return conflict();
          if (content === page2.content) return response({ error: "\uBCC0\uACBD\uB41C \uB0B4\uC6A9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
          const updated = await env.DB.prepare(`UPDATE edit_requests SET proposed_content = ?, summary = ?,
            edited_at = ?, delta = ?, base_content = ?, base_updated_at = ?, version = version + 1
            WHERE id = ? AND status = 'pending' AND version = ?
              AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`).bind(
            content,
            summary,
            now,
            content.length - page2.content.length,
            page2.content,
            page2.updated_at,
            id,
            version,
            editRequest.page_title,
            page2.updated_at
          ).run();
          if (!updated.meta.changes) return conflict();
          return response({ ok: true, id, status: "pending" }, 200, cors);
        }
        const page = await env.DB.prepare("SELECT title, updated_at FROM pages WHERE title = ?").bind(editRequest.page_title).first();
        if (!page) return response({ error: "\uC694\uCCAD \uB300\uC0C1 \uBB38\uC11C\uAC00 \uC0AD\uC81C\uB418\uC5B4 \uC2B9\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (String(page.updated_at || "") !== String(editRequest.base_updated_at || "")) {
          return response({ error: "\uC694\uCCAD\uC744 \uC81C\uCD9C\uD55C \uB4A4 \uBB38\uC11C\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uCD5C\uC2E0 \uBB38\uC11C \uAE30\uC900\uC73C\uB85C \uD3B8\uC9D1 \uC694\uCCAD\uC744 \uB2E4\uC2DC \uC81C\uCD9C\uD574\uC57C \uD569\uB2C8\uB2E4." }, 409, cors);
        }
        await ensureRevisionSchema(env);
        const { saved, updated_at, spellingBot } = await saveWithSpelling(env.DB, [
          env.DB.prepare(`UPDATE pages SET content = ?, updated_at = ? WHERE title = ? AND updated_at = ?
            AND EXISTS (SELECT 1 FROM edit_requests WHERE id = ? AND status = 'pending' AND version = ?)`).bind(editRequest.proposed_content, now, page.title, page.updated_at, id, version),
          recordPageChange(env.DB, page.title, now, user.username, "\uD3B8\uC9D1 \uC694\uCCAD #" + id + " \uC2B9\uC778: " + String(editRequest.summary || "").slice(0, 150)),
          env.DB.prepare(`UPDATE edit_requests SET status = 'accepted', reviewed_by = ?, reviewed_at = ?, version = version + 1 WHERE id = ?
            AND status = 'pending' AND changes() = 1 AND EXISTS (SELECT 1 FROM pages WHERE title = ? AND updated_at = ?)`).bind(user.username, now, id, page.title, now)
        ], 1, page.title, editRequest.proposed_content, now, page.title);
        if (!saved) return response({ error: "\uC2B9\uC778 \uC911 \uBB38\uC11C\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4." }, 409, cors);
        invalidateNamuServerIndexes();
        await clearPersistentNamuRenderCache(env);
        return response({ ok: true, id, title: editRequest.page_title, status: "accepted", updated_at, spellingBot }, 200, cors);
      }
      if (url.pathname === "/api/upload" && request.method === "POST") {
        const authenticatedUser = contributor;
        const user = authenticatedUser || anonymousEditorIdentity(request);
        const uploadLimit = user.isAnonymous ? 5 : 20;
        if (await authRateLimited(request, env, "image-upload", uploadLimit, 10 * 60 * 1e3)) {
          return response({ error: user.isAnonymous ? "\uBE44\uB85C\uADF8\uC778 \uC774\uBBF8\uC9C0 \uC5C5\uB85C\uB4DC\uB294 10\uBD84\uC5D0 5\uD68C\uAE4C\uC9C0 \uAC00\uB2A5\uD569\uB2C8\uB2E4." : "\uC774\uBBF8\uC9C0 \uC5C5\uB85C\uB4DC \uC694\uCCAD\uC774 \uB9CE\uC2B5\uB2C8\uB2E4. 10\uBD84 \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 429, cors);
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!file || typeof file.arrayBuffer !== "function") return response({ error: "\uC774\uBBF8\uC9C0 \uD30C\uC77C\uC744 \uC120\uD0DD\uD558\uC138\uC694." }, 400, cors);
        const allowedTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
        if (!allowedTypes.includes(file.type)) return response({ error: "PNG, JPG, GIF, WebP, SVG \uD30C\uC77C\uB9CC \uC9C0\uC6D0\uD569\uB2C8\uB2E4." }, 415, cors);
        if (file.size < 1 || file.size > 1 * 1024 * 1024) return response({ error: "\uC774\uBBF8\uC9C0 \uD30C\uC77C\uC740 1MB \uC774\uD558\uB9CC \uC9C0\uC6D0\uD569\uB2C8\uB2E4." }, 413, cors);
        await ensureImageSchema(env);
        let bytes;
        if (file.type === "image/svg+xml") {
          try {
            const svg = validateSvgUpload(await file.text());
            bytes = new TextEncoder().encode(svg);
          } catch (error) {
            return response({ error: error.message || "SVG \uD30C\uC77C\uC744 \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 400, cors);
          }
        } else {
          bytes = new Uint8Array(await file.arrayBuffer());
          if (bytes.byteLength !== file.size || !hasValidRasterImageSignature(bytes, file.type)) {
            return response({ error: "\uD30C\uC77C \uB0B4\uC6A9\uACFC \uC774\uBBF8\uC9C0 \uD615\uC2DD\uC774 \uC77C\uCE58\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." }, 415, cors);
          }
        }
        let binary = "";
        for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
        const encoded = btoa(binary);
        const usage = await env.DB.prepare(
          "SELECT COALESCE(SUM(length(data_base64)), 0) AS bytes FROM images WHERE owner = ?"
        ).bind(user.username).first();
        const ownerLimit = user.isAnonymous ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
        if (Number(usage?.bytes || 0) + encoded.length > ownerLimit) {
          return response({ error: user.isAnonymous ? "\uBE44\uB85C\uADF8\uC778 \uC5C5\uB85C\uB4DC \uB204\uC801 \uC6A9\uB7C9\uC740 5MB\uAE4C\uC9C0 \uAC00\uB2A5\uD569\uB2C8\uB2E4." : "\uACC4\uC815\uBCC4 \uC774\uBBF8\uC9C0 \uC800\uC7A5 \uC6A9\uB7C9\uC740 50MB\uAE4C\uC9C0 \uAC00\uB2A5\uD569\uB2C8\uB2E4." }, 413, cors);
        }
        const key2 = crypto.randomUUID();
        const requestedName = cleanImageName(form.get("filename") || file.name || "image", file.type);
        const dot = requestedName.lastIndexOf(".");
        const base = requestedName.slice(0, dot), extension = requestedName.slice(dot);
        let storedFilename = requestedName;
        let suffix = 2;
        while (await env.DB.prepare("SELECT id FROM images WHERE filename = ? COLLATE NOCASE").bind(storedFilename).first() || await env.DB.prepare("SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE").bind(storedFilename).first()) {
          storedFilename = base + " (" + suffix++ + ")" + extension;
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        await env.DB.prepare("INSERT INTO images (id, content_type, data_base64, filename, created_at, owner) VALUES (?, ?, ?, ?, ?, ?)").bind(key2, file.type, encoded, storedFilename, now, user.username).run();
        return response({ ok: true, key: key2, filename: storedFilename, url: new URL("/media/" + key2, url.origin).href }, 201, cors);
      }
      if (url.pathname === "/api/file" && request.method === "GET") {
        await ensureImageSchema(env);
        const name = String(url.searchParams.get("name") || "").trim().slice(0, 160);
        if (!name) return response({ error: "\uD30C\uC77C \uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        let image;
        if (/^[a-f0-9-]{36}$/i.test(name)) {
          image = await env.DB.prepare("SELECT id, filename, content_type, owner FROM images WHERE id = ?").bind(name).first();
        } else {
          image = await env.DB.prepare("SELECT id, filename, content_type, owner FROM images WHERE filename = ? COLLATE NOCASE ORDER BY created_at DESC LIMIT 1").bind(name).first();
          if (!image) {
            image = await env.DB.prepare("SELECT images.id, images.filename, images.content_type, images.owner FROM image_aliases JOIN images ON images.id = image_aliases.image_id WHERE image_aliases.alias = ? COLLATE NOCASE LIMIT 1").bind(name).first();
          }
        }
        if (!image) return response({ error: "\uD30C\uC77C\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        return response({ image: { key: image.id, filename: image.filename, content_type: image.content_type, url: new URL("/media/" + image.id, url.origin).href } }, 200, cors);
      }
      if (url.pathname === "/api/file" && request.method === "PATCH") {
        const user = contributor;
        if (!user) return response({ error: "\uD30C\uC77C \uC774\uB984\uC744 \uBCC0\uACBD\uD558\uB824\uBA74 \uB85C\uADF8\uC778\uD558\uC138\uC694." }, 401, cors);
        await ensureImageSchema(env);
        const body = await readJsonBody(request);
        const id = String(body.id || "");
        if (!/^[a-f0-9-]{36}$/i.test(id)) return response({ error: "\uC798\uBABB\uB41C \uD30C\uC77C \uC2DD\uBCC4\uC790\uC785\uB2C8\uB2E4." }, 400, cors);
        const image = await env.DB.prepare("SELECT id, filename, content_type, owner FROM images WHERE id = ?").bind(id).first();
        if (!image) return response({ error: "\uD30C\uC77C\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
        if (!user.isAdmin && image.owner !== user.username) return response({ error: "\uBCF8\uC778\uC774 \uC62C\uB9B0 \uD30C\uC77C\uB9CC \uC774\uB984\uC744 \uBCC0\uACBD\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." }, 403, cors);
        if (!String(body.filename || "").trim()) return response({ error: "\uC0C8 \uD30C\uC77C \uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694." }, 400, cors);
        const newFilename = cleanImageName(body.filename, image.content_type);
        const collision = await env.DB.prepare("SELECT id FROM images WHERE filename = ? COLLATE NOCASE AND id <> ?").bind(newFilename, id).first();
        const previousAliasCollision = await env.DB.prepare("SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE AND image_id <> ?").bind(image.filename, id).first();
        if (previousAliasCollision) return response({ error: "\uC774\uC804 \uC774\uB984\uC774 \uB2E4\uB978 \uD30C\uC77C\uC5D0\uC11C \uC0AC\uC6A9 \uC911\uC774\uC5B4\uC11C \uC548\uC804\uD558\uAC8C \uBCC0\uACBD\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 409, cors);
        const aliasCollision = await env.DB.prepare("SELECT image_id FROM image_aliases WHERE alias = ? COLLATE NOCASE AND image_id <> ?").bind(newFilename, id).first();
        if (collision || aliasCollision) return response({ error: "\uC774\uBBF8 \uC0AC\uC6A9 \uC911\uC774\uAC70\uB098 \uC774\uC804 \uC774\uB984\uC73C\uB85C \uC608\uC57D\uB41C \uD30C\uC77C \uC774\uB984\uC785\uB2C8\uB2E4." }, 409, cors);
        if (newFilename !== image.filename) {
          await env.DB.prepare("INSERT INTO image_aliases (alias, image_id, created_at) VALUES (?, ?, ?) ON CONFLICT(alias) DO NOTHING").bind(image.filename, id, (/* @__PURE__ */ new Date()).toISOString()).run();
          await env.DB.prepare("UPDATE images SET filename = ? WHERE id = ?").bind(newFilename, id).run();
          await env.DB.prepare("DELETE FROM image_aliases WHERE alias = ? COLLATE NOCASE AND image_id = ?").bind(newFilename, id).run();
        }
        return response({ ok: true, id, filename: newFilename, previous_filename: image.filename }, 200, cors);
      }
      if (url.pathname === "/api/files" && request.method === "GET") {
        await ensureImageSchema(env);
        const manage = url.searchParams.get("manage") === "1";
        if (manage) {
          const user = await currentUser(request, env);
          if (!user) return response({ error: "\uD30C\uC77C \uAD00\uB9AC\uC5D0\uB294 \uB85C\uADF8\uC778\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." }, 401, cors);
          const result2 = user.isAdmin ? await env.DB.prepare("SELECT id, filename, content_type, created_at, owner FROM images ORDER BY created_at DESC LIMIT 500").all() : await env.DB.prepare("SELECT id, filename, content_type, created_at, owner FROM images WHERE owner = ? ORDER BY created_at DESC LIMIT 500").bind(user.username).all();
          return response({ files: result2.results || [], isAdmin: Boolean(user.isAdmin) }, 200, cors);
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
        let imageId = (candidates.results || []).find((item) => imageNameMatches(item.filename, match[1], match[2]))?.id;
        if (!imageId) {
          const aliases = await env.DB.prepare("SELECT alias, image_id FROM image_aliases").all();
          imageId = (aliases.results || []).find((item) => imageNameMatches(item.alias, match[1], match[2]))?.image_id;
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
        const etag = '"' + match[1] + "." + match[2] + '"';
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
        } catch {
        }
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
        const key2 = url.pathname.slice("/media/".length);
        if (!/^[a-f0-9-]{36}$/i.test(key2)) return new Response("Not found", { status: 404 });
        const image = await env.DB.prepare("SELECT content_type, data_base64 FROM images WHERE id = ?").bind(key2).first();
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
        headers.set("ETag", '"' + key2 + '"');
        headers.set("X-Content-Type-Options", "nosniff");
        if (request.headers.get("If-None-Match") === '"' + key2 + '"') return new Response(null, { status: 304, headers });
        if (image.content_type === "image/svg+xml") headers.set("Content-Security-Policy", "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
        return new Response(bytes, { headers });
      }
      return response({ error: "\uC694\uCCAD\uD55C \uACBD\uB85C\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }, 404, cors);
    } catch (error) {
      if (isReadLimitError(error)) return readLimitResponse(request, env, cors);
      const status = Number(error?.status);
      console.error("AonWiki request failed", {
        method: request.method,
        path: url.pathname,
        status: status || 500,
        message: String(error?.message || error || "unknown")
      });
      if (status >= 400 && status < 500) return response({ error: String(error?.message || "\uC798\uBABB\uB41C \uC694\uCCAD\uC785\uB2C8\uB2E4.") }, status, cors);
      if (status >= 500) return response({ error: "\uD504\uB7F0\uD2B8\uC5D4\uB4DC \uB9AC\uC18C\uC2A4\uB97C \uC77C\uC2DC\uC801\uC73C\uB85C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694." }, 503, cors);
      return response({ error: "\uC11C\uBC84 \uB0B4\uBD80 \uC624\uB958" }, 500, cors);
    }
  }
};
export {
  index_default as default
};
