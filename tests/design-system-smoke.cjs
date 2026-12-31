const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("design-system.css", "utf8");
const buildWorkflow = fs.readFileSync(".github/workflows/build-renderer.yml", "utf8");
const deployWorkflow = fs.readFileSync(".github/workflows/deploy-worker.yml", "utf8");
const worker = fs.readFileSync("worker/src/index.js", "utf8");

assert.ok(!html.includes("skip-link") && !css.includes(".skip-link"),
  "the unnecessary skip-to-content link and its unused styles must be removed");
assert.equal((html.match(/<main(?:\s|>)/g) || []).length, 1,
  "the page must use one main landmark without nested main elements");
assert.ok(html.includes('<main class="main">'),
  "the page must retain a single semantic main landmark");
assert.ok(!html.includes('id="home-search-form"') && !html.includes('id="home-search-query"'),
  "the homepage must not duplicate the existing header and search-page search UI");
assert.ok(!html.includes('class="home-hero-mark"') && !html.includes('home-hero-logo'),
  "the homepage must not repeat the AonWiki logo already shown in the header");
assert.ok(html.includes('<form id="search" class="searchbar" role="search">') &&
          html.includes('id="query"') && html.includes('id="search-page-form"'),
  "the existing header search and dedicated search-page form must remain available");
const siteHeader = html.match(/<header id="wiki-header"[^>]*>([\s\S]*?)<\/header>/)?.[1] || "";
const preferences = html.match(/<dialog id="account-preferences"[^>]*>([\s\S]*?)<\/dialog>/)?.[1] || "";
assert.ok(!siteHeader.includes('id="settings"'));
const accountMenu = siteHeader.split('<div id="account-menu"')[1].split("</nav>")[0];
assert.deepEqual([...accountMenu.matchAll(/<button id="([^"]+)"/g)].map(match => match[1]),
  ["account-preferences-open", "my-profile", "my-document", "my-saved", "my-contributions", "account-add", "login"]);
for (const id of ["my-profile", "my-document", "my-saved", "account-add", "notification-toggle", "account-avatar"]) {
  assert.match(siteHeader, new RegExp('id="' + id + '"[^>]* hidden>'), "hide member controls before authentication");
  assert.equal(html.split('id="' + id + '"').length, 2);
}
assert.deepEqual([...accountMenu.matchAll(/<button id="([^"]+)"(?![^>]* hidden)[^>]*>/g)].map(match => match[1]),
  ["account-preferences-open", "my-contributions", "login"]);
for (const id of ["home", "recent-changes", "search", "query", "random-page", "search-submit", "search-go", "login", "account-preferences-open", "my-contributions"]) {
  assert.ok(siteHeader.includes('id="' + id + '"'), "missing header control " + id);
  assert.equal(html.split('id="' + id + '"').length, 2, "header actions must not be duplicated: " + id);
}
for (const id of ["new", "categories", "saved-pages", "admin-roles", "labs", "change-password", "theme-picker"]) {
  assert.ok(preferences.includes('id="' + id + '"'), "missing preferences control " + id);
  assert.equal(html.split('id="' + id + '"').length, 2, "preferences actions must not be duplicated: " + id);
}
for (const id of ["admin-roles", "change-password"]) {
  assert.ok(preferences.includes('id="' + id + '" type="button" hidden'), "hide privileged action until identity resolves");
}
assert.match(css, /\nhtml\[data-reader\] #title \.article-namespace \{ box-shadow: inset 0 -\.25em /,
  "namespace markers must apply at desktop and mobile widths");
for (const [button, menu] of [["account-toggle", "account-menu"], ["special-menu-toggle", "special-menu"]]) {
  const trigger = siteHeader.match(new RegExp('<button [^>]*id="' + button + '"[^>]*>'))?.[0];
  assert.ok(trigger?.includes('aria-controls="' + menu + '"') && trigger.includes('aria-expanded="false"'));
  assert.match(siteHeader, new RegExp('<div id="' + menu + '"[^>]* hidden>'));
}
assert.match(siteHeader, /id="random-page"[^>]*type="button"[\s\S]*id="query"[\s\S]*id="search-submit"[^>]*type="submit"[\s\S]*id="search-go"[^>]*type="button"/);
assert.ok((html.match(/enterkeyhint="search"/g) || []).length === 2,
  "header and dedicated search fields must request the mobile search keyboard");
assert.ok(html.includes('id="search-page-query"') && html.includes('id="search-page-scope"') &&
          html.includes('id="search-result-groups"'),
  "the existing search page must retain its query, scope, and results controls");
assert.ok(html.includes('id="search-create-page"') && html.includes('class="search-result-summary"'),
  "the create-page action must live with the search result summary");
assert.ok(html.indexOf('href="design-system.css?') > html.indexOf('href="namumark-interactions-aon.css?'),
  "the editorial design system must be loaded after the existing wiki skins");
