// Only public article routes and the sitemap use these Pages Functions. The
// root is still the static Pages site, with its existing verification tags.
export const site = 'https://aonwiki.kro.kr';
export const reader = 'https://aon.hiakdhs323.workers.dev';
export const home = '아온위키:대문';
export const escape = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' })[ch]);

export function pathFor(title) {
  // Browsers collapse literal dot segments on navigation.
  return title === '.' || title === '..' ? '/w/?title=' + title : '/w/' + encodeURIComponent(title);
}

export function readPublic(path) {
  // A new GET, even for HEAD. The upstream checks ACLs on every request.
  // Never forward the visitor's credentials, arbitrary query, or redirects.
  return fetch(reader + path, {redirect:'manual', cache:'no-store', signal:AbortSignal.timeout(12000)});
}

export function publicSitemap(source) {
  // Read only the fixed <loc> and optional ISO lastmod emitted by the
  // notebook's renderSitemapXml. Never publish names from the private DB.
  if (!source.includes('<urlset ') || !source.trimEnd().endsWith('</urlset>')) throw Error('invalid sitemap');
  const entries = new Map([[site + '/', '']]);
  for (const [,location,modified] of source.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([\dT:Z.-]+)<\/lastmod>)?<\/url>/g)) {
    if (!location.startsWith(reader + '/w/')) continue;
    const path = location.slice(reader.length);
    const name = decodeURIComponent(path.slice(path.startsWith('/w/?title=') ? 10 : 3).replaceAll('&apos;', "'"));
    if (!name || name === home || name === '대문' || escape(pathFor(name)) !== path) continue;
    const updated = modified && Number.isFinite(Date.parse(modified)) ? '<lastmod>' + modified + '</lastmod>' : '';
    entries.set(site + pathFor(name), updated);
  }
  if (entries.size === 1 && source.includes('<loc>') && !source.includes(encodeURIComponent(home))) throw Error('unrecognized sitemap');
  const items = Array.from(entries, ([url,date]) => '<url><loc>' + escape(url) + '</loc>' + date + '</url>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + items.join('\n') + '\n</urlset>\n';
}

export function noIndex(shell) {
  return shell.replace(/<link rel="canonical"[^>]*>/i, '')
    .replace(/<meta name="robots"[^>]*>/i, '<meta name="robots" content="noindex,follow">');
}

// SPA navigation can return to the untouched homepage without another GET.
// Restore its original head values, rather than leaving the preceding document
// as the canonical for subsequent pages. This runs only on article responses.
function navigationHead(shell) {
  const website = shell.match(/<script type="application\/ld\+json" id="aonwiki-website-jsonld">([^<]+)<\/script>/)?.[1];
  const siteTitle = shell.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
  if (!website || !siteTitle) return '';
  const settings = JSON.stringify({website:JSON.parse(website), siteTitle, home}).replaceAll('<','\\u003c');
  return `<script>
  (() => {
    const {website, siteTitle, home} = ${settings};
    const structured = document.getElementById("aonwiki-page-jsonld");
    const original = JSON.parse(structured.textContent);
    const canonical = document.head.querySelector('link[rel=canonical]');
    const set = (selector, value) => document.head.querySelectorAll(selector).forEach(tag => tag.content = value);
    let previous = location.pathname + location.search;
    function sync() {
      const current = location.pathname + location.search;
      if (current === previous) return;
      previous = current;
      const wiki = location.pathname.startsWith("/w/");
      if (!wiki && !["/", "/index.html"].includes(location.pathname)) return;
      let name = "";
      try { if (wiki) name = decodeURIComponent(location.pathname.slice(3)).trim(); } catch { return; }
      if (!name && [".",".."].includes(new URLSearchParams(location.search).get("title"))) name = new URLSearchParams(location.search).get("title");
      const front = !name || name === home || name === "대문";
      const page = front ? website : name === original.name ? original : {
        "@context":"https://schema.org","@type":"WebPage", name, description:name + " - 아온위키",
        url:website.url + "w/" + ([".",".."].includes(name) ? "?title=" : "") + encodeURIComponent(name)
      };
      canonical.href = page.url;
      set('meta[property="og:url"]', page.url);
      set('meta[property="og:type"]', front ? "website" : "article");
      set('meta[property="og:title"],meta[name="twitter:title"]', front ? siteTitle : name + " - 아온위키");
      set('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]', page.description);
      structured.id = front ? "aonwiki-website-jsonld" : "aonwiki-page-jsonld";
      structured.textContent = JSON.stringify(page);
    }
    new MutationObserver(sync).observe(document.head.querySelector("title"), {childList:true,subtree:true,characterData:true});
    addEventListener("popstate", sync);
  })();
  </script>`;
}

