import { articleHtml, home, noIndex, pathFor, readPublic, site } from '../../src/pages-search.mjs';

export async function onRequest({request, env, next}) {
  const url = new URL(request.url);
  if (!['GET','HEAD'].includes(request.method) || !url.pathname.startsWith('/w/')) return next();
  let title;
  try { title = decodeURIComponent(url.pathname.slice(3)).trim(); } catch { return new Response(null,{status:400}); }
  if (!title && ['.','..'].includes(url.searchParams.get('title'))) title = url.searchParams.get('title');
  const asset = () => env.ASSETS.fetch(new URL('/', url).href);
  if (!title || title === home || title === '대문') return env.ASSETS.fetch(new Request(new URL('/',url),request));
  const template = asset().then(response => response.text());
  const send = (html, status, index) => {
    const headers = new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'});
    if (!index || url.origin !== site) headers.set('X-Robots-Tag','noindex');
    if (status === 503 || status === 429) headers.set('Retry-After','60');
    return new Response(request.method === 'HEAD' ? null : html,{status,headers});
  };
  const fallback = async status => send(noIndex(await template),status,false);
  if (url.searchParams.has('uuid') || title.startsWith('특수:')) return fallback(200);
  if (title.length > 120 || /[\x00-\x1f\x7f]/.test(title)) return fallback(400);
  try {
    const response = await readPublic(pathFor(title));
    if (response.status === 404 && /^(분류|category):/i.test(title)) return fallback(200);
    if ([403,404,429].includes(response.status)) return fallback(response.status);
    if (response.status >= 500) return fallback(503);
    if (!response.ok || response.headers.has('X-Robots-Tag')) return fallback(200);
    if (!['full-document','text-fallback'].includes(response.headers.get('X-AonWiki-Render'))) return fallback(503);
    const html = articleHtml(await template, await response.text(), title);
    return html ? send(html,200,true) : fallback(200);
  } catch { return fallback(503); }
}