assert.doesNotMatch(html, /id="home-view"|class="home-hero"/, "the front page must use the article rather than a separate layout");
assert.ok(css.includes(".searchbar.has-search-suggestions .search-suggestions") &&
          css.includes(".search-page-form") && css.includes(".search-result-row"),
  "the existing search entry point, search form, and result rows must receive the redesign");
assert.ok(css.includes(".article-titlebar") && css.includes(".editor-card") && css.includes(".global-rail"),
  "the document, editor, and activity rail must share the site-wide visual system");
assert.ok(css.includes(".global-rail {"),
  "the activity rail must receive a defined layout");
assert.ok(css.includes("@media (max-width: 900px)") && css.includes("@media (max-width: 560px)"),
  "the design must define tablet and phone layouts");
assert.ok(css.includes("@media (max-width: 760px)"),
  "the layout must have a dedicated small-screen breakpoint");
assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"),
  "motion-sensitive users must receive reduced-motion styles");
assert.ok(css.includes('html[data-theme="dark"]'),
  "the design system must define a complete dark palette");
assert.ok(css.includes('html[data-theme="light"]'),
  "the design system must define a complete light palette");
assert.ok(!css.includes("@import url") &&
          !css.includes("fonts.googleapis.com") &&
          !css.includes("fonts.gstatic.com"),
  "the design system must not add a remote font dependency");
assert.ok(buildWorkflow.includes("design-system.css"),
  "the build workflow must track changes to the design system");
assert.ok(buildWorkflow.includes("node tests/design-system-smoke.cjs"),
  "the build workflow must run the design-system regression test");
assert.ok(deployWorkflow.includes("design-system.css"),
  "the Worker deployment workflow must track changes to the design system");
assert.ok(deployWorkflow.includes("node tests/design-system-smoke.cjs"),
  "the Worker deployment workflow must run the design-system regression test");