// Accept only the public WebPage descriptor and the server-sanitized reader
// article. Keep the deployed Pages shell, client, auth and editor independent
// of the notebook's frontend version. Do not copy the notebook's state script.
export function articleHtml(shell, responseText, requested) {
  const head = responseText.split('</head>',1)[0];
  const json = head.match(/<script type="application\/ld\+json" id="aonwiki-page-jsonld">([^<]+)<\/script>/)?.[1];
  if (!json || !head.includes('<meta name="robots" content="index,follow,')) return null;
  const data = JSON.parse(json);
  const title = data.name;
  if (data['@type'] !== 'WebPage' || typeof title !== 'string' || !title || title === home || title === '대문' ||
      title.toLowerCase() !== requested.toLowerCase() || typeof data.description !== 'string' ||
      data.url !== reader + pathFor(title) || !head.includes('<link rel="canonical" href="' + escape(data.url).replaceAll('&apos;', '&#39;') + '">')) return null;
  const canonical = site + pathFor(title);
  const body = responseText.match(/<article id="article" class="namumark-wasm-content"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  if (body === undefined) return null;
  const page = {
    '@context':'https://schema.org', '@type':'WebPage', name:title, headline:title,
    description:data.description, url:canonical, inLanguage:'ko-KR',
    isPartOf:{'@type':'WebSite',name:'아온위키',url:site + '/'},
    datePublished:data.datePublished, dateModified:data.dateModified
  };
  const jsonLd = JSON.stringify(page).replaceAll('<','\\u003c');
  const caption = escape(title + ' - 아온위키');
  const desc = escape(data.description);
  const url = escape(canonical);
  // Local media is served by the existing relay. Do not rewrite text, links
  // inside code examples or user-provided URLs pointing at other hosts.
  const article = body.replace(/(<(?:img|a)\b[^>]*?\s(?:src|href)=")(\/media\/)/gi, '$1' + reader + '$2');
  const pending = title === '.' || title === '..';
  const state = pending ? '<script id="aonwiki-ssr-state" type="application/json">' +
    JSON.stringify({title,exists:true}) + '</script>' : '';
  return shell
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + caption + '</title>')
    .replace(/<link rel="canonical"[^>]*>/, () => '<link rel="canonical" href="' + url + '">')
    .replace(/(<meta (?:property|name)="(?:description|og:description|twitter:description)" content=")[^"]*"/g, (_,start) => start + desc + '"')
    .replace(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*"/g, (_,start) => start + caption + '"')
    .replace(/<meta property="og:url"[^>]*>/, () => '<meta property="og:url" content="' + url + '">')
    .replace('<meta property="og:type" content="website">','<meta property="og:type" content="article">')
    .replace(/<script type="application\/ld\+json" id="aonwiki-website-jsonld">[\s\S]*?<\/script>/,
      () => '<script type="application/ld+json" id="aonwiki-page-jsonld">' + jsonLd + '</script>' + state + navigationHead(shell))
    .replace('<html lang="ko">','<html lang="ko" data-reader>')
    .replace('<body>','<body data-ssr-page="true">')
    .replace(/<section id="wiki-intro"[^>]*>[\s\S]*?<\/section>/,'')
    .replace('id="document-view" class="document-view" hidden','id="document-view" class="document-view"')
    .replace('<h1 id="title"></h1>', () => '<h1 id="title">' + escape(title) + '</h1>')
    .replace('<article id="article" class="namumark-content-host"></article>', () =>
      '<article id="article" class="namumark-wasm-content"' + (pending ? ' data-client-render-pending="true"' : '') + '>' + article + '</article>');
}