// The Worker runs before the static asset binding, including for CSS and scripts.
const servedAssets = JSON.parse(worker.match(/const staticFiles = new Set\((\[[^;]+\])\);/)?.[1] || "[]");
for (const [, asset] of html.matchAll(/(?:href|src)="([a-zA-Z0-9./_-]+\.(?:css|js|svg|png))(?:\?[^"]*)?"/g)) {
  assert.ok(servedAssets.includes(asset.replace(/^\//, "")), `Worker cannot serve the linked asset ${asset}`);
}

const rewriteStart = worker.indexOf("function rewriteFrontendAssets(");
const rewriteEnd = worker.indexOf("const FRONTEND_TRANSIENT_STATUSES", rewriteStart);
assert.ok(rewriteStart >= 0 && rewriteEnd > rewriteStart,
  "the Worker frontend asset rewrite helper must remain available");
const rewriteFrontendAssets = new Function("URL", worker.slice(rewriteStart, rewriteEnd) + String.fromCharCode(10) + "return rewriteFrontendAssets;")(URL);
const rewrittenShell = rewriteFrontendAssets('<link rel="stylesheet" href="design-system.css?v=20261120-editorial-shell-v1">', "https://hiakdhs323-cmd.github.io/aon", false);
assert.ok(rewrittenShell.includes('href="/aon/design-system.css?'),
  "frontend fallback must route the editorial design system through the Worker static asset proxy");

let braceDepth = 0;
for (const character of css) {
  if (character === "{") braceDepth++;
  if (character === "}") braceDepth--;
  assert.ok(braceDepth >= 0, "CSS must not close a block before it opens");
}
assert.ok(braceDepth === 0, "CSS rule blocks must be balanced");


const app = fs.readFileSync("app.js", "utf8");
assert.ok(!app.includes('homeSearchForm.addEventListener("submit"') &&
          !app.includes('home-search-action'),
  "the old duplicated homepage search handlers must be removed");
assert.ok(app.includes('event.key==="ArrowDown"') && app.includes('event.key==="ArrowUp"'),
  "header autocomplete must support keyboard selection");
assert.ok(app.includes('event.key==="Enter"'),
  "header autocomplete must open the selected suggestion on Enter");
assert.ok(app.includes('setAttribute("aria-expanded","true")') &&
          app.includes('setAttribute("aria-activedescendant"'),
  "autocomplete must expose its expanded and active option to assistive technology");
assert.ok(app.includes('counts.push("문서 "+pageTotal.toLocaleString("ko-KR")+"건")') &&
          app.includes('counts.push("파일 "+fileTotal.toLocaleString("ko-KR")+"개")'),
  "search summary must show document and file counts relevant to the selected scope");

// Small screens use icon-only actions. Keep their names available to screen readers.
for (const [id, icon, label] of [["discussion-tab", "doc-talk", "토론"], ["history-tab", "doc-book", "역사"]]) {
  assert.ok(app.includes(JSON.stringify([id, icon, label])));
}
assert.ok(app.includes('element.setAttribute("aria-label",String(label||""))'));
assert.match(html, /id="document-menu-toggle"[^>]*aria-label="문서 도구 더 보기"/);
assert.match(html, /id="save-page"[^>]*aria-label="내 문서함에 추가"/);

// Namespace styling must preserve the literal title, including subsequent colons.
const markNamespace = new Function("document", "host",
  app.slice(app.indexOf("function markArticleNamespace("), app.indexOf("function setArticleTitleLink(")) +
  "\nmarkArticleNamespace(host);");
for (const [textContent, prefix] of [["아온위키:대문", "아온위키"], ["사용자:A:B", "사용자"],
  ["Template:자료", "Template"], ["일반 문서", ""], ["18:30", ""]]) {
  const host = {textContent, replaceChildren(span, rest) { this.prefix = span.textContent; this.textContent = this.prefix + rest; }};
  markNamespace({createElement() { return {}; }}, host);
  assert.equal(host.prefix || "", prefix);
  assert.equal(host.textContent, textContent);
}

// The Worker substitutes these exact slots before it serves a reader page.
const readerSlots = [
  '<html lang="ko">',
  '<body>',
  '<section id="document-view" class="document-view" hidden>',
  '<article id="article" class="namumark-content-host"></article>',
  '<h1 id="title"></h1>',
  '<span id="crumb"></span>'
];
for (const slot of readerSlots) {
  assert.equal(html.split(slot).length, 2, "exactly one Worker slot is required: " + slot);
  assert.ok(worker.includes(slot), "keep the template and Worker in sync: " + slot);
}
assert.ok(app.includes('return loadPage(FRONT_PAGE, push)') && !app.includes('api("/api/home"'),
  "use the standard page rendering pipeline for the front page");
assert.match(html, /id="editor-summary"[\s\S]*id="editor-cancel"[\s\S]*id="editor-save"/,
  "summary and form actions should follow the source editor");
const loadPageSource = app.slice(app.indexOf("async function loadPage("));
// The front page and any other article must share one reader on first load and navigation.
const start = app.indexOf("function applyWorkspaceTheme(");
const end = app.indexOf("function setWorkspace(", start);
assert.ok(start >= 0 && end > start);
const applyTheme = new Function("document", "currentTitle", "FRONT_PAGE", "view",
  app.slice(start, end) + "\napplyWorkspaceTheme(view);");
const mockDocument = {
  documentElement: { toggleAttribute(key, enabled) { this[key] = enabled; } },
  body: { dataset: {}, classList: { toggle() {} } }
};
const front = "아온위키:대문";
for (const [title, workspace, reader] of [
  ["한강", "", true], ["한강", "editor", false], ["한강", "member", false],
  ["한강", undefined, true], [front, "", true], [front, undefined, true], [front, "member", false], [front, "editor", false], ["한강", "search", false],
  ["최근 변경", "directory", false], ["한강", "discussion", false]
]) {
  applyTheme(mockDocument, title, front, workspace);
  assert.equal(mockDocument.documentElement["data-reader"], reader);
  assert.equal(mockDocument.body.dataset.workspace, workspace || undefined);
}
assert.match(worker, /^  html = html\.replace\('<html lang="ko">', '<html lang="ko" data-reader>'\);/m,
  "every server-rendered page, including the front page, uses the document skin");
assert.ok(css.includes(":where(:root:not([data-reader])) .layout") &&
          css.replace(/\r\n/g, "\n").includes(":where(:root:not([data-reader])) {\n  .document-view {"),
  "the shared layout and article styles should leave the original reader alone");
assert.ok(app.includes("applyWorkspaceTheme(previous.workspace)"),
  "the previous reader style should return when the account page closes");
assert.ok(loadPageSource.includes('setWorkspace("");'),
  "regular documents must clear the workspace theme");
assert.match(app, /else delete document\.body\.dataset\.workspace;/,
  "an empty workspace attribute would still match the workspace styles");
const editorCss = fs.readFileSync("next-editor/editor.css", "utf8").replace(/\r\n/g, "\n").trim();
const embeddedCss = html.match(/<style id="aonwiki-editor-styles">([\s\S]*?)<\/style>/);
assert.equal(embeddedCss?.[1].replace(/\r\n/g, "\n").trim(), editorCss,
  "run the editor build after changing next-editor/editor.css");
for (const mode of ["write", "raw", "preview", "compare"]) {
  const tab = html.match(new RegExp('<button [^>]*id="editor-tab-' + mode + '"[^>]*>'))?.[0];
  const panel = tab?.match(/aria-controls="([^"]+)"/)?.[1];
  assert.ok(tab?.includes('role="tab"') && panel && html.includes('id="' + panel + '"'),
    "each editor mode needs an accessible tab and a matching panel: " + mode);
}
assert.ok(html.includes('<dialog id="editor-help"') && html.includes('aria-controls="editor-help"'),
  "editor help must be connected to its trigger");
assert.ok(html.includes('id="editor-public-ack"') && html.includes('id="editor-ip-warning"'),
  "both contribution consent and the anonymous editing notice must remain available");

console.log("AonWiki design system smoke test passed.");
